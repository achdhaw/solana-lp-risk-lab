# Solana LP Risk Lab

Long Tail Trading and Financial Markets entry. Solana LP Risk Lab loads live Solana pools, supports pool address or token mint lookup, compares pool quality with transparent breakdown and penalties, adds pool OHLCV history, CoinGecko SOL 30d realized volatility, and Solana RPC mint, freeze, and largest holder checks, sizes a paper LP position from a hard risk budget, estimates fee APR with volume haircut sensitivity, shows impermanent loss scenarios with net versus hold and net versus capital side by side, and saves a decision log locally with copy, JSON, and CSV export.

> Screenshots and the 30 second demo video were regenerated from the current build on 2026-12-11 with live CoinGecko Analyst data. The form still needs the same video on YouTube, Loom, or X.

![Solana LP Risk Lab overview](docs/assets/screenshot-1-overview.png)
![Decision log and scenarios](docs/assets/screenshot-2-decision.png)
![Pool comparison and evidence](docs/assets/screenshot-3-compare.png)

Built for the Long Tail hackathon in December 2026 as a new project for this track. It is not an existing project with a later feature added.

## Demo

Video file: `docs/assets/demo-video.mp4` in this repository, under 3 minutes. The submission form must link the same video on YouTube, Loom, or X, viewable by anyone with the link, as the listing requires.

Run locally:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Test

```bash
node --test tests/*.test.js
```

21 tests cover IL, fee sensitivity, verdict downgrades, OHLCV summary, CSV metadata, and the public versus Pro request builder, including that a visitor key never enters a URL.

## How CoinGecko API is used

Data powered by CoinGecko. On-chain data powered by GeckoTerminal.

CoinGecko `coins/markets` provides SOL price, 24h change, and 7d change. CoinGecko `coins/solana/market_chart` provides 30d daily prices for realized volatility. The stress move used for sizing is the largest of SOL 7d move scaled by 1.5, the selected pool 24h move doubled, and SOL 30d realized daily volatility from CoinGecko market_chart scaled by sqrt(7) times 2, floored at 15% and capped at 80%, so CoinGecko data directly changes the decision. GeckoTerminal in public mode, or the CoinGecko onchain mirror in optional Pro mode, provides live Solana pool reserve, volume, price change, transactions, FDV, market cap, DEX, base token, and pool address used by the risk model and pool comparison.

## How Solana is used

The product reads Solana DEX pool data only and links each pool and base token to GeckoTerminal and Solscan for read only verification. It does not connect a wallet, swap, deposit into LP, or send a transaction. The output is a paper decision log for a trader or LP before any separate wallet action.

## Risk model

IL uses the standard 50/50 constant product formula. Fee APR extrapolates current 24h volume at the selected fee rate and active share, with 50% and 75% volume haircut sensitivity. Scenario fees also shrink as the price move grows, and breakeven uses a 50% volume haircut by default. Pool OHLCV is sorted by timestamp and summarized with 7 day average volume and close volatility. Position size is capped so the modeled stress loss stays inside the selected risk budget. Slippage is a simple constant product approximation. The verdict is explicit: Paper candidate, Wait and verify, or Avoid for now, with reasons. Pools on DEXes that commonly use concentrated liquidity (Orca, Meteora, Raydium) are never labelled Paper candidate from public payload data alone, because range, bin, and in-range share cannot be confirmed there.

## Reliability

Pool and SOL sources load independently with a 12 second timeout and labelled last good browser cache per source. If CoinGecko SOL fails, pools still render and stress uses a conservative 30% base, the pool move, and the 15% floor. No substitute pool numbers are invented.

## Limits

Fee APR is not a forecast. Concentrated liquidity ranges, reward emissions, gas, taxes, token risk, and smart contract risk are outside the current model and are flagged as limits. Fee rate and active share are user assumptions because the public pool payload does not reliably expose the exact fee tier for every DEX.

## Deploy

This is a static site with no build step and no embedded API key. Public mode needs no key. Optional Pro mode lets a visitor paste their own CoinGecko Pro key into the page, held in tab memory only and sent as a header to pro-api.coingecko.com, which raises rate limits and reads the CoinGecko onchain mirror. A dated server side validation with hackathon Analyst access is in examples/live-check-20261211.md. Publish the folder as its own public GitHub repository, then enable GitHub Pages from the `main` branch root, or deploy the same folder to any static host. See `docs/submission-checklist.md`.
