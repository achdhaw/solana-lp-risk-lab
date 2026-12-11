# Solana LP Risk Lab

Long Tail Trading and Financial Markets entry. Solana LP Risk Lab loads live Solana pools, supports pool address or token mint lookup, compares pool quality with transparent breakdown and penalties, adds pool OHLCV history, CoinGecko SOL 30d realized volatility, and Solana RPC mint, freeze, and largest holder checks, sizes a paper LP position from a hard risk budget, estimates fee APR with volume haircut sensitivity, shows impermanent loss scenarios with net versus hold and net versus capital side by side, and saves a decision log locally with copy, JSON, and CSV export.

> Repository: https://github.com/achdhaw/solana-lp-risk-lab
> Live app: https://achdhaw.github.io/solana-lp-risk-lab/
>
> The screenshots and the narrated demo video in `docs/assets/` show Public mode, no key. They are not Analyst mode captures. The separate server side Analyst validation is recorded in `examples/live-check-20261211.md`. The 3 screenshots were regenerated on 2026-12-11 from the current local build in Public mode with no key, data fetched 2026-12-11T07:50:23.419Z, and show the four column chart rows, collapsed optional key panel, and stress winning component display. The narrated demo video was published on YouTube and the Superteam demo field was updated to that link on 2026-12-11. Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw . The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission.

![Solana LP Risk Lab overview](docs/assets/screenshot-1-overview.png)
![Decision log and scenarios](docs/assets/screenshot-2-decision.png)
![Pool comparison and evidence](docs/assets/screenshot-3-compare.png)

Built for the Long Tail hackathon in December 2026 as a new project for this track. It is not an existing project with a later feature added.

## Demo

Live app: https://achdhaw.github.io/solana-lp-risk-lab/ from the public repository https://github.com/achdhaw/solana-lp-risk-lab.

Video file: `docs/assets/demo-video.mp4` in this repository, under 3 minutes, showing Public mode, no key. Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw . The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission.

Run locally:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Test

```bash
node --test tests/*.test.js
```

25 tests cover IL, fee sensitivity, verdict downgrades, OHLCV summary with the current partial daily candle excluded and even count median handling, stress volatility using the larger of SOL and pool OHLCV volatility, CSV metadata, and the public versus Pro request builder, including that a visitor key never enters a URL.

## How CoinGecko API is used

Data powered by CoinGecko. On-chain data powered by GeckoTerminal.

CoinGecko `coins/markets` provides SOL price, 24h change, and 7d change. CoinGecko `coins/solana/market_chart` provides 30d daily prices for realized volatility. The stress move used for sizing is the largest of SOL 7d move scaled by 1.5, the selected pool 24h move doubled, and daily volatility scaled by sqrt(7) times 2, floored at 15% and capped at 80%. Daily volatility is the larger of SOL 30d realized volatility from CoinGecko market_chart and the selected pool own OHLCV close volatility from completed daily candles, and the UI and exports name the winning stress component and winning volatility source, so CoinGecko data directly changes the decision. GeckoTerminal in public mode, or the CoinGecko onchain mirror in optional Pro mode, provides live Solana pool reserve, volume, price change, transactions, FDV, market cap, DEX, base token, pool address, and pool OHLCV used by the risk model and pool comparison. The optional Pro key panel is collapsed by default.

## How Solana is used

The product reads Solana DEX pool data and links each pool and base token to GeckoTerminal and Solscan for read only verification. Solana RPC safety checks already run on the base token: mint authority, freeze authority, and largest token account share of supply, and safety flags or unavailable RPC data downgrade the verdict to Wait and verify. It does not connect a wallet, swap, deposit into LP, or send a transaction. The output is a paper decision log for a trader or LP before any separate wallet action.

## Risk model

IL uses the standard 50/50 constant product formula. Fee APR extrapolates current 24h volume at the selected fee rate and active share, with 50% and 75% volume haircut sensitivity. Scenario fees also shrink as the price move grows, and breakeven uses a 50% volume haircut by default. Pool OHLCV is sorted by timestamp, the current partial daily candle is excluded from averages, trend, median, close change, and close volatility, the median of an even count averages the two middle values, and completed candles are summarized with 7 day average volume and close volatility. Pool close volatility then competes with SOL volatility in the stress move, using the larger of the two. Position size is capped so the modeled stress loss stays inside the selected risk budget. Slippage is a simple constant product approximation. The verdict is explicit: Paper candidate, Wait and verify, or Avoid for now, with reasons. Pools on DEXes that commonly use concentrated liquidity (Orca, Meteora, Raydium) are never labelled Paper candidate from public payload data alone, because range, bin, and in-range share cannot be confirmed there.

## Reliability

Pool and SOL sources load independently with a 12 second timeout and labelled last good browser cache per source. If CoinGecko SOL fails, pools still render and stress uses a conservative 30% base, the pool move, and the 15% floor. No substitute pool numbers are invented.

## Limits

Fee APR is not a forecast. Concentrated liquidity ranges, reward emissions, gas, taxes, token risk, and smart contract risk are outside the current model and are flagged as limits. Fee rate and active share are user assumptions because the public pool payload does not reliably expose the exact fee tier for every DEX.

## Deploy

This is a static site with no build step and no embedded API key. Public mode needs no key. Optional Pro mode lets a visitor paste their own CoinGecko Pro key into the page, held in tab memory only and sent as a header to pro-api.coingecko.com, which raises rate limits and reads the CoinGecko onchain mirror. A dated server side validation with hackathon Analyst access is in examples/live-check-20261211.md. Published as the public GitHub repository https://github.com/achdhaw/solana-lp-risk-lab with GitHub Pages live at https://achdhaw.github.io/solana-lp-risk-lab/. Local calibration changes after that publish still need to be pushed to the repository and verified on Pages before the deadline, then the Superteam form text updated if any field changed. See `docs/submission-checklist.md`.
