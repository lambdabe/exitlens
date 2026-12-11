import { NextResponse } from "next/server";
import { tokenPools, poolOhlcv, topHolders, tokenInfo } from "@/lib/coingecko";
import { computeExitability, priceImpactPct, exitableUsd, fmtUsd } from "@/lib/exitability";

// GET /api/token/<address> — full exitability analysis for one token.
export async function GET(_req: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  try {
    const [pools, info] = await Promise.all([tokenPools(address), tokenInfo(address)]);
    if (!pools.length) return NextResponse.json({ error: "No pools found for this token" }, { status: 404 });

    const primary = pools.slice().sort((a, b) => b.reserveUsd - a.reserveUsd)[0];
    const totalVolume = pools.reduce((a, p) => a + p.volume.h24, 0);
    const topShare = totalVolume > 0 ? primary.volume.h24 / totalVolume : 1;

    const [ohlcvHour, holders] = await Promise.all([
      poolOhlcv(primary.address, "hour", 1, 48).catch(() => null),
      topHolders(address),
    ]);

    const result = computeExitability({
      primaryPool: primary,
      allPoolCount: pools.length,
      topPoolVolumeShare: topShare,
      ohlcv: ohlcvHour ?? undefined,
      top10HolderPct: holders?.top10Pct ?? null,
    });

    return NextResponse.json({
      info,
      tokenAddress: address,
      primaryPool: { ...primary, exitable5Label: fmtUsd(result.headline.exitableAt5PctUsd), exitable1Label: fmtUsd(result.headline.exitableAt1PctUsd) },
      pools: pools.slice(0, 10).map((p) => ({
        name: p.name, dex: p.dex, address: p.address, reserveUsd: p.reserveUsd,
        volume24h: p.volume.h24, share: totalVolume > 0 ? p.volume.h24 / totalVolume : 0,
        impact1000: priceImpactPct(1000, p.reserveUsd),
        exitable5: exitableUsd(p.reserveUsd, 5),
      })),
      ohlcv: ohlcvHour ?? [],
      holders: holders?.holders?.slice(0, 10) ?? [],
      top10HolderPct: holders?.top10Pct ?? null,
      exitability: result,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
