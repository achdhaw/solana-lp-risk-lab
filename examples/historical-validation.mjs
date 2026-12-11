// Example output generator for historicalLpValidation.
// The candle series below is an illustrative fixture built in this file so
// the walk forward arithmetic can be inspected offline. It is not pool data,
// not a backtest result for any real pool, and must not be quoted as one.
// Real use: the live app runs the same function over the selected pool
// completed daily OHLCV candles fetched from GeckoTerminal.
import { historicalLpValidation, historicalValidationLine } from "../src/core.js";

const DAY = 86400;
const base = Date.UTC(2026, 10, 1) / 1000;
const candles = Array.from({ length: 30 }, (_, i) => {
  const close = 100 * Math.exp(-0.004 * i + Math.sin(i / 3) * 0.03);
  const volume = 8000000 * (1 + Math.sin(i / 2.5) * 0.45) * (i > 22 ? 0.55 : 1);
  return [base + i * DAY, close, close, close, close, Math.round(volume)];
});
const validation = historicalLpValidation({
  candles,
  reserveUsd: 3000000,
  feeRate: 0.003,
  activeShare: 0.7,
  positionUsd: 1000,
  lookbackDays: 7,
  now: (base + 30 * DAY) * 1000
});
console.log("Illustrative fixture only, not pool data and not a backtest result for any real pool.");
console.log(historicalValidationLine(validation));
console.log(JSON.stringify(validation, null, 2));
console.log("Recorded local history check: examples/live-check-20261211-final.md stores OHLCV aggregates for one pool, not the daily candle series, so no real walk forward number is claimed from local files. The live app computes it from fetched completed candles.");
