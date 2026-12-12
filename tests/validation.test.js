import test from "node:test";
import assert from "node:assert/strict";
import { historicalLpValidation, historicalValidationLine, decisionSummary } from "../src/core.js";

const DAY = 86400;
const BASE = Date.UTC(2026, 11, 1) / 1000;
// Candle shape matches GeckoTerminal: [ts, open, high, low, close, volume].
function candles(days, volumeFor, closeFor = () => 100) {
  return Array.from({ length: days }, (_, i) => {
    const close = closeFor(i);
    return [BASE + i * DAY, close, close, close, close, volumeFor(i)];
  });
}
const NOW = (BASE + 20 * DAY) * 1000;
const base = { reserveUsd: 1000000, feeRate: 0.0025, activeShare: 1, positionUsd: 10000, lookbackDays: 7, now: NOW };

test("constant volume and price gives zero error and hand computed fees", () => {
  // Pool share 10000 / 1010000, fee per day = share * 1,000,000 * 0.0025
  // = USD 24.7525. Predicted days = 20 - 7 = 13, total USD 321.78.
  const v = historicalLpValidation({ ...base, candles: candles(20, () => 1000000) });
  assert.equal(v.completedDays, 20);
  assert.equal(v.predictedDays, 13);
  assert.equal(v.medianAbsPctError, 0);
  assert.equal(v.meanBiasPct, 0);
  assert.equal(v.conservativeHitRate, 1);
  assert.equal(v.totalPredictedFeesUsd, 321.78);
  assert.equal(v.totalRealizedFeesUsd, 321.78);
  assert.equal(v.priceRatio, 1);
  assert.equal(v.impermanentLoss, 0);
  assert.equal(v.netVsHoldUsd, 321.78);
});
test("prediction uses only prior days, no lookahead into the last candle", () => {
  const calm = historicalLpValidation({ ...base, candles: candles(20, () => 1000000) });
  const spiked = historicalLpValidation({ ...base, candles: candles(20, (i) => (i === 19 ? 9000000 : 1000000)) });
  assert.equal(spiked.totalPredictedFeesUsd, calm.totalPredictedFeesUsd);
  assert.ok(spiked.totalRealizedFeesUsd > calm.totalRealizedFeesUsd);
});
test("falling volume makes the median estimate optimistic and bias positive", () => {
  const v = historicalLpValidation({ ...base, candles: candles(20, (i) => 2000000 - i * 80000) });
  assert.ok(v.meanBiasPct > 0);
  assert.ok(v.medianAbsPctError > 0);
  assert.ok(v.conservativeHitRate <= 1);
});
test("price halving produces the known IL and a negative net versus hold check", () => {
  const v = historicalLpValidation({ ...base, candles: candles(20, () => 100000, (i) => (i < 7 ? 100 : 50)) });
  assert.equal(v.priceRatio, 0.5);
  assert.ok(Math.abs(v.impermanentLoss - (-0.057191)) < 0.00001);
  assert.match(historicalValidationLine(v), /Not a profit backtest/);
});
test("short history and bad inputs stay insufficient, never zero filled", () => {
  const short = historicalLpValidation({ ...base, candles: candles(10, () => 1000000) });
  assert.equal(short.verdict, "insufficient history");
  assert.equal(short.totalRealizedFeesUsd, null);
  const bad = historicalLpValidation({ ...base, reserveUsd: 0, candles: candles(20, () => 1000000) });
  assert.equal(bad.verdict, "insufficient history");
  assert.match(historicalValidationLine(short), /No backtest claim/);
});
test("partial current candle and duplicate timestamps are excluded", () => {
  const list = candles(20, () => 1000000);
  list.push([BASE + 20 * DAY, 100, 100, 100, 100, 999999999]);
  list.push([BASE + 5 * DAY, 100, 100, 100, 100, 1000000]);
  const v = historicalLpValidation({ ...base, candles: list });
  assert.equal(v.completedDays, 20);
  assert.equal(v.totalRealizedFeesUsd, 321.78);
});
test("decision summary carries the validation line with limits", () => {
  const v = historicalLpValidation({ ...base, candles: candles(20, () => 1000000) });
  const text = decisionSummary({ poolName: "X / SOL", position: 10000, capital: 20000, feeApr: 0.5, stressMovePct: -25, verdict: { label: "Wait and verify", reason: "test" }, fetchedAt: "2026-12-11T00:00:00.000Z", historicalValidation: v });
  assert.match(text, /Historical validation, limited walk forward/);
  assert.match(text, /Reserve held at current value/);
});

test("estimator comparison scores every UI estimator on the same days", () => {
  const v = historicalLpValidation({ ...base, candles: candles(20, () => 1000000) });
  for (const key of ["priorDay", "priorMedian", "priorQ1", "minMedianPriorDay"]) {
    assert.equal(v.estimators[key].medianAbsPctError, 0, key);
    assert.equal(v.estimators[key].atOrBelowRate, 1, key);
    assert.equal(v.estimators[key].totalRatio, 1, key);
  }
  assert.equal(v.missingDays, 0);
  assert.equal(v.zeroRealizedDays, 0);
  assert.match(historicalValidationLine(v), /Estimator comparison on the same days/);
  assert.match(historicalValidationLine(v), /prior day volume \(24h fee APR proxy\)/);
});

test("a candle gap disqualifies prediction windows instead of stretching them", () => {
  const gapped = Array.from({ length: 20 }, (_, i) => {
    const day = i < 10 ? i : i + 10;
    return [BASE + day * DAY, 100, 100, 100, 100, 1000000];
  });
  const v = historicalLpValidation({ ...base, candles: gapped, now: (BASE + 40 * DAY) * 1000 });
  assert.equal(v.verdict, "insufficient history");
  assert.equal(v.missingDays, 10);
  assert.match(v.reason, /consecutive 7 day lookback/);
  // Same gap inside a longer sample: predictions resume after the gap,
  // but fewer than the gapless count, and the gap is disclosed.
  const longer = Array.from({ length: 30 }, (_, i) => {
    const day = i < 5 ? i : i + 3;
    return [BASE + day * DAY, 100, 100, 100, 100, 1000000];
  });
  const w = historicalLpValidation({ ...base, candles: longer, now: (BASE + 40 * DAY) * 1000 });
  assert.equal(w.missingDays, 3);
  assert.ok(w.predictedDays >= 7 && w.predictedDays < 23, "gap windows excluded, got " + w.predictedDays);
  assert.match(historicalValidationLine(w), /3 missing daily candles/);
});

test("zero realized volume days are counted and excluded from percentage error", () => {
  const v = historicalLpValidation({ ...base, candles: candles(20, (i) => (i % 2 ? 0 : 1000000)) });
  assert.ok(v.zeroRealizedDays > 0);
  assert.ok(Number.isFinite(v.medianAbsPctError));
  assert.match(historicalValidationLine(v), /zero realized volume/);
});
