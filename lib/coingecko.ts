// Server-side CoinGecko Pro API client (key never leaves the server).
const BASE = "https://pro-api.coingecko.com/api/v3";

async function cg<T = any>(path: string, params: Record<string, string | number | undefined> = {}, revalidate = 60): Promise<T> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  const res = await fetch(url.toString(), {
    headers: { "x-cg-pro-api-key": process.env.COINGECKO_API_KEY ?? "" },
    next: { revalidate },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`CoinGecko ${res.status} ${path}: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

export const num = (v: unknown): number => {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : 0;
};

export interface PoolRaw {
  id: string;
  attributes: {
    address: string;
    name: string;
    pool_created_at: string;
    fdv_usd: string | null;
    market_cap_usd: string | null;
    base_token_price_usd: string;
    price_change_percentage: Record<string, string>;
    transactions: Record<string, { buys: number; sells: number; buyers: number; sellers: number; unique_traders?: number }>;
    volume_usd: Record<string, string>;
    reserve_in_usd: string;
  };
  relationships: { base_token: { data: { id: string } }; quote_token: { data: { id: string } }; dex: { data: { id: string } } };
}

function toPoolLike(p: PoolRaw) {
  return {
    address: p.attributes.address,
    name: p.attributes.name,
    dex: p.relationships.dex.data.id,
    baseTokenId: p.relationships.base_token.data.id, // "solana_<addr>"
    baseTokenAddress: p.relationships.base_token.data.id.replace(/^solana_/, ""),
    reserveUsd: num(p.attributes.reserve_in_usd),
    volume: {
      m5: num(p.attributes.volume_usd.m5),
      h1: num(p.attributes.volume_usd.h1),
      h6: num(p.attributes.volume_usd.h6),
      h24: num(p.attributes.volume_usd.h24),
    },
    txns: {
      h1: { buys: p.attributes.transactions.h1.buys, sells: p.attributes.transactions.h1.sells, buyers: p.attributes.transactions.h1.buyers, sellers: p.attributes.transactions.h1.sellers },
      h24: { buys: p.attributes.transactions.h24.buys, sells: p.attributes.transactions.h24.sells, buyers: p.attributes.transactions.h24.buyers, sellers: p.attributes.transactions.h24.sellers },
    },
    priceChangePct: {
      h1: num(p.attributes.price_change_percentage.h1),
      h6: num(p.attributes.price_change_percentage.h6),
      h24: num(p.attributes.price_change_percentage.h24),
    },
    createdAt: p.attributes.pool_created_at,
    fdvUsd: p.attributes.fdv_usd ? num(p.attributes.fdv_usd) : null,
  };
}

// Megafilter: discover Solana pools by age / liquidity / volume.
export async function scanPools(opts: { maxAgeHours?: number; minReserve?: number; sort?: string; page?: number } = {}) {
  const { maxAgeHours, minReserve = 3000, sort = "h24_volume_usd_desc", page = 1 } = opts;
  const params: Record<string, string | number> = { networks: "solana", page, sort, reserve_in_usd_min: minReserve };
  if (maxAgeHours) params.pool_age_max = maxAgeHours;
  const data = await cg<{ data: PoolRaw[] }>("/onchain/pools/megafilter", params, 120);
  return data.data.map(toPoolLike);
}

export async function tokenPools(tokenAddress: string) {
  const data = await cg<{ data: PoolRaw[] }>(`/onchain/networks/solana/tokens/${tokenAddress}/pools`, { page: 1 }, 60);
  return data.data.map(toPoolLike);
}

export async function poolOhlcv(poolAddress: string, timeframe = "hour", aggregate = 1, limit = 60): Promise<{ t: number; o: number; h: number; l: number; c: number; v: number }[]> {
  const data = await cg<{ data: { attributes: { ohlcv_list: number[][] } } }>(
    `/onchain/networks/solana/pools/${poolAddress}/ohlcv/${timeframe}`,
    { aggregate, limit },
    120
  );
  return (data.data?.attributes?.ohlcv_list ?? [])
    .map((r) => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] }))
    .sort((a, b) => a.t - b.t);
}

export async function topHolders(tokenAddress: string): Promise<{ top10Pct: number | null; holders: { rank: number; address: string; percentage: number; value: number }[] } | null> {
  try {
    const data = await cg<{ data: { attributes: { holders: { rank: number; address: string; percentage: string; value: string }[] } } }>(
      `/onchain/networks/solana/tokens/${tokenAddress}/top_holders`,
      {},
      120
    );
    const holders = (data.data?.attributes?.holders ?? []).map((h) => ({
      rank: h.rank,
      address: h.address,
      percentage: num(h.percentage),
      value: num(h.value),
    }));
    const top10 = holders.filter((h) => h.rank <= 10);
    const top10Pct = top10.reduce((a, h) => a + h.percentage, 0);
    return { top10Pct: top10.length ? top10Pct : null, holders };
  } catch {
    return null;
  }
}

export async function tokenInfo(tokenAddress: string) {
  try {
    const data = await cg<{ data: { attributes: any } }>(`/onchain/networks/solana/tokens/${tokenAddress}/info`, {}, 300);
    return {
      name: data.data.attributes.name,
      symbol: data.data.attributes.symbol,
      image: data.data.attributes.image_url,
      discord: data.data.attributes.discord_url,
      twitter: data.data.attributes.twitter_handle,
      website: (data.data.attributes.websites ?? [])[0] ?? null,
    };
  } catch {
    return null;
  }
}

export interface WalletHolding { tokenAddress: string; symbol: string; name: string; image: string | null; usd: number; amount: number }

// Wallet balances endpoint (Analyst+, launched Dec 2026).
export async function walletBalances(address: string): Promise<WalletHolding[]> {
  const data = await cg<{ data: { attributes: { total_value_usd: string; balances: any[] } } }>(
    `/onchain/wallets/${address}/balances`,
    { networks: "solana" },
    30
  );
  const attrs = data.data.attributes;
  const balances = attrs.balances ?? [];
  const NATIVE_SOL = "So11111111111111111111111111111111111111112";
  return balances
    .map((b: any) => ({
      tokenAddress: b.token_address ?? (b.token_type === "native" ? NATIVE_SOL : b.address ?? ""),
      symbol: b.symbol ?? "?",
      name: b.name ?? "",
      image: b.image_url ?? b.image_small_url ?? null,
      usd: num(b.value_usd),
      amount: num(b.balance),
    }))
    .filter((h: WalletHolding) => h.usd > 0.5 && h.tokenAddress)
    .sort((a: WalletHolding, b: WalletHolding) => b.usd - a.usd);
}
