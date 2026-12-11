# Solana LP Risk Lab

Long Tail Trading and Financial Markets entry. Solana LP Risk Lab loads live Solana pools, supports pool address or token mint lookup, compares pool quality with transparent breakdown and penalties, adds pool OHLCV history, CoinGecko SOL 30d realized volatility, and Solana RPC mint, freeze, token program, Token-2022 extension, and largest holder concentration checks, sizes a paper LP position from a hard risk budget, estimates fee APR from 24h volume next to a median completed day OHLCV fee APR with a Q1 to Q3 quartile band, conservative fee APR, conservative breakeven, and a spike flag, models a hypothetical asymmetric concentrated range scenario with amplified IL and needed fee APR, locks copy and export until enrichment finishes, shows impermanent loss scenarios with net versus hold and net versus capital side by side, and saves a decision log locally with copy, JSON, and CSV export.

> Repository: https://github.com/achdhaw/solana-lp-risk-lab
> Live app: https://achdhaw.github.io/solana-lp-risk-lab/
>
> The screenshots and the narrated demo video in `docs/assets/` show Public mode, no key. They are not Analyst mode captures. The separate server side Analyst validation is recorded in `examples/live-check-20261211.md`. The 3 screenshots were regenerated on 2026-12-11 from the final local build in Public mode with no key, pools loaded 2026-12-11T08:59:06.054Z, sources live and live, enrichment complete with copy and export unlocked, showing the median fee APR note and the concentrated range panel at the default minus 25% to plus 25% range. A final UI narrated video is built locally at docs/assets/demo-video-final.mp4, 112.6 seconds, from the regenerated screenshots. The current YouTube and Superteam demo link still points to the earlier video until the final video upload is verified. The narrated demo video was published on YouTube and the Superteam demo field was updated to that link on 2026-12-11. Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw . The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission.

![Solana LP Risk Lab overview](docs/assets/screenshot-1-overview.png)
![Decision log and scenarios](docs/assets/screenshot-2-decision.png)
![Pool comparison and evidence](docs/assets/screenshot-3-compare.png)

Built for the Long Tail hackathon in December 2026 as a new project for this track. It is not an existing project with a later feature added.

## Demo

Live app: https://achdhaw.github.io/solana-lp-risk-lab/ from the public repository https://github.com/achdhaw/solana-lp-risk-lab.

Final video file: `docs/assets/demo-video-final.mp4` in this repository, under 3 minutes, showing Public mode, no key. Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw . The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission.

Run locally:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Test

```bash
node --test tests/*.test.js
```

50 unit tests cover IL, symmetric and asymmetric concentrated range IL in and out of range against hand computed values, capital efficiency, OHLCV volume quartiles and the median fee APR band, median fee APR spike gating, export lock until enrichment finishes, enrichment downgrade never softening Avoid for now, verdict precedence so hard Avoid conditions win over concentrated DEX Wait, missing pool data staying null instead of becoming zero, OHLCV dedupe and invalid row handling, token safety detail for SPL Token and Token-2022 extensions and concentration with canonical program ids pinned as literals, uiAmount fallback parsing, fee sensitivity, verdict downgrades, OHLCV summary with the current partial daily candle excluded and even count median handling, stress volatility using the larger of SOL and pool OHLCV volatility, limited walk forward historical fee validation with a no lookahead test, CSV metadata, and the public versus Pro request builder, including that a visitor key never enters a URL.
CI (`.github/workflows/test.yml`) runs the unit tests plus `node tests/smoke.mjs` (page shell references existing local assets, CoinGecko attribution, no embedded API key), `node tests/dom-smoke.mjs` (every element id app.js asks for exists in index.html, every core and api import resolves, visitor key never persisted), and `node examples/historical-validation.mjs`. The smoke checks use no network, render no page, and make no live data claim.

## How CoinGecko API is used

Data powered by CoinGecko. On-chain data powered by GeckoTerminal.

CoinGecko `coins/markets` provides SOL price, 24h change, and 7d change. CoinGecko `coins/solana/market_chart` provides 30d daily prices for realized volatility. The stress move used for sizing is the largest of SOL 7d move scaled by 1.5, the selected pool 24h move doubled, and daily volatility scaled by sqrt(7) times 2, floored at 15% and capped at 80%. Daily volatility is the larger of SOL 30d realized volatility from CoinGecko market_chart and the selected pool own OHLCV close volatility from completed daily candles, and the UI and exports name the winning stress component and winning volatility source, so CoinGecko data directly changes the decision. GeckoTerminal in public mode, or the CoinGecko onchain mirror in optional Pro mode, provides live Solana pool reserve, volume, price change, transactions, FDV, market cap, DEX, base token, pool address, and pool OHLCV used by the risk model and pool comparison. The optional Pro key panel is collapsed by default.

## How Solana is used

