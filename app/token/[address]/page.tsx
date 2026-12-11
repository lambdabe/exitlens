"use client";

import { use, useEffect, useState } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { fmtUsd, WEIGHTS } from "@/lib/exitability";

interface Detail {
  info: { name: string; symbol: string; image: string } | null;
  tokenAddress: string;
  primaryPool: any;
  pools: { name: string; dex: string; reserveUsd: number; volume24h: number; share: number; impact1000: number; exitable5: number }[];
  ohlcv: { t: number; c: number; v: number }[];
  holders: { rank: number; address: string; percentage: number }[];
  top10HolderPct: number | null;
  exitability: {
    score: number; grade: string;
    components: Record<string, number>;
    headline: { exitableAt5PctUsd: number; exitableAt1PctUsd: number; impactOf1000Usd: number };
    notes: string[];
  };
}

const compLabels: Record<string, string> = {
  liquidityDepth: "Liquidity depth (35%)",
  liquidityStability: "Liquidity stability (25%)",
  tradingActivity: "Trading activity (20%)",
  marketConcentration: "Market concentration (10%)",
  holderDistribution: "Holder distribution (10%)",
};
const gradeStyle: Record<string, string> = {
  fragile: "text-[#ef4444]", weak: "text-[#fb923c]", moderate: "text-[#f59e0b]",
  healthy: "text-[#34d399]", strong: "text-[#6ee7b7]",
};
function scoreColor(s: number) {
  if (s < 25) return "#ef4444"; if (s < 45) return "#fb923c";
  if (s < 65) return "#f59e0b"; if (s < 80) return "#34d399"; return "#6ee7b7";
}

