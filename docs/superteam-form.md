# Superteam form text, Solana LP Risk Lab

Project name:
Solana LP Risk Lab

Short description:
Sizes a paper Solana LP position from live GeckoTerminal pool data and CoinGecko SOL volatility, with pool OHLCV volatility in stress sizing, median completed day fee APR with Q1 to Q3 quartile band and spike check, conservative breakeven, hypothetical asymmetric concentrated range IL scenario, fee haircut sensitivity, pool comparison, explicit verdict, and exportable decision log locked until enrichment finishes. Paper only, no wallet.

GitHub repository:
https://github.com/achdhaw/solana-lp-risk-lab

Live app or demo:
https://achdhaw.github.io/solana-lp-risk-lab/

Demo video:
https://youtu.be/s3i58_lwcQw
The final local source file is docs/assets/demo-video-final.mp4, 112.6 seconds. The current Superteam demo link still points to the earlier YouTube video until final upload is verified. The earlier local file is docs/assets/demo-video.mp4, showing Public mode, no key. The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission.

How CoinGecko API is used:
CoinGecko coins/markets provides SOL price and 24h and 7d change. CoinGecko coins/solana/market_chart provides 30d daily prices for realized volatility. Both feed the stress move for paper position sizing, combined with the selected pool 24h move and the pool own OHLCV close volatility from completed daily candles. The volatility input is the larger of SOL 30d realized volatility and pool OHLCV close volatility, and the UI and exports name the winning stress component and volatility source. GeckoTerminal in public mode, or CoinGecko onchain endpoints in optional Pro mode with a visitor supplied key in tab memory only, provides live Solana pool data with base and quote token records and 30 days of pool OHLCV history, completed candles only, for the median and quartile fee APR band. Validated server side with hackathon Analyst access on 2026-12-11, SOL realized volatility 4.86% shrinking the paper position under a minus 25.7% stress move. The screenshots and demo video show Public mode, no key, not Analyst mode. Data powered by CoinGecko. On-chain data powered by GeckoTerminal.

How Solana is used:
Live Solana DEX pools are read only, with GeckoTerminal and Solscan pool and token links, pool address or token mint lookup, pool quality comparison, and paper sizing. Solana RPC safety checks already run on the base token: mint authority, freeze authority, token program, Token-2022 extensions, and largest 1, 5, and 10 token account share of supply, and safety flags or unavailable RPC data downgrade a Paper candidate without softening Avoid for now. No wallet, swap, LP deposit, or transaction.

Team X handle:
@DhannyWaluyo

Notes for reviewers:
Static site, no build step, no embedded API key. Public mode needs no key. Optional Pro mode uses a visitor supplied CoinGecko Pro key held in tab memory only, sent as a header, never stored or exported. Run node --test tests/*.test.js for the 50 unit tests, plus node tests/dom-smoke.mjs for the DOM contract check. Historical validation walk forwards completed OHLCV days, predicting each day fee from the prior 7 day median volume only and reporting error, bias, and conservative hit rate, with reserve held current and range excluded, so it is a fee assumption check, not a profit backtest. including asymmetric concentrated range IL against hand computed values, OHLCV quartile fee APR band, median fee APR spike gating, export lock, verdict precedence, and Token-2022 safety detail with canonical program ids pinned. The optional Pro key panel is collapsed by default. The 3 screenshots were regenerated on 2026-12-11 from the final build in Public mode with no key, pools loaded 2026-12-11T08:59:06.054Z, enrichment complete, median fee APR note and concentrated range panel at the default minus 25% to plus 25% range visible. A final UI narrated video is built locally at docs/assets/demo-video-final.mp4. The earlier narrated video is on YouTube and the Superteam demo field points to it until final upload is verified. Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw . The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission. Dated live checks are in examples/live-check-20261210.md, examples/live-check-20261211.md validated server side with hackathon Analyst access, and examples/live-check-20261211-final.md in public mode with no key. Research and paper only, not financial advice.


