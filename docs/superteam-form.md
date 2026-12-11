# Superteam form text, Solana LP Risk Lab

Project name:
Solana LP Risk Lab

Short description:
Sizes a paper Solana LP position from live GeckoTerminal pool data and CoinGecko SOL volatility, with IL scenarios, fee haircut sensitivity, pool comparison, explicit verdict, and exportable decision log. Paper only, no wallet.

GitHub repository:
REPLACE_WITH_PUBLIC_GITHUB_REPO_URL

Live app or demo:
REPLACE_WITH_LIVE_APP_URL

Demo video:
REPLACE_WITH_PUBLIC_VIDEO_URL_ON_YOUTUBE_LOOM_OR_X (listing requirement, viewable by anyone with the link; the local file docs/assets/demo-video.mp4 is only the source to upload)

How CoinGecko API is used:
CoinGecko coins/markets provides SOL price and 24h and 7d change. CoinGecko coins/solana/market_chart provides 30d daily prices for realized volatility. Both feed the stress move for paper position sizing, combined with the selected pool 24h move. GeckoTerminal in public mode, or CoinGecko onchain endpoints in optional Pro mode with a visitor supplied key in tab memory only, provides live Solana pool data and pool OHLCV history. Validated live with hackathon Analyst access on 2026-12-11, SOL realized volatility 4.86% shrinking the paper position under a minus 25.7% stress move. Data powered by CoinGecko. On-chain data powered by GeckoTerminal.

How Solana is used:
Live Solana DEX pools are read only, with GeckoTerminal and Solscan pool and token links, pool address or token mint lookup, pool quality comparison, Solana RPC mint, freeze, and largest holder checks, and paper sizing. No wallet, swap, LP deposit, or transaction.

Team X handle:
@DhannyWaluyo

Notes for reviewers:
Static site, no build step, no embedded API key. Public mode needs no key. Optional Pro mode uses a visitor supplied CoinGecko Pro key held in tab memory only, sent as a header, never stored or exported. Run node --test tests/*.test.js for unit tests. Dated live checks are in examples/live-check-20261210.md and examples/live-check-20261211.md, the second validated server side with hackathon Analyst access. Research and paper only, not financial advice.


