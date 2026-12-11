# EXITLENS

**The market cap is a lie. Can you actually exit?**

EXITLENS is a Solana analytics app that scores tokens on **exitability** — how much money can actually leave a token without destroying its price. Market cap, FDV and volume mean nothing if the liquidity underneath evaporates on the first real sell.

**Live app:** https://exitlens-ten.vercel.app

![EXITLENS architecture](docs/architecture.svg)

## Features

1. **Scanner** (`/`) — Solana pools via the CoinGecko Megafilter (filter by age, liquidity, sort by volume / trending), each scored 0–100.
2. **Token exitability page** (`/token/<mint>`) — full breakdown of the Exitability Score, exit simulation (largest exit at ≤5% and ≤1% price impact, price impact of a $1,000 sell), price chart (pool OHLCV), pool concentration table, top holders, and plain-language liquidity reality-check signals (e.g. "Top 10 holders control 97% of supply", "no trading in the last 6 hours").
3. **Wallet liquidity risk report** (`/wallet`) — connect Phantom/Solflare (read-only) or paste an address; the app pulls your holdings via CoinGecko wallet balances, then shows per-asset exitability and **what % of your position could exit at ≤5% impact**. Flags holdings you couldn't fully exit.
4. **Methodology** (`/methodology`) — the transparent scoring model.

## Exitability Score (0–100)

`Score = Σ wᵢ·sᵢ`, each component normalized 0–100. Weights are stated hypotheses to validate, not a proven financial-risk model.

| Component | Weight | Input (CoinGecko API) |
|---|---|---|
| Liquidity depth | 35% | Pool `reserve_in_usd` (log-scaled) |
| Liquidity stability | 25% | Volume persistence across m5/h1/h6/h24 buckets + OHLCV candle wickiness & volume consistency |
| Trading activity | 20% | 24h tx count (log), unique traders, buy/sell balance |
| Market concentration | 10% | Volume share of the top pool, pool count, reserve floor |
| Holder distribution | 10% | Top-10 holders share of supply |

**Exit simulation:** constant-product approximation on the primary pool: `impact = s / (R + s)`, inverted to `s* = R·p/(1−p)` for the largest exit at ≤p% impact. Deliberately conservative for CLMM/DLMM pools.

**What it is NOT:** the score is not a rug-pull prediction and not financial advice. It measures current exit conditions from onchain data.

## How CoinGecko API is used

CoinGecko is the core data engine — every number on screen comes from it (Pro API, Analyst plan):

| Endpoint | Use |
|---|---|
| `/onchain/pools/megafilter` | Solana pool discovery by age, liquidity, volume, trending (Analyst+) |
| `/onchain/networks/solana/tokens/{addr}/pools` | All pools per token → concentration scoring |
| `/onchain/networks/solana/pools/{addr}/ohlcv/hour` | Liquidity stability + price chart |
| `/onchain/networks/solana/tokens/{addr}/top_holders` | Holder distribution (Analyst+) |
| `/onchain/wallets/{addr}/balances` | Wallet holdings for the risk report (Analyst+, Dec 2026) |
| `/onchain/networks/solana/tokens/{addr}/info` | Token metadata |

All API calls happen in Next.js server routes (`app/api/**`) — the API key never reaches the browser. Responses are cached (`revalidate`) to stay well within rate limits.

## How Solana is used

- **Wallet connection**: standard Solana wallet adapter (Phantom, Solflare) on mainnet-beta — read-only; no transactions are signed. The connected public key drives the personal liquidity-risk report.
- **Onchain data**: every token/pool is a real Solana mint and pool address (pump.fun AMM, Meteora, Raydium, Orca...); holdings are mapped to their onchain pools and reserves.

## Run locally

```bash
npm install
cp .env.example .env.local   # add your COINGECKO_API_KEY
npm run dev                  # http://localhost:3000
```

## Deploy

```bash
vercel --prod
# env: COINGECKO_API_KEY
```

## Stack

Next.js 15 (App Router, server routes) · Tailwind · Recharts · @solana/wallet-adapter · CoinGecko Pro API.

Built for the Superteam Earn × Coingecko **Long Tail** hackathon (Analytics track), December 2026.
