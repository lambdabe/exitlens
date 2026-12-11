"use client";

import { useEffect, useState } from "react";
import { fmtUsd } from "@/lib/exitability";

interface Row {
  tokenName: string; tokenAddress: string; poolName: string; dex: string; poolAddress: string;
  reserveUsd: number; volume24h: number; txns24h: number; traders24h: number;
  priceChange24h: number; fdvUsd: number | null; createdAt: string;
  score: number; grade: string; impact1000: number; exitable5Label: string;
  components: { liquidityDepth: number; liquidityStability: number; tradingActivity: number; marketConcentration: number; holderDistribution: number };
}

const gradeStyle: Record<string, string> = {
  fragile: "text-[#ef4444] bg-[#ef4444]/10 border-[#ef4444]/30",
  weak: "text-[#fb923c] bg-[#fb923c]/10 border-[#fb923c]/30",
  moderate: "text-[#f59e0b] bg-[#f59e0b]/10 border-[#f59e0b]/30",
  healthy: "text-[#34d399] bg-[#34d399]/10 border-[#34d399]/30",
  strong: "text-[#6ee7b7] bg-[#6ee7b7]/10 border-[#6ee7b7]/30",
};
function scoreColor(s: number) {
  if (s < 25) return "#ef4444"; if (s < 45) return "#fb923c";
  if (s < 65) return "#f59e0b"; if (s < 80) return "#34d399"; return "#6ee7b7";
}
function ScoreBadge({ score, grade }: { score: number; grade: string }) {
  const c = scoreColor(score);
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm border-2 tabular-nums"
        style={{ borderColor: c, color: c, background: `${c}14` }}>{score}</div>
      <span className={`text-[11px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full border ${gradeStyle[grade] ?? "text-[#94a3b8] border-[#334155]"}`}>{grade}</span>
    </div>
  );
}
function age(iso: string) {
  if (!iso) return "—";
  const h = (Date.now() - new Date(iso).getTime()) / 36e5;
  if (h < 24) return `${h.toFixed(1)}h`;
  if (h < 24 * 30) return `${(h / 24).toFixed(0)}d`;
  return `${(h / 24 / 30).toFixed(1)}mo`;
}

export default function ScannerClient() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [maxAge, setMaxAge] = useState("72");
  const [minReserve, setMinReserve] = useState("3000");
  const [sort, setSort] = useState("h24_volume_usd_desc");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch(`/api/scan?maxAge=${maxAge}&minReserve=${minReserve}&sort=${sort}`);
      const data = await res.json();
      if (data.error) setError(data.error); else setRows(data.rows);
    } catch (e: any) { setError(e.message); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const withScore = rows?.length ? rows.reduce((a, r) => a + r.reserveUsd, 0) : 0;
  const fragileCount = rows?.filter((r) => r.score < 45).length ?? 0;

  return (
    <div>
      <section className="mb-8">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#f59e0b] font-semibold mb-3">Solana exit analytics</p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight">
          The market cap is a lie.<br />
          <span className="text-[#f59e0b]">Can you actually exit?</span>
        </h1>
        <p className="mt-4 text-[#94a3b8] max-w-2xl leading-relaxed">
          EXITLENS scores Solana tokens on <b className="text-[#f8fafc]">exitability</b> — how much money can actually leave a token without destroying its price. Market cap, volume and FDV mean nothing if the liquidity underneath evaporates on the first real sell.
        </p>
        {rows && rows.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 max-w-2xl">
            <div className="stat-card">
              <div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">Pools scanned</div>
              <div className="text-xl font-bold mt-1 tabular-nums">{rows.length}</div>
            </div>
            <div className="stat-card">
              <div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">Total liquidity</div>
              <div className="text-xl font-bold mt-1 tabular-nums">{fmtUsd(withScore)}</div>
            </div>
            <div className="stat-card">
              <div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">Fragile / weak</div>
              <div className="text-xl font-bold mt-1 tabular-nums text-[#fb923c]">{fragileCount}</div>
            </div>
            <div className="stat-card">
              <div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">Data source</div>
              <div className="text-xl font-bold mt-1 text-[#f59e0b]">CoinGecko</div>
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-3 items-end mb-5 card !p-4">
        <label className="text-xs text-[#94a3b8] font-medium">Max pool age (h)
          <input value={maxAge} onChange={(e) => setMaxAge(e.target.value)} className="field block mt-1 w-24 tabular-nums" />
        </label>
        <label className="text-xs text-[#94a3b8] font-medium">Min liquidity ($)
          <input value={minReserve} onChange={(e) => setMinReserve(e.target.value)} className="field block mt-1 w-28 tabular-nums" />
        </label>
        <label className="text-xs text-[#94a3b8] font-medium">Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="field block mt-1">
            <option value="h24_volume_usd_desc">24h volume</option>
            <option value="reserve_in_usd_desc">Liquidity</option>
            <option value="pool_created_at_desc">Newest pools</option>
            <option value="h24_trending">Trending</option>
          </select>
        </label>
        <button onClick={load} className="btn-primary" disabled={loading}>{loading ? "Scanning…" : "Scan"}</button>
        <span className="text-xs text-[#64748b] ml-auto self-center hidden md:block">CoinGecko onchain megafilter · auto-refresh 2 min</span>
      </div>

      {error && <div className="bg-[#ef4444]/10 border border-[#ef4444]/40 text-[#fca5a5] rounded-lg p-3 text-sm mb-4">{error}</div>}
      {!rows && !error && <div className="text-[#64748b] py-16 text-center animate-pulse">Loading scanner…</div>}

      {rows && (
        <div className="rounded-xl border border-[#334155] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#1a1f2e] text-[#94a3b8] text-[11px] uppercase tracking-wider text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Token / Pool</th>
                  <th className="px-4 py-3 font-semibold">Exitability</th>
                  <th className="px-4 py-3 font-semibold">Liquidity</th>
                  <th className="px-4 py-3 font-semibold">24h Vol</th>
                  <th className="px-4 py-3 font-semibold">24h Tx / Traders</th>
                  <th className="px-4 py-3 font-semibold">$1k impact</th>
                  <th className="px-4 py-3 font-semibold">Exitable ≤5%</th>
                  <th className="px-4 py-3 font-semibold">Age</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.poolAddress + i} className="border-t border-[#334155]/60 hover:bg-[#272f42]/70">
                    <td className="px-4 py-3">
                      <a href={`/token/${r.tokenAddress}`} className="font-semibold hover:text-[#f59e0b]">{r.tokenName}</a>
                      <div className="text-xs text-[#64748b] mt-0.5">{r.dex} · {r.poolName}</div>
                    </td>
                    <td className="px-4 py-3"><ScoreBadge score={r.score} grade={r.grade} /></td>
                    <td className="px-4 py-3 tabular-nums">{fmtUsd(r.reserveUsd)}</td>
                    <td className="px-4 py-3 tabular-nums">{fmtUsd(r.volume24h)}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {r.txns24h} <span className={r.traders24h < 20 && r.txns24h > 200 ? "text-[#ef4444]" : "text-[#64748b]"}>/ {r.traders24h} traders</span>
                    </td>
                    <td className={`px-4 py-3 tabular-nums font-semibold ${r.impact1000 > 5 ? "text-[#ef4444]" : r.impact1000 > 1 ? "text-[#fb923c]" : "text-[#34d399]"}`}>
                      {r.impact1000.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#34d399] font-semibold">{r.exitable5Label}</td>
                    <td className="px-4 py-3 text-[#94a3b8] text-xs tabular-nums">{age(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
