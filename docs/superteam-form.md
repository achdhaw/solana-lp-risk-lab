# Superteam form text, Solana LP Risk Lab

Project name:
Solana LP Risk Lab

Short description:
Sizes a paper Solana LP position from live GeckoTerminal pool data and CoinGecko SOL volatility, with pool OHLCV volatility in stress sizing, IL scenarios, fee haircut sensitivity, pool comparison, explicit verdict, and exportable decision log. Paper only, no wallet.

GitHub repository:
https://github.com/achdhaw/solana-lp-risk-lab

Live app or demo:
https://achdhaw.github.io/solana-lp-risk-lab/

Demo video:
https://youtu.be/s3i58_lwcQw
The local source file is docs/assets/demo-video.mp4, showing Public mode, no key. The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission.

How CoinGecko API is used:
CoinGecko coins/markets provides SOL price and 24h and 7d change. CoinGecko coins/solana/market_chart provides 30d daily prices for realized volatility. Both feed the stress move for paper position sizing, combined with the selected pool 24h move and the pool own OHLCV close volatility from completed daily candles. The volatility input is the larger of SOL 30d realized volatility and pool OHLCV close volatility, and the UI and exports name the winning stress component and volatility source. GeckoTerminal in public mode, or CoinGecko onchain endpoints in optional Pro mode with a visitor supplied key in tab memory only, provides live Solana pool data and pool OHLCV history. Validated server side with hackathon Analyst access on 2026-12-11, SOL realized volatility 4.86% shrinking the paper position under a minus 25.7% stress move. The screenshots and demo video show Public mode, no key, not Analyst mode. Data powered by CoinGecko. On-chain data powered by GeckoTerminal.

How Solana is used:
Live Solana DEX pools are read only, with GeckoTerminal and Solscan pool and token links, pool address or token mint lookup, pool quality comparison, and paper sizing. Solana RPC safety checks already run on the base token: mint authority, freeze authority, and largest token account share of supply, and safety flags or unavailable RPC data downgrade the verdict. No wallet, swap, LP deposit, or transaction.

Team X handle:
@DhannyWaluyo

Notes for reviewers:
Static site, no build step, no embedded API key. Public mode needs no key. Optional Pro mode uses a visitor supplied CoinGecko Pro key held in tab memory only, sent as a header, never stored or exported. Run node --test tests/*.test.js for the 25 unit tests. The optional Pro key panel is collapsed by default. The 3 screenshots were regenerated on 2026-12-11 from the current build in Public mode with no key, showing the four column chart rows, collapsed key panel, and stress winning component. The narrated demo video is on YouTube and the Superteam demo field points to it. Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw . The entry was submitted on Superteam on 2026-12-11 and shows Edit Submission. Dated live checks are in examples/live-check-20261210.md and examples/live-check-20261211.md, the second validated server side with hackathon Analyst access. Research and paper only, not financial advice.


