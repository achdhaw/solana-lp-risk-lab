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
- [x] README with CoinGecko usage, Solana usage including RPC mint, freeze, token program, Token-2022 extension, and largest holder checks on the base token, asymmetric concentrated range scenario, median fee APR quartile band, limits, deploy status, and screenshots.
- [x] Unit tests in `tests/core.test.js`, `tests/api.test.js`, and `tests/validation.test.js`, 50 tests passing with `node --test tests/*.test.js`, including asymmetric concentrated range IL against hand computed values, OHLCV quartile fee APR band, median fee APR spike gating, export lock, verdict precedence, null data handling, and Token-2022 safety detail with canonical program ids pinned.
- [x] Live check examples with timestamps in `examples/live-check-20261210.md`, `examples/live-check-20261211.md`, and `examples/live-check-20261211-final.md`. The final check is public mode, no key, OHLCV limit 30 with 29 completed days, and records the largest accounts HTTP 429 honestly.
- [x] Three real browser screenshots in `docs/assets/screenshot-*.png`, regenerated from the final local build on 2026-12-11, Public mode, no key, pools loaded 2026-12-11T08:59:06.054Z, enrichment complete, median fee APR note and concentrated range panel at the default minus 25% to plus 25% range visible.
- [x] Final UI demo video under 3 minutes in `docs/assets/demo-video-final.mp4`, 112.6 seconds, showing Public mode, no key. Current YouTube link is the earlier video until final upload is verified.
- [x] Attribution: Data powered by CoinGecko. On-chain data powered by GeckoTerminal in app, README, recap, and exports.
- [x] Form text ready to copy in `docs/superteam-form.md`, with the real repository and live app URLs.
- [x] Limited walk forward historical fee validation in `src/core.js`, wired into the median fee note and decision summary export, with no lookahead test, insufficient history refusal, and labelled illustrative example output in `examples/historical-validation-20261211.md`. CI in `.github/workflows/test.yml` runs unit tests, both smoke checks, and the example. Local batch of 2026-12-11 evening, not yet published at the time of writing, publish is a single owner step with Pages and live verification.
- [x] Public GitHub repository published: https://github.com/achdhaw/solana-lp-risk-lab
- [x] GitHub Pages live: https://achdhaw.github.io/solana-lp-risk-lab/

## Still open before the deadline

- [x] Calibration changes published and verified on GitHub Pages on 2026-12-11, commit 8b6c328, live app data verified loading. The calibration fixed the four column chart grid, excluded the current partial OHLCV daily candle from averages, trend, median, quartiles, and pool close volatility, fixed the even count median, put pool OHLCV volatility into stress sizing as the larger of SOL and pool volatility with the winning component shown in UI and exports, collapsed the optional key panel by default, added a hypothetical asymmetric concentrated range scenario panel, median completed day fee APR spike check with Q1 to Q3 quartile band and conservative breakeven, copy and export lock until enrichment finishes, fuller Solana RPC safety detail with sequential calls and two HTTP 429 backoff retries, fixed null volume fee APR coercing to zero and missing pool fields becoming zero, fixed verdict precedence so thin concentrated pools stay Avoid for now, and fixed a wrong SPL Token program id constant caught by live RPC check.
- [x] Screenshots regenerated on 2026-12-11 from the final local build in Public mode, no key, pools loaded 2026-12-11T08:59:06.054Z, showing the collapsed key panel, live sources, median fee APR note, concentrated range panel at the default minus 25% to plus 25% range, and pool comparison. The final UI demo video is built locally from these screenshots. Upload verification is still pending.
- [x] Narrated demo video on YouTube: https://youtu.be/s3i58_lwcQw .
- [x] Submitted on the listing on 2026-12-11, Edit Submission shown. Optional Tweet Link field was left empty pending X ownership verification.
- [ ] After any pre-deadline edit, verify Edit Submission still shows, record the row in the Serah Terima Muse tab, and sync the dashboard.

## Parent publish and submit steps, exact

1. Done 2026-12-11: this folder is published at https://github.com/achdhaw/solana-lp-risk-lab (commit 8b6c328) and https://achdhaw.github.io/solana-lp-risk-lab/ serves the current build with live data verified loading. Repeat publish plus Pages verification after any further change.
2. Upload docs/assets/demo-video-final.mp4 to YouTube Unlisted, verify playback, then edit the Superteam demo link only if the new link differs. Do not create a duplicate submission.
3. Current narrated demo on YouTube: https://youtu.be/s3i58_lwcQw . If a regenerated video replaces it, publish on YouTube, Loom, or X and update docs/superteam-form.md plus the Superteam demo field.
4. Done: submitted on 2026-12-11, Edit Submission shown. Before the deadline, use Edit Submission only if a form field changed.
5. After any edit, verify Edit Submission still shows and record the row in the Serah Terima Muse tab and sync the dashboard.

## Do not

- Do not put any API key, wallet, seed phrase, or credential in the repo or form.
- Do not claim profit, forecast, or causal proof.
- Do not claim the screenshots or video show Analyst mode. They show Public mode, no key.
