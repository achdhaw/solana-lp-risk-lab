import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { historicalLpValidation } from "../src/core.js";

// The recorded sample is real CoinGecko onchain OHLCV fetched 2026-12-11,
// stored with provenance so this test recomputes the published numbers
// offline. It must never be relabelled as a fixture, and the fixture in
// examples/historical-validation.mjs must never be quoted as real data.
const data = JSON.parse(readFileSync(new URL("../examples/recorded-validation-20261211.json", import.meta.url), "utf8"));
const now = Date.parse(data.fetchedAtUtc);

function run(pool, lookbackDays) {
  return historicalLpValidation({
    candles: pool.candles,
    reserveUsd: pool.reserveUsdAtFetch,
    feeRate: pool.feeRateAssumed,
    activeShare: data.assumptions.activeShare,
    positionUsd: data.assumptions.positionUsd,
    lookbackDays,
    now
  });
}

test("recorded sample carries provenance, selection rule, and limits", () => {
  assert.match(data.kind, /not a fixture/);
  assert.equal(data.fetchedAtUtc, "2026-12-11T10:43:32Z");
  assert.match(data.source, /CoinGecko onchain/);
  assert.match(data.selectionRule, /Top 3 pools by reserve_in_usd/);
  assert.ok(data.limits.length >= 4);
  assert.equal(data.pools.length, 3);
  for (const pool of data.pools) {
    assert.match(pool.address, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
    assert.equal(pool.candles.length, 30);
    assert.ok(pool.reserveUsdAtFetch > 0);
  }
  const reserves = data.pools.map((p) => p.reserveUsdAtFetch);
  assert.deepEqual(reserves, [...reserves].sort((a, b) => b - a), "pools stay in reserve order");
});

test("recorded walk forward recomputes the published numbers", () => {
  const expected = {
    "WETH / SOL": { medianAbsPctError: 58.17, meanBiasPct: 27.26, conservativeHitRate: 0.8182, totalRealizedFeesUsd: 167.49 },
    "CASH / USDC": { medianAbsPctError: 68.31, meanBiasPct: 41.37, conservativeHitRate: 0.7273, totalRealizedFeesUsd: 28.48 },
    "CATE / SOL": { medianAbsPctError: 55.16, meanBiasPct: 37.17, conservativeHitRate: 0.8182, totalRealizedFeesUsd: 20.21 }
  };
  for (const pool of data.pools) {
    const v = run(pool, 7);
    assert.equal(v.completedDays, 29, pool.name + " partial candle excluded");
    assert.equal(v.predictedDays, 22, pool.name);
    const e = expected[pool.name];
    assert.ok(e, "unexpected pool " + pool.name);
    assert.equal(v.medianAbsPctError, e.medianAbsPctError, pool.name);
    assert.equal(v.meanBiasPct, e.meanBiasPct, pool.name);
    assert.equal(v.conservativeHitRate, e.conservativeHitRate, pool.name);
    assert.equal(v.totalRealizedFeesUsd, e.totalRealizedFeesUsd, pool.name);
  }
});

test("lookback 14 sensitivity runs on the same recorded candles", () => {
  for (const pool of data.pools) {
    const v = run(pool, 14);
    assert.equal(v.predictedDays, 15, pool.name);
    assert.ok(Number.isFinite(v.medianAbsPctError), pool.name);
    assert.ok(v.conservativeHitRate >= 0 && v.conservativeHitRate <= 1, pool.name);
  }
});

test("error metrics are scale invariant, USD totals scale with assumptions", () => {
  const pool = data.pools[0];
  const base = run(pool, 7);
  const doubled = historicalLpValidation({
    candles: pool.candles, reserveUsd: pool.reserveUsdAtFetch,
    feeRate: pool.feeRateAssumed * 2, activeShare: data.assumptions.activeShare,
    positionUsd: data.assumptions.positionUsd, lookbackDays: 7, now
  });
  assert.equal(doubled.medianAbsPctError, base.medianAbsPctError);
  assert.equal(doubled.meanBiasPct, base.meanBiasPct);
  assert.equal(doubled.conservativeHitRate, base.conservativeHitRate);
  assert.ok(Math.abs(doubled.totalRealizedFeesUsd - base.totalRealizedFeesUsd * 2) < 0.02);
});

test("recorded estimator comparison recomputes the published table", () => {
  // Same recorded candles, same 22 predicted days at lookback 7. The prior
  // day estimator is the 24h volume fee APR proxy the UI headlines, prior
  // Q1 is the quartile band low end, and minMedianPriorDay mirrors the
  // conservative fee APR. Numbers are pinned so the docs table cannot drift.
  const expected = {
    "WETH / SOL": { priorDay: [37.8, 0.4545, 1.0014], priorQ1: [31.83, 0.6818, 0.5701], minMedianPriorDay: [43.56, 0.5909, 0.6589] },
    "CASH / USDC": { priorDay: [69.14, 0.5, 0.9129], priorQ1: [62.1, 0.7273, 0.3961], minMedianPriorDay: [65.87, 0.6364, 0.4396] },
    "CATE / SOL": { priorDay: [25.01, 0.3636, 1.0224], priorQ1: [43.85, 0.5455, 0.702], minMedianPriorDay: [23.46, 0.5, 0.8214] }
  };
  for (const pool of data.pools) {
    const v = run(pool, 7);
    assert.equal(v.missingDays, 0, pool.name);
    assert.equal(v.zeroRealizedDays, 0, pool.name);
    assert.equal(v.estimators.priorMedian.medianAbsPctError, v.medianAbsPctError, pool.name);
    for (const [key, [err, below, ratio]] of Object.entries(expected[pool.name])) {
      assert.equal(v.estimators[key].medianAbsPctError, err, pool.name + " " + key);
      assert.equal(v.estimators[key].atOrBelowRate, below, pool.name + " " + key);
      assert.equal(v.estimators[key].totalRatio, ratio, pool.name + " " + key);
    }
  }
});