The product reads Solana DEX pool data and links each pool and base token to GeckoTerminal and Solscan for read only verification. Solana RPC safety checks already run on the base token: mint authority, freeze authority, token program (SPL Token or Token-2022), Token-2022 extensions such as permanent delegate, transfer hook, frozen default account state, mint close authority, transfer fee, non-transferable, pausable config, scaled UI amount, and confidential transfer, plus largest 1, 5, and 10 token account share of supply. Safety flags or unavailable RPC data downgrade a Paper candidate to Wait and verify and never soften Avoid for now. The three RPC calls run sequentially with up to two backoff retries on HTTP 429, because the public RPC rate limits the largest accounts call. In the final live check that call still returned HTTP 429 after retries, so holder concentration was labelled unverified instead of being filled with a substitute number. It does not connect a wallet, swap, deposit into LP, or send a transaction. The output is a paper decision log for a trader or LP before any separate wallet action.

## Risk model

IL uses the standard 50/50 constant product formula. Fee APR extrapolates current 24h volume at the selected fee rate and active share, with 50% and 75% volume haircut sensitivity. Scenario fees also shrink as the price move grows, and breakeven uses a 50% volume haircut by default. Pool OHLCV is sorted by timestamp, the current partial daily candle is excluded from averages, trend, median, close change, and close volatility, the median of an even count averages the two middle values, and completed candles are summarized with 7 day average volume and close volatility. Pool close volatility then competes with SOL volatility in the stress move, using the larger of the two. Position size is capped so the modeled stress loss stays inside the selected risk budget. Slippage is a simple constant product approximation. The verdict is explicit: Paper candidate, Wait and verify, or Avoid for now, with reasons. Pools on DEXes that commonly use concentrated liquidity (Orca, Meteora, Raydium) are never labelled Paper candidate from public payload data alone, because range, bin, and in-range share cannot be confirmed there. A separate concentrated range scenario lets the user pick a hypothetical asymmetric range, minus down percent to plus up percent, and shows capital efficiency versus full range, amplified CL IL in and out of range, loss versus hold, and the fee APR needed over the horizon to offset that loss if the position stays in range. Out of range needed fee APR is a lower bound only, because fees stop after range exit. The scenario does not read the pool range or bin and does not upgrade the verdict. Fee APR is also checked against median daily volume from the last 30 daily OHLCV candles, completed days only, at the same fee rate, active share, and current reserve, with a Q1 to Q3 band from daily volume quartiles so one median number does not hide volume spread. Conservative fee APR is the lower of the median and 24h figures, and conservative breakeven uses that fee APR with a 50% volume haircut. If 24h volume is more than 2x the median over at least 7 completed days, the fee assumption is flagged as a spike and a Paper candidate is downgraded. Hard Avoid conditions, thin reserve or three or more risk flags, win over every Wait condition, including concentrated DEX pools. Copy and export stay locked until OHLCV, volatility, and RPC safety enrichment finishes, because enrichment can change stress, sizing, and verdict.

## Reliability

Pool and SOL sources load independently with a 12 second timeout and labelled last good browser cache per source. If CoinGecko SOL fails, pools still render and stress uses a conservative 30% base, the pool move, and the 15% floor. No substitute pool numbers are invented.

## Limits

Fee APR is not a forecast. The quartile band varies volume only, because reserve history is not in the public payload. The actual pool concentrated range, bin, and in-range share, reward emissions, gas, taxes, and smart contract risk are outside the current model and are flagged as limits. The concentrated panel is a hypothetical range scenario, not a reading of the pool position. Largest token accounts may include pool vaults, so concentration flags are a verify signal, not proof of a single holder. Historical validation is a limited walk forward fee check, not a profit backtest: each completed day after a 7 day lookback is predicted from the median volume of the prior 7 days only, then compared with the fee implied by that day actual volume, reporting median absolute error, mean bias, and how often the conservative half estimate stayed at or below realized. Reserve is held at the current value because reserve history is not in the public payload, fee tier and active share stay assumptions, and range, bin, in-range share, rewards, gas, and taxes are excluded, so realized fees in that check are model implied, not paid fees. Fewer than 14 completed days reports insufficient history instead of a number. Example output from a labelled illustrative fixture is in examples/historical-validation-20261211.md, generated by examples/historical-validation.mjs. Fee rate and active share are user assumptions because the public pool payload does not reliably expose the exact fee tier for every DEX.

## Deploy

This is a static site with no build step and no embedded API key. Public mode needs no key. Optional Pro mode lets a visitor paste their own CoinGecko Pro key into the page, held in tab memory only and sent as a header to pro-api.coingecko.com, which raises rate limits and reads the CoinGecko onchain mirror. A dated server side validation with hackathon Analyst access is in examples/live-check-20261211.md, and the final public mode live check of this build is in examples/live-check-20261211-final.md. Published as the public GitHub repository https://github.com/achdhaw/solana-lp-risk-lab with GitHub Pages live at https://achdhaw.github.io/solana-lp-risk-lab/. The calibration build was published on 2026-12-11 (commit 8b6c328, GitHub Pages deployment successful, live app data verified loading). Any further pre-deadline change follows the same batch rule: local tests, publish, Pages and live verification, then Superteam form text updated only if a field changed. See `docs/submission-checklist.md`.
