// EXITLENS — Exitability Engine
// Transparent, rule-based scoring of how much money can actually exit a token
// without destroying its price. All components normalized 0-100; weights are
// hypotheses, not a financial-risk model.

export const WEIGHTS = {
  liquidityDepth: 0.35,
  liquidityStability: 0.25,
  tradingActivity: 0.2,
  marketConcentration: 0.1,
  holderDistribution: 0.1,
} as const;

const clamp = (x: number) => Math.max(0, Math.min(100, x));
const num = (v: unknown): number => {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : 0;
};

// Constant-product AMM price impact for a sell of `usd` into a pool with
// reserve_in_usd of the base side. Approximation for x*y=k pools (AMM pools);
// CLMM/DLMM impact differs but this is a conservative first-order estimate.
export function priceImpactPct(sellUsd: number, reserveUsd: number): number {
  if (reserveUsd <= 0) return 100;
  // Selling sellUsd worth removes roughly half the pool value from the base
  // side in a 50/50 pool; k constant: impact ≈ sellUsd / (reserveUsd + sellUsd)
  return (sellUsd / (reserveUsd + sellUsd)) * 100;
}

// Largest USD exit that keeps price impact under `maxImpactPct`.
export function exitableUsd(reserveUsd: number, maxImpactPct: number): number {
  // impact = s/(R+s) = p  =>  s = R*p/(1-p)
  const p = maxImpactPct / 100;
  return (reserveUsd * p) / (1 - p);
}

export interface PoolLike {
  address: string;
  name: string;
  dex: string;
  reserveUsd: number;
  volume: { m5: number; h1: number; h6: number; h24: number };
  txns: { h1: { buys: number; sells: number; buyers: number; sellers: number }; h24: { buys: number; sells: number; buyers: number; sellers: number } };
  priceChangePct: { h1: number; h6: number; h24: number };
  createdAt?: string;
  fdvUsd?: number | null;
}

export interface OhlcvPoint { t: number; o: number; h: number; l: number; c: number; v: number }

export interface ExitabilityResult {
  score: number;
  grade: "fragile" | "weak" | "moderate" | "healthy" | "strong";
  components: {
    liquidityDepth: number;
    liquidityStability: number;
    tradingActivity: number;
    marketConcentration: number;
    holderDistribution: number;
  };
  headline: {
    exitableAt5PctUsd: number; // USD you could sell in the top pool at <=5% impact
    exitableAt1PctUsd: number;
    impactOf1000Usd: number; // price impact % of a $1,000 sell
  };
  notes: string[];
}

// --- Component scores -------------------------------------------------------

// Liquidity depth (35%): log-scaled reserve on the primary pool.
function scoreDepth(reserveUsd: number): number {
  if (reserveUsd <= 0) return 0;
  // $1k -> ~20, $10k -> ~40, $100k -> ~60, $1M -> ~80, $10M+ -> ~100
  return clamp(((Math.log10(reserveUsd) - 3) / 7) * 100);
}

// Liquidity stability (25%): how persistent is volume across time buckets +
// how violent are recent price moves (a token with stable reserve usually has
// bounded candles). Derived from pool snapshots + OHLCV when available.
function scoreStability(pool: PoolLike, ohlcv?: OhlcvPoint[]): number {
  let s = 0;
  const v = pool.volume;
  // Volume persistence: does 24h volume appear across shorter windows too?
  const ratios = v.h24 > 0 ? [v.h6 / v.h24, v.h1 / v.h24, v.m5 / v.h24] : [0, 0, 0];
  const expected = [6 / 24, 1 / 24, (5 / 60) / 24];
  const persistence =
    (clamp((ratios[0] / expected[0]) * 50) + clamp((ratios[1] / expected[1]) * 50) + clamp((ratios[2] / expected[2]) * 50)) / 3;
  s += persistence * 0.5;
  if (ohlcv && ohlcv.length >= 12) {
    // Candle wickiness: avg (high-low)/close — small bounded candles = stable
    const wick = ohlcv.slice(-12).reduce((a, c) => a + (c.h - c.l) / Math.max(c.c, 1e-18), 0) / 12;
    s += clamp(100 - wick * 100) * 0.3;
    // Volume consistency over the window (low CV = consistent activity)
    const vs = ohlcv.slice(-12).map((c) => c.v);
    const mean = vs.reduce((a, b) => a + b, 0) / vs.length;
    const sd = Math.sqrt(vs.reduce((a, b) => a + (b - mean) ** 2, 0) / vs.length);
    const cv = mean > 0 ? sd / mean : 1;
    s += clamp(100 - cv * 100) * 0.2;
  } else {
    s += 25; // neutral when no history
  }
  return clamp(s);
}

