export default function Methodology() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold mb-2">Methodology — the Exitability Engine</h1>
      <p className="text-[#94a3b8] mb-6">
        EXITLENS answers one question: <b className="text-zinc-200">how much money can actually exit this token without destroying its price?</b>
        The score is a transparent, rule-based model over CoinGecko onchain data (GeckoTerminal). Every component is shown on the token page — nothing is a black box.
      </p>

      <section className="rounded-xl border border-[#334155] bg-[#222735]/60 p-5 mb-5">
        <h2 className="font-semibold mb-3">Exitability Score (0–100)</h2>
        <p className="text-sm text-zinc-300 mb-3">Score = Σ wᵢ·sᵢ, each sᵢ normalized to 0–100. Weights are stated hypotheses to validate, not a proven financial-risk model.</p>
        <table className="w-full text-sm">
          <thead className="text-zinc-500 text-left text-xs"><tr><th className="py-1.5">Component</th><th>Weight</th><th>Input (CoinGecko)</th></tr></thead>
          <tbody className="text-zinc-300">
            <tr className="border-t border-zinc-800"><td className="py-2">Liquidity depth</td><td>35%</td><td>Pool reserve_in_usd (log-scaled)</td></tr>
            <tr className="border-t border-zinc-800"><td className="py-2">Liquidity stability</td><td>25%</td><td>Volume persistence across m5/h1/h6/h24 buckets + OHLCV candle wickiness &amp; volume consistency</td></tr>
            <tr className="border-t border-zinc-800"><td className="py-2">Trading activity</td><td>20%</td><td>24h transaction count (log), unique traders, buy/sell balance</td></tr>
            <tr className="border-t border-zinc-800"><td className="py-2">Market concentration</td><td>10%</td><td>Share of volume in the top pool, pool count, reserve floor</td></tr>
            <tr className="border-t border-zinc-800"><td className="py-2">Holder distribution</td><td>10%</td><td>Top-10 holders share of supply (top_holders endpoint)</td></tr>
          </tbody>
        </table>
      </section>

      <section className="rounded-xl border border-[#334155] bg-[#222735]/60 p-5 mb-5">
        <h2 className="font-semibold mb-3">Exit simulation</h2>
        <p className="text-sm text-zinc-300">
          Using a constant-product (x·y=k) approximation on the primary pool&apos;s reserve, we compute the price impact of a sell of size s as
          <span className="font-mono text-emerald-300 mx-2">impact = s / (R + s)</span>
          and invert it to report the largest exit that keeps impact under 1% and 5%:
          <span className="font-mono text-emerald-300 mx-2">s* = R·p / (1 − p)</span>
          This is deliberately conservative for CLMM/DLMM pools (concentrated liquidity often allows <i>larger</i> exits within a tick range).
        </p>
      </section>

      <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-5">
        <h2 className="font-semibold mb-3">What it is not</h2>
        <p className="text-sm text-zinc-300">
          The Exitability Score is <b>not</b> a prediction of rug pulls and not a guarantee that you can sell. It measures current exit conditions from onchain data.
          Signals like high tx-count with few unique traders flag possible wash trading; they are shown as notes, not verdicts.
        </p>
      </section>

      <section className="mt-5 rounded-lg border border-zinc-800 bg-zinc-900/40 p-5">
        <h2 className="font-semibold mb-3">CoinGecko API usage</h2>
        <ul className="text-sm text-zinc-300 space-y-1.5 list-disc pl-5">
          <li><code className="text-emerald-300">/onchain/pools/megafilter</code> — Solana pool discovery by age, liquidity, volume (Analyst+)</li>
          <li><code className="text-emerald-300">/onchain/networks/solana/tokens/&lt;addr&gt;/pools</code> — all pools per token for concentration</li>
          <li><code className="text-emerald-300">/onchain/networks/solana/pools/&lt;addr&gt;/ohlcv/hour</code> — stability &amp; price chart</li>
          <li><code className="text-emerald-300">/onchain/networks/solana/tokens/&lt;addr&gt;/top_holders</code> — holder distribution</li>
          <li><code className="text-emerald-300">/onchain/networks/solana/pools/&lt;addr&gt;/trades</code> — raw trade activity</li>
          <li><code className="text-emerald-300">/onchain/wallets/&lt;addr&gt;/balances</code> — wallet holdings for the risk report (wallet balances support, Dec 2026)</li>
        </ul>
      </section>
    </div>
  );
}
