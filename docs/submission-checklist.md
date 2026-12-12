# Submission checklist, Solana LP Risk Lab

Track: Long Tail Trading and Financial Markets
Listing: https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data/
Deadline: 15 December 2026 23:59 UTC, 16 December 2026 06:59 WIB.
Repository: https://github.com/achdhaw/solana-lp-risk-lab
Live app: https://achdhaw.github.io/solana-lp-risk-lab/
Status: published repo and Pages, submitted on Superteam on 2026-12-11, Edit Submission shown. Narrated demo video on YouTube: https://youtu.be/U9oTchz-rWI .

## Ready in this folder

- [x] Static app, no build step, no embedded API key. Public mode needs no key, optional Pro mode uses a visitor supplied key in tab memory only, and the optional key panel is collapsed by default.
- [x] Analyst access server side live validation dated 2026-12-11 in `examples/live-check-20261211.md`, endpoints and limits stated, no key recorded. This is separate from the screenshot and video assets, which show Public mode, no key.
- [x] README with CoinGecko usage, Solana usage including RPC mint, freeze, token program, Token-2022 extension, and largest holder checks on the base token, asymmetric concentrated range scenario, median fee APR quartile band, limits, deploy status, and screenshots.
- [x] Unit tests in `tests/core.test.js`, `tests/api.test.js`, `tests/validation.test.js`, `tests/accessibility.test.js`, and `tests/recorded-validation.test.js`, and `tests/docs-guard.test.js`, 73 tests passing with `node --test tests/*.test.js`, including asymmetric concentrated range IL against hand computed values, OHLCV quartile fee APR band, median fee APR spike gating, export lock, verdict precedence, null data handling, fee guards against invalid breakeven moves and negative fee inputs, OHLCV gap disclosure, and Token-2022 safety detail with canonical program ids pinned.
- [x] Live check examples with timestamps in `examples/live-check-20261210.md`, `examples/live-check-20261211.md`, and `examples/live-check-20261211-final.md`. The final check is public mode, no key, OHLCV limit 30 with 29 completed days, and records the largest accounts HTTP 429 honestly.
- [x] Three real browser screenshots in `docs/assets/screenshot-*.png`, regenerated from the 2026-12-11 build before the accessibility label batch, screenshots predate that batch and are labelled as such on 2026-12-11, Public mode, no key, pools loaded 2026-12-11T08:59:06.054Z, enrichment complete, median fee APR note and concentrated range panel at the default minus 25% to plus 25% range visible.
- [x] Final UI demo video under 3 minutes in `docs/assets/demo-video-final.mp4`, 112.6 seconds, showing Public mode, no key. YouTube link https://youtu.be/U9oTchz-rWI is the final video and the Superteam demo field points to it, verified 2026-12-11.
- [x] Attribution: Data powered by CoinGecko. On-chain data powered by GeckoTerminal in app, README, recap, and exports.
- [x] Form text ready to copy in `docs/superteam-form.md`, with the real repository and live app URLs.
- [x] Limited walk forward historical fee validation in `src/core.js`, wired into the median fee note and decision summary export, with no lookahead test, insufficient history refusal, and labelled illustrative example output in `examples/historical-validation-20261211.md`. CI in `.github/workflows/test.yml` runs unit tests, both smoke checks, and the historical and recorded validation examples. Batch of 2026-12-11 evening published as commit 127c9bb, 16 files, CI and Pages verified, live app loaded.
- [x] Recorded real data validation in `examples/recorded-validation-20261211.md` with raw recorded candles in `examples/recorded-validation-20261211.json`: top 3 trending Solana pools by reserve, CoinGecko onchain OHLCV fetched 2026-12-11T10:43:23Z to 2026-12-11T10:43:32Z, 29 completed days, lookback 7 and 14, median absolute fee error 55% to 68% at lookback 7, conservative hit rate 73% to 82%. Estimator comparison on the same recorded days scores prior day volume (24h fee APR proxy), prior median, prior Q1, and the lower of median and prior day, with the table pinned by tests. Candle gaps disqualify prediction windows and zero realized volume days are counted. Recomputed offline by `examples/recorded-validation.mjs`, numbers pinned by `tests/recorded-validation.test.js`, CI runs both. The illustrative fixture is no longer the headline evidence.
- [x] Accessibility and mobile contract: skip link, live regions, table captions and scope, focusable table scroll regions, Enter lookup, Escape clears search, announced input clamping with aria-invalid, 44px touch targets, 480px layout, reduced motion, forced colours, WCAG AA contrast computed in `tests/accessibility.test.js`. Static checks only, no screen reader pass yet. Narrow concentrated range warnings added to panel and export. Visual delta is small, screenshots predate this batch and should be regenerated or labelled at publish.
- [x] Public GitHub repository published: https://github.com/achdhaw/solana-lp-risk-lab
- [x] GitHub Pages live: https://achdhaw.github.io/solana-lp-risk-lab/