export default function TokenDetail({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/token/${address}`).then((r) => r.json()).then((d) => {
      if (d.error) setError(d.error); else setData(d);
    }).catch((e) => setError(e.message));
  }, [address]);

  if (error) return <div className="bg-[#ef4444]/10 border border-[#ef4444]/40 text-[#fca5a5] rounded-lg p-3 text-sm">{error}</div>;
  if (!data) return <div className="text-[#64748b] py-16 text-center animate-pulse">Analyzing exitability…</div>;

  const { exitability: e, primaryPool } = data;
  const chart = data.ohlcv.map((c) => ({ time: new Date(c.t * 1000).getHours() + ":00", price: c.c, volume: c.v }));

  return (
    <div>
      <div className="flex items-start justify-between flex-wrap gap-6 mb-8">
        <div className="flex items-center gap-4">
          {data.info?.image && <img src={data.info.image} alt="" className="w-14 h-14 rounded-xl border border-[#334155]" />}
          <div>
            <h1 className="text-2xl font-bold">{data.info?.name ?? data.primaryPool.name} <span className="text-[#94a3b8] font-medium">{data.info?.symbol}</span></h1>
            <p className="text-sm text-[#64748b] font-mono break-all">{address}</p>
            <p className="text-xs text-[#94a3b8] mt-1">Primary pool: <span className="text-[#f59e0b]">{primaryPool.name}</span> on {primaryPool.dex}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-6xl font-black tabular-nums leading-none" style={{ color: scoreColor(e.score) }}>{e.score}</div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#94a3b8] mt-2">Exitability · <span className={`capitalize font-semibold ${gradeStyle[e.grade]}`}>{e.grade}</span></div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4 mb-8">
        <div className="stat-card !border-[#f59e0b]/50 !bg-[#f59e0b]/5">
          <div className="text-[11px] uppercase tracking-wider text-[#f59e0b] font-semibold">You could exit at ≤5% impact</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">{fmtUsd(e.headline.exitableAt5PctUsd)}</div>
        </div>
        <div className="stat-card">
          <div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">You could exit at ≤1% impact</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">{fmtUsd(e.headline.exitableAt1PctUsd)}</div>
        </div>
        <div className="stat-card">
          <div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">Price impact of a $1,000 sell</div>
          <div className={`text-2xl font-bold mt-1 tabular-nums ${e.headline.impactOf1000Usd > 5 ? "text-[#ef4444]" : e.headline.impactOf1000Usd > 1 ? "text-[#fb923c]" : "text-[#34d399]"}`}>
            {e.headline.impactOf1000Usd.toFixed(2)}%
          </div>
        </div>
        <div className="stat-card"><div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">Pool liquidity (reserve)</div><div className="text-lg font-bold mt-1 tabular-nums">{fmtUsd(primaryPool.reserveUsd)}</div></div>
        <div className="stat-card"><div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">24h volume</div><div className="text-lg font-bold mt-1 tabular-nums">{fmtUsd(primaryPool.volume.h24)}</div></div>
        <div className="stat-card"><div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">24h tx / traders</div><div className="text-lg font-bold mt-1 tabular-nums">{primaryPool.txns.h24.buys + primaryPool.txns.h24.sells} <span className="text-[#64748b] text-sm">/ {primaryPool.txns.h24.buyers + primaryPool.txns.h24.sellers}</span></div></div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-sm font-semibold text-[#f8fafc] mb-4 uppercase tracking-wider text-[11px] text-[#94a3b8]">Score breakdown</h2>
          <div className="space-y-4">
            {Object.entries(e.components).map(([k, v]) => (
              <div key={k}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-zinc-300">{compLabels[k]}</span>
                  <span className="font-bold tabular-nums" style={{ color: scoreColor(v) }}>{Math.round(v)}/100</span>
                </div>
                <div className="h-2 bg-[#1a1f2e] rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${v}%`, background: scoreColor(v) }} />
                </div>
              </div>
            ))}
            <p className="text-xs text-[#64748b] pt-2 leading-relaxed">
              Score = Σ wᵢ·sᵢ where w = {Object.values(WEIGHTS).join(" / ")}. Weights are stated hypotheses — see <a href="/methodology" className="text-[#f59e0b] hover:underline">Methodology</a>.
            </p>
          </div>
        </div>

        <div className="card">
          <h2 className="text-[11px] font-semibold mb-4 uppercase tracking-wider text-[#94a3b8]">Liquidity reality check — signals</h2>
          {e.notes.length === 0
            ? <p className="text-sm text-[#34d399] font-medium">No red flags detected on this pool.</p>
            : <ul className="space-y-2.5 text-sm">
                {e.notes.map((n, i) => <li key={i} className="flex gap-2.5 leading-relaxed"><span className="text-[#fb923c] shrink-0">▲</span><span className="text-zinc-300">{n}</span></li>)}
              </ul>}
          {data.top10HolderPct !== null && (
            <div className="mt-4 pt-4 border-t border-[#334155] text-sm">
              <span className="text-[#94a3b8]">Top 10 holders: </span>
              <span className={`font-bold tabular-nums ${data.top10HolderPct > 60 ? "text-[#ef4444]" : "text-zinc-200"}`}>{data.top10HolderPct.toFixed(1)}%</span>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="text-[11px] font-semibold mb-4 uppercase tracking-wider text-[#94a3b8]">Price — last 48h (primary pool)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.35} /><stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient></defs>
                <CartesianGrid stroke="#272f42" strokeDasharray="3 3" />
                <XAxis dataKey="time" tick={{ fill: "#64748b", fontSize: 10 }} stroke="#334155" />
                <YAxis tick={{ fill: "#64748b", fontSize: 10 }} stroke="#334155" domain={["auto", "auto"]} tickFormatter={(v) => "$" + v.toPrecision(3)} />
                <Tooltip contentStyle={{ background: "#222735", border: "1px solid #334155", borderRadius: 10, fontSize: 12 }} />
                <Area type="monotone" dataKey="price" stroke="#f59e0b" fill="url(#g)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="text-[11px] font-semibold mb-4 uppercase tracking-wider text-[#94a3b8]">Pools &amp; concentration</h2>
          <table className="w-full text-sm">
            <thead className="text-[#64748b] text-left text-[11px] uppercase tracking-wider">
              <tr><th className="pb-2">Pool</th><th>Liquidity</th><th>24h Vol</th><th>Vol share</th><th>$1k impact</th></tr>
            </thead>
            <tbody>
              {data.pools.map((p, i) => (
                <tr key={i} className="border-t border-[#334155]/50">
                  <td className="py-2.5">{p.name} <span className="text-[#64748b] text-xs">({p.dex})</span></td>
                  <td className="tabular-nums">{fmtUsd(p.reserveUsd)}</td>
                  <td className="tabular-nums">{fmtUsd(p.volume24h)}</td>
                  <td className="tabular-nums">{(p.share * 100).toFixed(0)}%</td>
                  <td className={`tabular-nums font-semibold ${p.impact1000 > 5 ? "text-[#ef4444]" : "text-[#34d399]"}`}>{p.impact1000.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data.holders.length > 0 && (
          <div className="card">
            <h2 className="text-[11px] font-semibold mb-4 uppercase tracking-wider text-[#94a3b8]">Top holders</h2>
            <table className="w-full text-sm">
              <thead className="text-[#64748b] text-left text-[11px] uppercase tracking-wider"><tr><th className="pb-2">#</th><th>Address</th><th>Share</th></tr></thead>
              <tbody>
                {data.holders.map((h) => (
                  <tr key={h.rank} className="border-t border-[#334155]/50">
                    <td className="py-2.5 text-[#94a3b8] tabular-nums">{h.rank}</td>
                    <td className="font-mono text-xs break-all text-[#94a3b8]">{h.address.slice(0, 10)}…{h.address.slice(-6)}</td>
                    <td className={`tabular-nums font-semibold ${h.percentage > 15 ? "text-[#ef4444]" : ""}`}>{h.percentage.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-[#64748b] mt-8 leading-relaxed">
        Disclaimer: the Exitability Score is a data-driven estimate of current exit conditions — not a prediction of rug pulls and not financial advice.
      </p>
    </div>
  );
}
