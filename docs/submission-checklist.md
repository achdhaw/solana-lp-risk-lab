# Submission checklist, Solana LP Risk Lab

Track: Long Tail Trading and Financial Markets
Listing: https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data/
Deadline: 15 December 2026 23:59 UTC, 16 December 2026 06:59 WIB.
Repository: https://github.com/achdhaw/solana-lp-risk-lab
Live app: https://achdhaw.github.io/solana-lp-risk-lab/
Status: published repo and Pages, submitted on Superteam on 2026-12-11, Edit Submission shown. Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw .

## Ready in this folder

- [x] Static app, no build step, no embedded API key. Public mode needs no key, optional Pro mode uses a visitor supplied key in tab memory only, and the optional key panel is collapsed by default.
- [x] Analyst access server side live validation dated 2026-12-11 in `examples/live-check-20261211.md`, endpoints and limits stated, no key recorded. This is separate from the screenshot and video assets, which show Public mode, no key.
- [x] README with CoinGecko usage, Solana usage including RPC mint, freeze, and largest holder checks on the base token, limits, deploy status, and screenshots.
- [x] Unit tests in `tests/core.test.js` and `tests/api.test.js`, 25 tests passing with `node --test tests/*.test.js`.
- [x] Live check examples with timestamps in `examples/live-check-20261210.md` and `examples/live-check-20261211.md`.
- [x] Three real browser screenshots in `docs/assets/screenshot-*.png`, showing Public mode, no key.
- [x] Demo video under 3 minutes in `docs/assets/demo-video.mp4`, showing Public mode, no key.
- [x] Attribution: Data powered by CoinGecko. On-chain data powered by GeckoTerminal in app, README, recap, and exports.
- [x] Form text ready to copy in `docs/superteam-form.md`, with the real repository and live app URLs.
- [x] Public GitHub repository published: https://github.com/achdhaw/solana-lp-risk-lab
- [x] GitHub Pages live: https://achdhaw.github.io/solana-lp-risk-lab/

## Still open before the deadline

- [ ] Push the latest local calibration changes to the published repository and verify them on GitHub Pages. The calibration fixed the four column chart grid, excluded the current partial OHLCV daily candle from averages, trend, median, and pool close volatility, fixed the even count median, put pool OHLCV volatility into stress sizing as the larger of SOL and pool volatility with the winning component shown in UI and exports, and collapsed the optional key panel by default.
- [x] Screenshots regenerated on 2026-12-11: the 3 screenshots in docs/assets were captured from the current local build in Public mode, no key, data fetched 2026-12-11T07:50:23.419Z, showing the four column chart rows, collapsed key panel, and stress winning component display. The demo video still predates the UI calibration and is an upgrade candidate if feasible.
- [x] Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw .
- [x] Submitted on the listing on 2026-12-11, Edit Submission shown. Optional Tweet Link field was left empty pending X ownership verification.
- [ ] After any pre-deadline edit, verify Edit Submission still shows, record the row in the Serah Terima Muse tab, and sync the dashboard.

## Parent publish and submit steps, exact

1. Push this folder to https://github.com/achdhaw/solana-lp-risk-lab, then open https://achdhaw.github.io/solana-lp-risk-lab/ and confirm the current build and live data load.
2. Done for screenshots on 2026-12-11 from the current local build in Public mode, no key. Update the demo video if feasible.
3. Current narrated demo on YouTube: https://youtu.be/s3i58_lwcQw . If a regenerated video replaces it, publish on YouTube, Loom, or X and update docs/superteam-form.md plus the Superteam demo field.
4. Done: submitted on 2026-12-11, Edit Submission shown. Before the deadline, use Edit Submission only if a form field changed.
5. After any edit, verify Edit Submission still shows and record the row in the Serah Terima Muse tab and sync the dashboard.

## Do not

- Do not put any API key, wallet, seed phrase, or credential in the repo or form.
- Do not claim profit, forecast, or causal proof.
- Do not claim the screenshots or video show Analyst mode. They show Public mode, no key.
