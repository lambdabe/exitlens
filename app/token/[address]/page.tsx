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

export default function TokenDetail({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/token/${address}`).then((r) => r.json()).then((d) => {
      if (d.error) setError(d.error); else setData(d);
    }).catch((e) => setError(e.message));
  }, [address]);

  if (error) return <div className="bg-red-950/60 border border-red-800 text-red-200 rounded p-3 text-sm">{error}</div>;
  if (!data) return <div className="text-zinc-500 py-10 text-center">Analyzing exitability…</div>;

  const { exitability: e, primaryPool } = data;
  const chart = data.ohlcv.map((c) => ({ time: new Date(c.t * 1000).getHours() + ":00", price: c.c, volume: c.v }));

  return (
    <div>
      <div className="flex items-start justify-between flex-wrap gap-4 mb-6">
        <div className="flex items-center gap-4">
          {data.info?.image && <img src={data.info.image} alt="" className="w-12 h-12 rounded-full" />}
          <div>
            <h1 className="text-2xl font-bold">{data.info?.name ?? data.primaryPool.name} <span className="text-zinc-500">{data.info?.symbol}</span></h1>
            <p className="text-sm text-zinc-500 font-mono break-all">{address}</p>
            <p className="text-xs text-zinc-500 mt-1">Primary pool: {primaryPool.name} on {primaryPool.dex}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-5xl font-black" style={{ color: scoreColor(e.score) }}>{e.score}</div>
          <div className="text-xs uppercase tracking-widest text-zinc-500">Exitability · {e.grade}</div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <Stat label="You could exit at ≤5% impact" value={fmtUsd(e.headline.exitableAt5PctUsd)} accent />
        <Stat label="You could exit at ≤1% impact" value={fmtUsd(e.headline.exitableAt1PctUsd)} />
        <Stat label="Price impact of a $1,000 sell" value={`${e.headline.impactOf1000Usd.toFixed(2)}%`} accent={e.headline.impactOf1000Usd > 5} />
        <Stat label="Pool liquidity (reserve)" value={fmtUsd(primaryPool.reserveUsd)} />
        <Stat label="24h volume" value={fmtUsd(primaryPool.volume.h24)} />
        <Stat label="24h tx / traders" value={`${primaryPool.txns.h24.buys + primaryPool.txns.h24.sells} / ${primaryPool.txns.h24.buyers + primaryPool.txns.h24.sellers}`} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Panel title="Score breakdown">
          <div className="space-y-3">
            {Object.entries(e.components).map(([k, v]) => (
              <div key={k}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-zinc-300">{compLabels[k]}</span>
                  <span className="font-semibold" style={{ color: scoreColor(v) }}>{Math.round(v)}/100</span>
                </div>
                <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${v}%`, background: scoreColor(v) }} />
                </div>
              </div>
            ))}
            <p className="text-xs text-zinc-500 pt-2">
              Score = Σ wᵢ·sᵢ where w = {Object.values(WEIGHTS).join(" / ")}. Weights are stated hypotheses — see <a href="/methodology" className="text-emerald-400 underline">Methodology</a>.
            </p>
          </div>
        </Panel>

        <Panel title="Liquidity reality check — signals">
          {e.notes.length === 0
            ? <p className="text-sm text-emerald-300">No red flags detected on this pool.</p>
            : <ul className="space-y-2 text-sm">
                {e.notes.map((n, i) => <li key={i} className="flex gap-2"><span className="text-orange-400">▲</span><span className="text-zinc-300">{n}</span></li>)}
              </ul>}
          {data.top10HolderPct !== null && (
            <div className="mt-4 pt-3 border-t border-zinc-800 text-sm">
              <span className="text-zinc-400">Top 10 holders: </span>
              <span className={data.top10HolderPct > 60 ? "text-red-400 font-semibold" : "text-zinc-200"}>{data.top10HolderPct.toFixed(1)}%</span>
            </div>
          )}
        </Panel>

        <Panel title="Price — last 48h (primary pool)">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} /><stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient></defs>
                <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
                <XAxis dataKey="time" tick={{ fill: "#71717a", fontSize: 10 }} />
                <YAxis tick={{ fill: "#71717a", fontSize: 10 }} domain={["auto", "auto"]} tickFormatter={(v) => "$" + v.toPrecision(3)} />
                <Tooltip contentStyle={{ background: "#13141c", border: "1px solid #27272a", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="price" stroke="#10b981" fill="url(#g)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Pools & concentration">
          <table className="w-full text-sm">
            <thead className="text-zinc-500 text-left text-xs">
              <tr><th className="py-1.5">Pool</th><th>Liquidity</th><th>24h Vol</th><th>Vol share</th><th>$1k impact</th></tr>
            </thead>
            <tbody>
              {data.pools.map((p, i) => (
                <tr key={i} className="border-t border-zinc-800/60">
                  <td className="py-1.5">{p.name} <span className="text-zinc-600 text-xs">({p.dex})</span></td>
                  <td>{fmtUsd(p.reserveUsd)}</td>
                  <td>{fmtUsd(p.volume24h)}</td>
                  <td>{(p.share * 100).toFixed(0)}%</td>
                  <td className={p.impact1000 > 5 ? "text-red-400" : "text-emerald-400"}>{p.impact1000.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        {data.holders.length > 0 && (
          <Panel title="Top holders">
            <table className="w-full text-sm">
              <thead className="text-zinc-500 text-left text-xs"><tr><th className="py-1.5">#</th><th>Address</th><th>Share</th></tr></thead>
              <tbody>
                {data.holders.map((h) => (
                  <tr key={h.rank} className="border-t border-zinc-800/60">
                    <td className="py-1.5">{h.rank}</td>
                    <td className="font-mono text-xs break-all text-zinc-400">{h.address.slice(0, 10)}…{h.address.slice(-6)}</td>
                    <td className={h.percentage > 15 ? "text-red-400" : ""}>{h.percentage.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        )}
      </div>

      <p className="text-xs text-zinc-600 mt-8">
        Disclaimer: the Exitability Score is a data-driven estimate of current exit conditions — not a prediction of rug pulls and not financial advice.
      </p>
    </div>
  );
}

function scoreColor(s: number) {
  if (s < 25) return "#f87171"; if (s < 45) return "#fb923c";
  if (s < 65) return "#fde047"; if (s < 80) return "#34d399"; return "#6ee7b7";
}
function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-lg border p-4 ${accent ? "border-emerald-800/60 bg-emerald-950/20" : "border-zinc-800 bg-zinc-900/40"}`}>
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="text-xl font-bold mt-1">{value}</div>
    </div>
  );
}
function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-5">
      <h2 className="text-sm font-semibold text-zinc-300 mb-3">{title}</h2>
      {children}
    </div>
  );
}
