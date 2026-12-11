import { NextResponse } from "next/server";
import { walletBalances, tokenPools } from "@/lib/coingecko";
import { computeExitability, priceImpactPct, exitableUsd, fmtUsd } from "@/lib/exitability";

export const revalidate = 30;

// GET /api/wallet/<address> — personal liquidity-risk report.
export async function GET(_req: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  try {
    const holdings = await walletBalances(address);
    if (!holdings.length) return NextResponse.json({ holdings: [], rows: [], totalUsd: 0, message: "No positive-value SPL holdings found for this wallet." });

    // Analyze top 15 holdings by value (API budget friendly).
    const top = holdings.slice(0, 15);
    const results = await Promise.allSettled(
      top.map(async (h) => {
        const pools = await tokenPools(h.tokenAddress);
        if (!pools.length) {
          return { ...h, score: 0, grade: "fragile", reserveUsd: 0, exitable5Usd: 0, exitable5Label: "$0", impact1000: 100, liquidatablePct: 0, components: null, notes: ["No pool data found — likely illiquid or delisted."] };
        }
        const primary = pools.slice().sort((a, b) => b.reserveUsd - a.reserveUsd)[0];
        const totalVolume = pools.reduce((a, p) => a + p.volume.h24, 0);
        const r = computeExitability({
          primaryPool: primary,
          allPoolCount: pools.length,
          topPoolVolumeShare: totalVolume > 0 ? primary.volume.h24 / totalVolume : 1,
        });
        // How much of the user's own position could exit at <=5% impact?
        const exit5 = exitableUsd(primary.reserveUsd, 5);
        const liquidatablePct = h.usd > 0 ? Math.min(100, (exit5 / h.usd) * 100) : 0;
        const notes = [...r.notes];
        if (h.usd > exit5) notes.push(`Your position (${fmtUsd(h.usd)}) exceeds what can exit at ≤5% impact (${fmtUsd(exit5)}).`);
        return {
          ...h, score: r.score, grade: r.grade,
          reserveUsd: primary.reserveUsd, exitable5Usd: exit5, exitable5Label: fmtUsd(exit5),
          impact1000: priceImpactPct(1000, primary.reserveUsd),
          liquidatablePct,
          components: r.components, notes,
        };
      })
    );
    const rows = results.map((r) => (r.status === "fulfilled" ? r.value : { symbol: "?", name: "analysis failed", usd: 0, tokenAddress: "", image: null, score: 0, grade: "fragile", reserveUsd: 0, exitable5Usd: 0, exitable5Label: "$0", impact1000: 100, liquidatablePct: 0, components: null, notes: ["Analysis failed"] }));
    const totalUsd = holdings.reduce((a, h) => a + h.usd, 0);
    return NextResponse.json({ holdings: holdings.length, rows, totalUsd });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
