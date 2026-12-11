"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fmtUsd } from "@/lib/exitability";

interface Row {
  symbol: string; name: string; image: string | null; tokenAddress: string; usd: number;
  score: number; grade: string; reserveUsd: number; exitable5Usd: number; exitable5Label: string;
  impact1000: number; liquidatablePct: number; notes: string[]; components: Record<string, number> | null;
}

function scoreColor(s: number) {
  if (s < 25) return "#ef4444"; if (s < 45) return "#fb923c";
  if (s < 65) return "#f59e0b"; if (s < 80) return "#34d399"; return "#6ee7b7";
}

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

  useEffect(() => {
    const q = searchParams.get("address");
    if (q && q.length >= 32 && !autoRan.current) { autoRan.current = true; analyze(q.trim()); }
  }, [searchParams]);

  const fragile = rows?.filter((r) => r.usd > 1 && r.liquidatablePct < 50) ?? [];

  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.2em] text-[#f59e0b] font-semibold mb-2">Personal risk report</p>
      <h1 className="text-2xl md:text-3xl font-bold mb-2">Wallet liquidity risk report</h1>
      <p className="text-[#94a3b8] text-sm mb-8 max-w-2xl leading-relaxed">
        Connect your Solana wallet (read-only) and see which of your holdings can actually be exited — CoinGecko wallet balances + onchain pool analytics.
      </p>

      <div className="flex flex-wrap gap-3 items-center mb-8 card !p-4">
        {publicKey ? (
          <button onClick={() => analyze(publicKey.toBase58())} className="btn-primary">
            Analyze {publicKey.toBase58().slice(0, 6)}…{publicKey.toBase58().slice(-4)}
          </button>
        ) : (
          <p className="text-sm text-[#94a3b8]">Connect Phantom / Solflare above, or paste an address:</p>
        )}
        <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Solana address (So11… or wallet)"
          className="field font-mono w-full sm:w-96" />
        <button onClick={() => manual.length >= 32 && analyze(manual.trim())} disabled={manual.length < 32} className="btn-secondary">
          Analyze
        </button>
      </div>

      {loading && <div className="text-[#64748b] py-14 text-center animate-pulse">Fetching balances &amp; analyzing pools…</div>}
      {msg && <div className="bg-[#272f42] border border-[#334155] text-[#94a3b8] rounded-lg p-3.5 text-sm mb-4">{msg}</div>}

      {rows && rows.length > 0 && (
        <>
          {fragile.length > 0 && (
            <div className="mb-6 rounded-xl border border-[#ef4444]/40 bg-[#ef4444]/5 p-5">
              <h2 className="font-bold text-[#fca5a5] mb-3">⚠ {fragile.length} holding{fragile.length > 1 ? "s" : ""} you couldn&apos;t fully exit at ≤5% impact</h2>
              <ul className="text-sm space-y-1.5 text-zinc-300 leading-relaxed">
                {fragile.map((r) => (
                  <li key={r.tokenAddress}>
                    <b>{r.symbol}</b>: position {fmtUsd(r.usd)}, but only <span className="text-[#fca5a5] font-semibold">{r.exitable5Label}</span> could exit without moving the price ({r.liquidatablePct.toFixed(0)}% of position).
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-[#334155] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#1a1f2e] text-[#94a3b8] text-[11px] uppercase tracking-wider text-left">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Asset</th><th className="px-4 py-3 font-semibold">Value</th>
                    <th className="px-4 py-3 font-semibold">Exitability</th><th className="px-4 py-3 font-semibold">Pool liquidity</th>
                    <th className="px-4 py-3 font-semibold">Your exit at ≤5%</th><th className="px-4 py-3 font-semibold">Liquidatable</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t border-[#334155]/60 hover:bg-[#272f42]/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {r.image && <img src={r.image} className="w-6 h-6 rounded-full" alt="" />}
                          <a href={`/token/${r.tokenAddress}`} className="font-semibold hover:text-[#f59e0b]">{r.symbol}</a>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{fmtUsd(r.usd)}</td>
                      <td className="px-4 py-3">
                        <span className="font-bold tabular-nums" style={{ color: scoreColor(r.score) }}>{r.score}</span>
                        <span className="text-xs text-[#64748b] ml-1.5 capitalize">{r.grade}</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{fmtUsd(r.reserveUsd)}</td>
                      <td className="px-4 py-3 tabular-nums text-[#34d399] font-semibold">{r.exitable5Label}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-20 h-1.5 bg-[#1a1f2e] rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.liquidatablePct)}%`, background: scoreColor(r.liquidatablePct) }} />
                          </div>
                          <span className={`tabular-nums font-semibold ${r.liquidatablePct < 50 ? "text-[#ef4444]" : "text-[#34d399]"}`}>{r.liquidatablePct.toFixed(0)}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-xs text-[#64748b] mt-3">Wallet total: <span className="text-zinc-300 font-semibold">{fmtUsd(totalUsd)}</span> · read-only analysis, no transactions are signed.</p>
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
