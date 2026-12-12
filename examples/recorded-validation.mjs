// Recorded real data validation. Reads the recorded CoinGecko onchain
// OHLCV sample in recorded-validation-20261211.json, fetched server side on
// 2026-12-11, and recomputes the walk forward fee check offline so the
// numbers in recorded-validation-20261211.md cannot drift from the code.
// This is not a fixture. It is also not a profit backtest: realized fees
// are model implied from actual daily volume under stated assumptions.
import { readFileSync } from "node:fs";
import { historicalLpValidation } from "../src/core.js";

const data = JSON.parse(readFileSync(new URL("./recorded-validation-20261211.json", import.meta.url), "utf8"));
const now = Date.parse(data.fetchedAtUtc);

console.log(`Recorded real pool OHLCV, fetched ${data.fetchWindowUtc}`);
console.log(`Source: ${data.source}`);
console.log(`Selection: ${data.selectionRule}`);
for (const pool of data.pools) {
  for (const lookbackDays of data.assumptions.lookbackDays) {
    const v = historicalLpValidation({
      candles: pool.candles,
      reserveUsd: pool.reserveUsdAtFetch,
      feeRate: pool.feeRateAssumed,
      activeShare: data.assumptions.activeShare,
      positionUsd: data.assumptions.positionUsd,
      lookbackDays,
      now
    });
    console.log([
      `${pool.name} (${pool.dex})`,
      `lookback ${lookbackDays}d`,
      `completed ${v.completedDays}d`,
      `predicted ${v.predictedDays}d`,
      `medianAbsError ${v.medianAbsPctError}%`,
      `meanBias ${v.meanBiasPct}%`,
      `conservativeHitRate ${v.conservativeHitRate}`,
      `predictedFeesUsd ${v.totalPredictedFeesUsd}`,
      `modelImpliedFeesUsd ${v.totalRealizedFeesUsd}`,
      `priceRatio ${v.priceRatio}`,
      `il ${v.impermanentLoss}`,
      `netVsHoldUsd ${v.netVsHoldUsd}`
    ].join(" | "));
    if (v.estimators) {
      for (const [key, label] of [["priorDay", "prior day volume, 24h fee APR proxy"], ["priorMedian", "prior median volume"], ["priorQ1", "prior Q1 volume"], ["minMedianPriorDay", "lower of median and prior day, conservative fee APR analogue"]]) {
        const e = v.estimators[key];
        console.log(`  estimator ${label} | medianAbsError ${e.medianAbsPctError}% | meanBias ${e.meanBiasPct}% | atOrBelowRate ${e.atOrBelowRate} | halfAtOrBelowRate ${e.halfAtOrBelowRate} | totalPredictedFeesUsd ${e.totalPredictedFeesUsd} | totalRatio ${e.totalRatio}`);
      }
    }
  }
}
console.log("Fee tier and active share are assumptions, reserve held at fetch time value, range and rewards excluded. Error, bias, and hit rate are unchanged if fee rate, active share, or position scale up or down, because predicted and realized fees scale together. Only the USD totals scale. Not a profit backtest and not a forecast.");
