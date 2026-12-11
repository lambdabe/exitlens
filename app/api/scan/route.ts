import { NextResponse } from "next/server";
import { scanPools } from "@/lib/coingecko";
import { computeExitability, priceImpactPct, fmtUsd } from "@/lib/exitability";

export const revalidate = 120;

// GET /api/scan?maxAge=72&minReserve=3000
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const maxAge = Number(searchParams.get("maxAge")) || undefined;
  const minReserve = Number(searchParams.get("minReserve")) || 3000;
  const sort = searchParams.get("sort") || "h24_volume_usd_desc";
  const page = Number(searchParams.get("page")) || 1;

  try {
    const pools = await scanPools({ maxAgeHours: maxAge, minReserve, sort, page });
    const rows = pools.map((p) => {
      const r = computeExitability({
        primaryPool: p,
        allPoolCount: 1, // scanner view: one pool known; detail page refines
        topPoolVolumeShare: p.volume.h24 > 0 ? 1 : 0,
      });
      return {
        tokenName: p.name.split(" / ")[0].trim(),
        tokenAddress: p.baseTokenAddress,
        poolName: p.name,
        dex: p.dex,
        poolAddress: p.address,
        reserveUsd: p.reserveUsd,
        volume24h: p.volume.h24,
        txns24h: p.txns.h24.buys + p.txns.h24.sells,
        traders24h: p.txns.h24.buyers + p.txns.h24.sellers,
        priceChange24h: p.priceChangePct.h24,
        fdvUsd: p.fdvUsd,
        createdAt: p.createdAt,
        score: r.score,
        grade: r.grade,
        components: r.components,
        impact1000: priceImpactPct(1000, p.reserveUsd),
        exitable5: r.headline.exitableAt5PctUsd,
        exitable5Label: fmtUsd(r.headline.exitableAt5PctUsd),
      };
    });
    return NextResponse.json({ rows });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
