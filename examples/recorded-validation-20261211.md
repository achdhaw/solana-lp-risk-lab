# Recorded real data validation, Solana LP Risk Lab, fetched 2026-12-11

This replaces the fixture as the headline historical evidence. The fixture in `examples/historical-validation.mjs` stays only as an offline arithmetic demo and must not be quoted as pool data.

## Provenance

- Fetched 2026-12-11T10:43:23Z to 2026-12-11T10:43:32Z, server side, through the registered CoinGecko helper. No key is recorded in this repo.
- Endpoints: `GET /onchain/networks/solana/trending_pools?include=base_token,dex`, then `GET /onchain/networks/solana/pools/{pool}/ohlcv/day?aggregate=1&limit=30` once per selected pool, sequentially.
- Selection rule, fixed before looking at OHLCV outcomes: top 3 pools by `reserve_in_usd` among the 20 trending Solana pools in that response. No pool was dropped after seeing results.
- Raw recorded candles, reserve and volume at fetch, assumptions, and limits are stored in `examples/recorded-validation-20261211.json`. Recompute offline with `node examples/recorded-validation.mjs`. CI runs the same command and `tests/recorded-validation.test.js` pins the numbers below, so they cannot drift silently from the code.
- Assumptions: paper position USD 1,000, active share 70%, fee rate from the DEX common tier preset in `src/core.js` (Orca 0.30%, PumpSwap 0.25%), reserve held at the fetch time value for every historical day. Each completed day after the lookback is predicted from the median volume of the prior lookback days only, then compared with the fee implied by that day actual volume. The current partial daily candle is excluded, so 30 returned candles give 29 completed days.

## Results, lookback 7 days, 22 predicted days

| Pool | DEX | Reserve at fetch USD | Median abs fee error | Mean bias | Conservative half estimate at or below realized | Predicted fees USD | Model implied fees USD | Price ratio | IL |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| WETH / SOL | Orca | 3,461,762.87 | 58.17% | +27.26% | 81.82% of days | 141.97 | 167.49 | 0.813832 | -0.53% |
| CASH / USDC | Orca | 2,674,180.02 | 68.31% | +41.37% | 72.73% of days | 15.41 | 28.48 | 0.999648 | 0.00% |
| CATE / SOL | PumpSwap | 1,194,418.57 | 55.16% | +37.17% | 81.82% of days | 20.64 | 20.21 | 1.069995 | -0.06% |

## Sensitivity, lookback 14 days, 15 predicted days

| Pool | Median abs fee error | Mean bias | Conservative hit rate | Predicted fees USD | Model implied fees USD |
|---|---:|---:|---:|---:|---:|
| WETH / SOL | 52.23% | +5.64% | 93.33% of days | 74.93 | 124.33 |
| CASH / USDC | 71.03% | +17.54% | 80.00% of days | 9.77 | 24.73 |
| CATE / SOL | 31.48% | +44.04% | 73.33% of days | 14.12 | 12.73 |

A longer lookback helped two pools and hurt one. With 15 predicted days that difference is not evidence that 14 days is better in general.

## Reading these numbers honestly

- The median volume fee estimate is noisy. Median absolute daily error was 55% to 68% at lookback 7 on these three pools. That is the main finding, and it is why the app shows a quartile band, a conservative fee APR, and haircut sensitivity instead of one fee number.
- The conservative half estimate stayed at or below the model implied realized fee on 73% to 82% of days at lookback 7. Conservative here means half the median estimate. It was still above realized on roughly one day in five.
- Mean bias is the mean of daily percentage errors, so low volume days weigh heavily. That is why WETH / SOL and CASH / USDC show positive mean bias while their predicted fee totals are below the model implied totals. Both views are reported so neither can be cherry picked.
- Model implied fee totals are not paid fees and not profit. For WETH / SOL, USD 167.49 on a USD 1,000 paper position over 22 days annualizes above 250%, which says the fee tier, active share, and constant reserve assumptions are doing heavy lifting. The verdict gates, spike flag, and conservative breakeven exist because numbers like this are not trusted at face value.
- Net versus hold from the same run was USD 162.70, USD 28.48, and USD 19.62. It is reported in the JSON recomputation output for completeness. It is not a backtest profit claim, because entry slippage, exit, gas, taxes, rewards, range exit, and reserve movement are all excluded.

## Limits

- Sample: 3 trending pools, one 30 day window ending 2026-12-11. Trending selection biases toward active pools. This does not generalize to all Solana pools or other windows.
- Reserve history is not in the payload, so reserve and pool share are held at fetch time values.
- Fee tier and active share are assumptions. Error, bias, and hit rate are unchanged if fee rate, active share, or position scale, because predicted and realized fees scale together. Only USD totals scale. A test pins that invariance.
- Concentrated range, bin, and in-range share are not read. A real Orca position could earn less or stop earning after range exit.
- Close to close only. Intraday path and volume timing inside each day are invisible.
- Paper only, research only, not financial advice. No wallet, swap, LP deposit, or transaction was performed.
