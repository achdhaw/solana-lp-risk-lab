# Historical validation example output, Solana LP Risk Lab, generated locally 2026-12-11

Command: `node examples/historical-validation.mjs`. CI runs the same command so this output cannot silently drift from the code. The fixture is illustrative and labelled as such in the output. It is not live data and not a result for any real category or pool.

```text
Illustrative fixture only, not pool data and not a backtest result for any real pool.
Historical validation, limited walk forward fee check over 23 predicted days after 7 lookback days: median absolute fee error 46.05%, mean bias 50.31%, conservative estimate at or below realized on 78% of days, model implied fees USD 105.78 versus predicted USD 128.31, price ratio 0.881205, IL -0.20%, net versus hold USD 103.9. Estimator comparison on the same days, median absolute error and estimate at or below realized: prior day volume (24h fee APR proxy) 13.9% and 43%, prior median 46.05% and 35%, prior Q1 44.98% and 43%, lower of median and prior day (conservative fee APR analogue) 19.4% and 48%. Reserve held at current value, fee tier and active share assumed, range and rewards excluded. Not a profit backtest and not a forecast.
{
  "verdict": "limited walk forward fee check, not a profit backtest",
  "reason": null,
  "completedDays": 30,
  "lookbackDays": 7,
  "predictedDays": 23,
  "missingDays": 0,
  "zeroRealizedDays": 0,
  "estimators": {
    "priorDay": {
      "medianAbsPctError": 13.9,
      "meanBiasPct": 8.25,
      "atOrBelowRate": 0.4348,
      "halfAtOrBelowRate": 0.9565,
      "totalPredictedFeesUsd": 111.14,
      "totalRatio": 1.0507
    },
    "priorMedian": {
      "medianAbsPctError": 46.05,
      "meanBiasPct": 50.31,
      "atOrBelowRate": 0.3478,
      "halfAtOrBelowRate": 0.7826,
      "totalPredictedFeesUsd": 128.31,
      "totalRatio": 1.213
    },
    "priorQ1": {
      "medianAbsPctError": 44.98,
      "meanBiasPct": 17.41,
      "atOrBelowRate": 0.4348,
      "halfAtOrBelowRate": 0.8696,
      "totalPredictedFeesUsd": 104.33,
      "totalRatio": 0.9863
    },
    "minMedianPriorDay": {
      "medianAbsPctError": 19.4,
      "meanBiasPct": 0.65,
      "atOrBelowRate": 0.4783,
      "halfAtOrBelowRate": 0.9565,
      "totalPredictedFeesUsd": 98.34,
      "totalRatio": 0.9296
    }
  },
  "medianAbsPctError": 46.05,
  "meanBiasPct": 50.31,
  "conservativeHitRate": 0.7826,
  "totalPredictedFeesUsd": 128.31,
  "totalRealizedFeesUsd": 105.78,
  "priceRatio": 0.881205,
  "impermanentLoss": -0.001996,
  "netVsHoldUsd": 103.9,
  "limits": [
    "Reserve history is not in the public payload, so current reserve is held constant for every historical day.",
    "Fee tier and active share are assumptions, not values read from the pool, so realized fees here are model implied, not paid fees.",
    "Concentrated range, bin, and in-range share are not read, so a real concentrated position could earn less or stop earning after range exit.",
    "Rewards, gas, taxes, slippage on entry and exit, and smart contract risk are excluded.",
    "Close to close price ratio only, intraday path and volume timing inside each day are invisible."
  ]
}
Recorded real data check: examples/recorded-validation-20261211.md reports the same walk forward over recorded CoinGecko onchain OHLCV for 3 pools fetched 2026-12-11. Quote that file for real data, never this fixture.
```