## Still open before the deadline

- [x] Calibration changes published and verified on GitHub Pages on 2026-12-11, commit 8b6c328, live app data verified loading. The calibration fixed the four column chart grid, excluded the current partial OHLCV daily candle from averages, trend, median, quartiles, and pool close volatility, fixed the even count median, put pool OHLCV volatility into stress sizing as the larger of SOL and pool volatility with the winning component shown in UI and exports, collapsed the optional key panel by default, added a hypothetical asymmetric concentrated range scenario panel, median completed day fee APR spike check with Q1 to Q3 quartile band and conservative breakeven, copy and export lock until enrichment finishes, fuller Solana RPC safety detail with sequential calls and two HTTP 429 backoff retries, fixed null volume fee APR coercing to zero and missing pool fields becoming zero, fixed verdict precedence so thin concentrated pools stay Avoid for now, and fixed a wrong SPL Token program id constant caught by live RPC check.
- [x] Screenshots regenerated on 2026-12-11 from the 2026-12-11 build before the accessibility label batch, screenshots predate that batch and are labelled as such in Public mode, no key, pools loaded 2026-12-11T08:59:06.054Z, showing the collapsed key panel, live sources, median fee APR note, concentrated range panel at the default minus 25% to plus 25% range, and pool comparison. The demo video over 2026-12-11 screenshots is built locally from these screenshots, uploaded to YouTube, and the Superteam demo field was updated and verified 2026-12-11.
- [x] Narrated demo video on YouTube: https://youtu.be/U9oTchz-rWI .
- [x] Submitted on the listing on 2026-12-11, Edit Submission shown. Optional Tweet Link field was left empty pending X ownership verification.
- [ ] After any pre-deadline edit, verify Edit Submission still shows, record the row in the Serah Terima Muse tab, and sync the dashboard.

## Parent publish and submit steps, exact

1. Done 2026-12-11: this folder is published at https://github.com/achdhaw/solana-lp-risk-lab (commit 8b6c328) and https://achdhaw.github.io/solana-lp-risk-lab/ serves the published build with live data verified loading. Repeat publish plus Pages verification after any further change.
2. Done 2026-12-11: docs/assets/demo-video-final.mp4 is on YouTube at https://youtu.be/U9oTchz-rWI and the Superteam demo link points to it. Do not create a duplicate submission.
3. Current narrated demo on YouTube: https://youtu.be/U9oTchz-rWI , screenshot based video from the 2026-12-11 build before the accessibility label batch, not a live interaction recording. If a regenerated video replaces it, publish on YouTube, Loom, or X and update docs/superteam-form.md plus the Superteam demo field.
4. Done: submitted on 2026-12-11, Edit Submission shown. Before the deadline, use Edit Submission only if a form field changed.
5. After any edit, verify Edit Submission still shows and record the row in the Serah Terima Muse tab and sync the dashboard.

## Do not

- Do not put any API key, wallet, seed phrase, or credential in the repo or form.
- Do not claim profit, forecast, or causal proof.
- Do not claim the screenshots or video show Analyst mode. They show Public mode, no key.
