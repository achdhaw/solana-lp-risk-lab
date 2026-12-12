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
https://youtu.be/U9oTchz-rWI
The final local source file is docs/assets/demo-video-final.mp4, 112.6 seconds. The Superteam demo link points to this final video, verified 2026-12-11. It is built from 2026-12-11 screenshots before the accessibility label batch with narration, not a live interaction recording. The earlier local file is docs/assets/demo-video.mp4, showing Public mode, no key. The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission.

How CoinGecko API is used:
CoinGecko coins/markets provides SOL price and 24h and 7d change. CoinGecko coins/solana/market_chart provides 30d daily prices for realized volatility. Both feed the stress move for paper position sizing, combined with the selected pool 24h move and the pool own OHLCV close volatility from completed daily candles. The volatility input is the larger of SOL 30d realized volatility and pool OHLCV close volatility, and the UI and exports name the winning stress component and volatility source. GeckoTerminal in public mode, or CoinGecko onchain endpoints in optional Pro mode with a visitor supplied key in tab memory only, provides live Solana pool data with base and quote token records and 30 days of pool OHLCV history, completed candles only, for the median and quartile fee APR band. Validated server side with hackathon Analyst access on 2026-12-11, SOL realized volatility 4.86% shrinking the paper position under a minus 25.7% stress move. The screenshots and demo video show Public mode, no key, not Analyst mode. Data powered by CoinGecko. On-chain data powered by GeckoTerminal.

How Solana is used:
Live Solana DEX pools are read only, with GeckoTerminal and Solscan pool and token links, pool address or token mint lookup, pool quality comparison, and paper sizing. Solana RPC safety checks already run on the base token: mint authority, freeze authority, token program, Token-2022 extensions, and largest 1, 5, and 10 token account share of supply, and safety flags or unavailable RPC data downgrade a Paper candidate without softening Avoid for now. No wallet, swap, LP deposit, or transaction.

Team X handle:
@DhannyWaluyo

Notes for reviewers:
Static site, no build step, no embedded API key. Public mode needs no key. Optional Pro mode uses a visitor supplied CoinGecko Pro key held in tab memory only, sent as a header, never stored or exported. Run node --test tests/*.test.js for the 73 unit tests, plus node tests/dom-smoke.mjs for the DOM contract check. Historical validation walk forwards completed OHLCV days, predicting each day fee from prior days only and reporting error, bias, and conservative hit rate, with an estimator comparison scoring prior day volume (the 24h fee APR proxy), prior 7 day median, prior 7 day Q1, and the lower of median and prior day on the same predicted days, candle gaps disqualifying prediction windows, reserve held current and range excluded, so it is a fee assumption check, not a profit backtest. Recorded real data evidence is in examples/recorded-validation-20261211.md: top 3 trending Solana pools by reserve, CoinGecko onchain OHLCV fetched 2026-12-11, 29 completed days and 22 predicted days per pool, median absolute fee error 55% to 68% for the median estimator, conservative half estimate at or below model implied realized fees on 73% to 82% of days, lookback 14 sensitivity and the estimator comparison table included, raw candles stored and numbers pinned by tests. On the same recorded days the prior day estimator beat the median estimator on median absolute error for two of three pools and Q1 was at or below realized most often while predicting only 40% to 70% of realized totals, which is reported without retuning verdict thresholds on three pools. Accessibility and mobile contract checks cover skip link, live regions, table captions and scope, keyboard lookup, announced input clamping, 44px touch targets, small viewport layout, reduced motion, forced colours, and WCAG AA contrast computed from the shipped colours. Static checks only, no screen reader pass yet. Unit tests also cover asymmetric concentrated range IL against hand computed values, OHLCV quartile fee APR band, median fee APR spike gating, export lock, verdict precedence, and Token-2022 safety detail with canonical program ids pinned. The optional Pro key panel is collapsed by default. The 3 screenshots were regenerated on 2026-12-11 from the 2026-12-11 build before the accessibility label batch, screenshots predate that batch in Public mode with no key, pools loaded 2026-12-11T08:59:06.054Z, enrichment complete, median fee APR note and concentrated range panel at the default minus 25% to plus 25% range visible. The narrated demo video over those screenshots is in docs/assets/demo-video-final.mp4, uploaded on YouTube Unlisted at https://youtu.be/U9oTchz-rWI , and the Superteam demo field points to it, verified 2026-12-11. The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission. Dated live checks are in examples/live-check-20261210.md, examples/live-check-20261211.md validated server side with hackathon Analyst access, and examples/live-check-20261211-final.md in public mode with no key. Research and paper only, not financial advice.