// Trading activity (20%): real tx counts and a healthy buy/sell + trader mix.
function scoreActivity(pool: PoolLike): number {
  const t = pool.txns;
  const tx24 = t.h24.buys + t.h24.sells;
  if (tx24 <= 0) return 0;
  // log scale: 10 tx -> 30, 100 -> 55, 1000 -> 80, 10000 -> 100
  const volumeScore = clamp(((Math.log10(tx24) - 1) / 4) * 100);
  // Unique traders: wash trading often = few traders, many txs
  const traderScore = clamp(((Math.log10(Math.max(t.h24.buyers + t.h24.sellers, 1)) - 0.5) / 3.5) * 100);
  // Buy/sell balance: extreme imbalance (all buys after launch, or dump)
  const buys = t.h24.buys, sells = t.h24.sells;
  const balance = buys + sells > 0 ? 1 - Math.abs(buys - sells) / (buys + sells) : 0;
  return clamp(volumeScore * 0.5 + traderScore * 0.3 + balance * 100 * 0.2);
}

// Market concentration (10%): reliance on a single pool. Higher = better when
// volume is spread across pools (less single-point-of-failure), but a token
// with only one pool and deep liquidity is still fine. We score the *volume*
// share of the top pool; if it's 100% AND reserve is thin, it's fragile.
function scoreConcentration(topPoolVolumeShare: number, poolCount: number, reserveUsd: number): number {
  let s = 100;
  if (poolCount <= 1) s -= 30; // single pool = single point of failure
  if (topPoolVolumeShare > 0.95) s -= 20;
  if (reserveUsd < 10000) s -= 30;
  return clamp(s);
}

// Holder distribution (10%): top-10 holders concentration.
function scoreHolders(top10Pct: number | null): number {
  if (top10Pct === null) return 50; // unknown = neutral, flagged in notes
  // 0% -> 100, 50% -> ~55, 90% -> ~10
  return clamp(100 - top10Pct * 1.0);
}

export function grade(score: number): ExitabilityResult["grade"] {
  if (score < 25) return "fragile";
  if (score < 45) return "weak";
  if (score < 65) return "moderate";
  if (score < 80) return "healthy";
  return "strong";
}

export interface ScoreInput {
  primaryPool: PoolLike;
  allPoolCount: number;
  topPoolVolumeShare: number;
  ohlcv?: OhlcvPoint[];
  top10HolderPct?: number | null;
}

export function computeExitability(input: ScoreInput): ExitabilityResult {
  const { primaryPool, allPoolCount, topPoolVolumeShare, ohlcv, top10HolderPct } = input;
  const notes: string[] = [];

  const liquidityDepth = scoreDepth(primaryPool.reserveUsd);
  const liquidityStability = scoreStability(primaryPool, ohlcv);
  const tradingActivity = scoreActivity(primaryPool);
  const marketConcentration = scoreConcentration(topPoolVolumeShare, allPoolCount, primaryPool.reserveUsd);
  const holderDistribution = scoreHolders(top10HolderPct ?? null);

  if (top10HolderPct != null && top10HolderPct >= 60) notes.push(`Top 10 holders control ${top10HolderPct.toFixed(0)}% of supply.`);
  if (allPoolCount <= 1) notes.push("Only one pool exists for this token — single point of failure.");
  if (primaryPool.volume.h6 === 0 && primaryPool.volume.h24 > 0) notes.push("No trading in the last 6 hours despite 24h volume — activity may be concentrated in bursts.");
  if (primaryPool.reserveUsd < 10000) notes.push("Pool reserve under $10k — even small sells move the price.");
  const traders = primaryPool.txns.h24.buyers + primaryPool.txns.h24.sellers;
  if (primaryPool.txns.h24.buys + primaryPool.txns.h24.sells > 200 && traders < 20) notes.push(`High tx count with very few unique traders (${traders}) — possible wash trading.`);

  const score = Math.round(
    liquidityDepth * WEIGHTS.liquidityDepth +
      liquidityStability * WEIGHTS.liquidityStability +
      tradingActivity * WEIGHTS.tradingActivity +
      marketConcentration * WEIGHTS.marketConcentration +
      holderDistribution * WEIGHTS.holderDistribution
  );

  return {
    score,
    grade: grade(score),
    components: { liquidityDepth, liquidityStability, tradingActivity, marketConcentration, holderDistribution },
    headline: {
      exitableAt5PctUsd: exitableUsd(primaryPool.reserveUsd, 5),
      exitableAt1PctUsd: exitableUsd(primaryPool.reserveUsd, 1),
      impactOf1000Usd: priceImpactPct(1000, primaryPool.reserveUsd),
    },
    notes,
  };
}

export function fmtUsd(n: number): string {
  if (!Number.isFinite(n)) return "$0";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  return `$${n.toFixed(2)}`;
}
