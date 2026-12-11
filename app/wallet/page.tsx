"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { fmtUsd } from "@/lib/exitability";

interface Row {
  symbol: string; name: string; image: string | null; tokenAddress: string; usd: number;
  score: number; grade: string; reserveUsd: number; exitable5Usd: number; exitable5Label: string;
  impact1000: number; liquidatablePct: number; notes: string[]; components: Record<string, number> | null;
}

function scoreColor(s: number) {
  if (s < 25) return "#f87171"; if (s < 45) return "#fb923c";
  if (s < 65) return "#fde047"; if (s < 80) return "#34d399"; return "#6ee7b7";
}

import { useSearchParams } from "next/navigation";

function WalletReport() {
  const searchParams = useSearchParams();
  const { publicKey } = useWallet();
  const [manual, setManual] = useState("");
  const [addr, setAddr] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [totalUsd, setTotalUsd] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const autoRan = useRef(false);

  const analyze = async (address: string) => {
    setLoading(true); setMsg(null); setRows(null); setAddr(address);
    try {
      const res = await fetch(`/api/wallet/${address}`);
      const d = await res.json();
      if (d.error) setMsg(d.error);
      else { setRows(d.rows); setTotalUsd(d.totalUsd); if (d.message) setMsg(d.message); }
    } catch (e: any) { setMsg(e.message); }
    setLoading(false);
  };

  // Auto-analyze when ?address= is provided (demo / deep-link support).
  useEffect(() => {
    const q = searchParams.get("address");
    if (q && q.length >= 32 && !autoRan.current) { autoRan.current = true; analyze(q.trim()); }
  }, [searchParams]);

  const fragile = rows?.filter((r) => r.usd > 1 && r.liquidatablePct < 50) ?? [];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Wallet liquidity risk report</h1>
      <p className="text-zinc-400 text-sm mb-6">
        Connect your Solana wallet (read-only) and see which of your holdings can actually be exited — CoinGecko wallet balances + onchain pool analytics.
      </p>

      <div className="flex flex-wrap gap-3 items-center mb-8">
        {publicKey ? (
          <button onClick={() => analyze(publicKey.toBase58())} className="bg-emerald-500 text-emerald-950 font-bold text-sm px-4 py-2 rounded hover:bg-emerald-400">
            Analyze {publicKey.toBase58().slice(0, 6)}…{publicKey.toBase58().slice(-4)}
          </button>
        ) : (
          <p className="text-sm text-zinc-500">Connect Phantom / Solflare above, or paste an address:</p>
        )}
        <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Solana address (So11… or wallet)"
          className="bg-zinc-900 border border-zinc-700 rounded px-3 py-2 text-sm w-96 font-mono" />
        <button onClick={() => manual.length >= 32 && analyze(manual.trim())} disabled={manual.length < 32}
          className="bg-zinc-700 text-zinc-100 font-bold text-sm px-4 py-2 rounded hover:bg-zinc-600 disabled:opacity-40">
          Analyze
        </button>
      </div>

      {loading && <div className="text-zinc-500 py-8 text-center">Fetching balances & analyzing pools…</div>}
      {msg && <div className="bg-zinc-900 border border-zinc-700 text-zinc-300 rounded p-3 text-sm mb-4">{msg}</div>}

      {rows && rows.length > 0 && (
        <>
          {fragile.length > 0 && (
            <div className="mb-6 rounded-lg border border-red-900/60 bg-red-950/30 p-4">
              <h2 className="font-semibold text-red-300 mb-2">⚠ {fragile.length} holding{fragile.length > 1 ? "s" : ""} you couldn&apos;t fully exit at ≤5% impact</h2>
              <ul className="text-sm space-y-1 text-zinc-300">
                {fragile.map((r) => (
                  <li key={r.tokenAddress}>
                    <b>{r.symbol}</b>: position {fmtUsd(r.usd)}, but only <span className="text-red-300">{r.exitable5Label}</span> could exit without moving the price ({r.liquidatablePct.toFixed(0)}% of position).
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-lg border border-zinc-800 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-900/70 text-zinc-400 text-left">
                <tr><th className="px-3 py-2.5">Asset</th><th className="px-3 py-2.5">Value</th><th className="px-3 py-2.5">Exitability</th>
                    <th className="px-3 py-2.5">Pool liquidity</th><th className="px-3 py-2.5">Your exit at ≤5%</th><th className="px-3 py-2.5">Liquidatable</th></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-t border-zinc-800">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        {r.image && <img src={r.image} className="w-5 h-5 rounded-full" alt="" />}
                        <a href={`/token/${r.tokenAddress}`} className="font-semibold hover:text-emerald-400">{r.symbol}</a>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">{fmtUsd(r.usd)}</td>
                    <td className="px-3 py-2.5">
                      <span className="font-bold" style={{ color: scoreColor(r.score) }}>{r.score}</span>
                      <span className="text-xs text-zinc-500 ml-1 capitalize">{r.grade}</span>
                    </td>
                    <td className="px-3 py-2.5">{fmtUsd(r.reserveUsd)}</td>
                    <td className="px-3 py-2.5 text-emerald-300">{r.exitable5Label}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div className="h-full" style={{ width: `${Math.min(100, r.liquidatablePct)}%`, background: scoreColor(r.liquidatablePct) }} />
                        </div>
                        <span className={r.liquidatablePct < 50 ? "text-red-400" : "text-emerald-400"}>{r.liquidatablePct.toFixed(0)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500 mt-3">Wallet total: {fmtUsd(totalUsd)} · read-only analysis, no transactions are signed.</p>
        </>
      )}
    </div>
  );
}

export default function WalletPage() {
  return (
    <Suspense fallback={<div className="text-zinc-500 py-10 text-center">Loading…</div>}>
      <WalletReport />
    </Suspense>
  );
}
