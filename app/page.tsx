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

const gradeColor: Record<string, string> = {
  fragile: "text-red-400", weak: "text-orange-400", moderate: "text-yellow-300",
  healthy: "text-emerald-400", strong: "text-emerald-300",
};

function ScoreBadge({ score, grade }: { score: number; grade: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border"
        style={{ borderColor: scoreColor(score), color: scoreColor(score) }}>
        {score}
      </div>
      <span className={`text-xs capitalize ${gradeColor[grade] ?? "text-zinc-400"}`}>{grade}</span>
    </div>
  );
}
function scoreColor(s: number) {
  if (s < 25) return "#f87171"; if (s < 45) return "#fb923c";
  if (s < 65) return "#fde047"; if (s < 80) return "#34d399"; return "#6ee7b7";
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

  return (
    <div>
      <section className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">The market cap is a lie. <span className="text-emerald-400">Can you actually exit?</span></h1>
        <p className="mt-2 text-zinc-400 max-w-2xl">
          EXITLENS scores Solana tokens on <b className="text-zinc-200">exitability</b> — how much money can actually leave a token without destroying its price. Market cap, volume and FDV mean nothing if the liquidity underneath evaporates on the first real sell.
        </p>
      </section>

      <div className="flex flex-wrap gap-3 items-end mb-5">
        <label className="text-xs text-zinc-400">Max pool age (h)
          <input value={maxAge} onChange={(e) => setMaxAge(e.target.value)} className="block mt-1 w-24 bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-sm" />
        </label>
        <label className="text-xs text-zinc-400">Min liquidity ($)
          <input value={minReserve} onChange={(e) => setMinReserve(e.target.value)} className="block mt-1 w-28 bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-sm" />
        </label>
        <label className="text-xs text-zinc-400">Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="block mt-1 bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-sm">
            <option value="h24_volume_usd_desc">24h volume</option>
            <option value="reserve_in_usd_desc">Liquidity</option>
            <option value="pool_created_at_desc">Newest pools</option>
            <option value="h24_trending">Trending</option>
          </select>
        </label>
        <button onClick={load} className="bg-emerald-500 text-emerald-950 font-bold text-sm px-4 py-2 rounded hover:bg-emerald-400 disabled:opacity-50" disabled={loading}>
          {loading ? "Scanning…" : "Scan"}
        </button>
      </div>

      {error && <div className="bg-red-950/60 border border-red-800 text-red-200 rounded p-3 text-sm mb-4">{error}</div>}

      {!rows && !error && <div className="text-zinc-500 py-10 text-center">Loading scanner…</div>}

      {rows && (
        <div className="overflow-x-auto rounded-lg border border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-900/70 text-zinc-400 text-left">
              <tr>
                <th className="px-3 py-2.5">Token / Pool</th>
                <th className="px-3 py-2.5">Exitability</th>
                <th className="px-3 py-2.5">Liquidity</th>
                <th className="px-3 py-2.5">24h Vol</th>
                <th className="px-3 py-2.5">24h Tx / Traders</th>
                <th className="px-3 py-2.5">$1k impact</th>
                <th className="px-3 py-2.5">Exitable ≤5% impact</th>
                <th className="px-3 py-2.5">Age</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.poolAddress + i} className="border-t border-zinc-800 hover:bg-zinc-900/50">
                  <td className="px-3 py-2.5">
                    <a href={`/token/${r.tokenAddress}`} className="font-semibold hover:text-emerald-400">
                      {r.tokenName}
                    </a>
                    <div className="text-xs text-zinc-500">{r.dex} · {r.poolName}</div>
                  </td>
                  <td className="px-3 py-2.5"><ScoreBadge score={r.score} grade={r.grade} /></td>
                  <td className="px-3 py-2.5">{fmtUsd(r.reserveUsd)}</td>
                  <td className="px-3 py-2.5">{fmtUsd(r.volume24h)}</td>
                  <td className="px-3 py-2.5">
                    {r.txns24h} <span className={r.traders24h < 20 && r.txns24h > 200 ? "text-red-400" : "text-zinc-500"}>/ {r.traders24h} traders</span>
                  </td>
                  <td className={`px-3 py-2.5 ${r.impact1000 > 5 ? "text-red-400" : r.impact1000 > 1 ? "text-orange-400" : "text-emerald-400"}`}>
                    {r.impact1000.toFixed(2)}%
                  </td>
                  <td className="px-3 py-2.5 text-emerald-300">{r.exitable5Label}</td>
                  <td className="px-3 py-2.5 text-zinc-400 text-xs">{age(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
