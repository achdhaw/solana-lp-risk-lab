export function impermanentLoss(priceRatio) {
  if (!Number.isFinite(priceRatio) || priceRatio <= 0) return null;
  return (2 * Math.sqrt(priceRatio)) / (1 + priceRatio) - 1;
}

export function estimateFeeApr({ volume24h, reserve, feeRate, activeShare = 1 }) {
  if ([volume24h, reserve, feeRate, activeShare].some((v) => v == null || v === "" || typeof v === "boolean")) return null;
  const values = [volume24h, reserve, feeRate, activeShare].map(Number);
  if (!values.every(Number.isFinite) || reserve <= 0 || volume24h < 0 || feeRate < 0 || feeRate > 1 || activeShare <= 0 || activeShare > 1) return null;
  return (volume24h * feeRate * 365 * activeShare) / reserve;
}

export function maxPositionByRisk({ capital, riskBudgetPct, stressMovePct, ilAtStress }) {
  if ([capital, riskBudgetPct, stressMovePct, ilAtStress].some((v) => v == null || v === "" || typeof v === "boolean")) return null;
  const values = [capital, riskBudgetPct, stressMovePct, ilAtStress].map(Number);
  if (!values.every(Number.isFinite) || capital <= 0 || riskBudgetPct <= 0 || riskBudgetPct > 100) return null;
  const lossRate = Math.min(0.95, Math.abs(stressMovePct) / 100 * 0.5 + Math.abs(ilAtStress));
  if (lossRate <= 0) return capital;
  return Math.min(capital, (capital * riskBudgetPct / 100) / lossRate);
}

export function slippageEstimate({ tradeUsd, reserveUsd }) {
  if (![tradeUsd, reserveUsd].every(Number.isFinite) || reserveUsd <= 0 || tradeUsd < 0) return null;
  const oneSide = reserveUsd / 2;
  return tradeUsd / (oneSide + tradeUsd);
}

export function scenarioTable({ position, feeApr, days, volumeHaircut = 0 }) {
  if (![position, days].every(Number.isFinite) || position < 0 || days < 0) return [];
  const feeKnown = Number.isFinite(feeApr) && feeApr >= 0;
  const haircut = Math.min(0.95, Math.max(0, Number(volumeHaircut) || 0));
  return [-50, -30, -15, 0, 15, 30, 50, 100].map((movePct) => {
    const ratio = 1 + movePct / 100;
    const il = impermanentLoss(ratio);
    const holdValue = position * (0.5 + 0.5 * ratio);
    const lpValue = holdValue * (1 + il);
    const volumeFactor = 1 / (1 + Math.abs(movePct) / 100); const fees = feeKnown ? position * feeApr * (1 - haircut) * volumeFactor * days / 365 : null;
    return { movePct, il, holdValue, lpValue, fees, volumeFactor, netVsHold: lpValue + (fees ?? 0) - holdValue, netVsCapital: lpValue + (fees ?? 0) - position };
  });
}

const numOrNull = (v) => v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);

export function poolMetrics(pool, feeRate = 0.0025, activeShare = 0.7) {
  const a = pool?.attributes || {};
  const reserve = numOrNull(a.reserve_in_usd);
  const volume24h = numOrNull(a.volume_usd?.h24);
  const change24h = numOrNull(a.price_change_percentage?.h24);
  const txns24h = Number(a.transactions?.h24?.buys || 0) + Number(a.transactions?.h24?.sells || 0);
  const feeApr = estimateFeeApr({ volume24h, reserve, feeRate, activeShare });
  return {
    reserve,
    volume24h,
    turnover: reserve > 0 && volume24h != null ? volume24h / reserve : null,
    change24h,
    txns24h,
    fdv: numOrNull(a.fdv_usd) || null,
    marketCap: numOrNull(a.market_cap_usd) || null,
    feeApr
  };
}

export function rankPools(pools, feeRate = 0.0025, activeShare = 0.7, dexById = {}) {
  return (pools || [])
    .map((pool) => { const dex=dexById[pool.relationships?.dex?.data?.id]||""; const preset=feePresetForDex(dex); const effectiveFee=typeof feeRate==="function"?feeRate(pool,dex,preset):feeRate; return { pool, metrics: poolMetrics(pool, effectiveFee, activeShare), feePreset: preset, effectiveFeeRate: effectiveFee }; })
    .filter((item) => item.metrics.reserve > 0)
    .map((item) => {
      const m = item.metrics;
      const liquidityScore = Math.min(45, Math.max(0, (Math.log10(m.reserve) - 4) * 15));
      const turnover = m.turnover || 0;
      const activityScore = turnover <= 1 ? turnover * 25 : Math.max(0, 25 - (turnover - 1) * 4);
      const stabilityScore = m.change24h == null ? 0 : Math.max(0, 20 - Math.min(20, Math.abs(m.change24h) / 5));
      const fdvPenalty = !m.fdv ? 5 : (m.reserve && m.fdv / m.reserve > 20 ? 10 : 0);
      const ageHours = (Date.now() - Date.parse(item.pool.attributes?.pool_created_at)) / 36e5;
      const agePenalty = !Number.isFinite(ageHours) ? 5 : (ageHours < 48 ? 8 : 0);
      const buys = Number(item.pool.attributes?.transactions?.h24?.buys || 0);
      const sells = Number(item.pool.attributes?.transactions?.h24?.sells || 0);
      const imbalancePenalty = buys + sells > 100 && Math.abs(buys - sells) / (buys + sells) > 0.6 ? 5 : 0;
      const completenessScore = [m.change24h,m.fdv,Number.isFinite(ageHours)?ageHours:null].filter((v)=>v!=null).length / 3 * 10; const qualityBreakdown = { base: Math.round(completenessScore*10)/10, liquidity: Math.round(liquidityScore*10)/10, activity: Math.round(activityScore*10)/10, stability: Math.round(stabilityScore*10)/10, fdvPenalty, agePenalty, imbalancePenalty };
      const qualityScore = Math.max(0, Math.min(100, liquidityScore + activityScore + stabilityScore + completenessScore - fdvPenalty - agePenalty - imbalancePenalty));
      return { ...item, qualityScore: Math.round(qualityScore * 10) / 10, qualityBreakdown };
    })
    .sort((a, b) => b.qualityScore - a.qualityScore);
}

export function stressMoveDetail({ solChange7dPct, poolChange24hPct, realizedVolatilityPct, solVolatilityPct, poolVolatilityPct, poolRealizedVolatilityPct, ohlcvVolatilityPct } = {}) {
  const finiteOrNull = (v) => v == null || !Number.isFinite(Number(v)) ? null : Math.abs(Number(v));
  const sol = finiteOrNull(solChange7dPct);
  const pool = finiteOrNull(poolChange24hPct);
  const solVol = finiteOrNull(solVolatilityPct ?? realizedVolatilityPct);
  const poolVol = finiteOrNull(poolVolatilityPct ?? poolRealizedVolatilityPct ?? ohlcvVolatilityPct);
  const volatilityPct = solVol == null && poolVol == null ? null : Math.max(solVol ?? 0, poolVol ?? 0);
  const volatilitySource = volatilityPct == null ? null : (poolVol != null && poolVol >= (solVol ?? 0) ? "pool OHLCV close volatility" : "SOL 30d realized volatility");
  const components = {
    sol7dPct: sol == null ? 30 : sol * 1.5,
    pool24hPct: pool == null ? 0 : pool * 2,
    volatilityPct: volatilityPct == null ? 0 : volatilityPct * Math.sqrt(7) * 2,
    floorPct: 15
  };
  const labels = {
    sol7dPct: sol == null ? "conservative SOL base (SOL 7d unavailable)" : "SOL 7d move scaled by 1.5",
    pool24hPct: "pool 24h move doubled",
    volatilityPct: `daily volatility scaled by sqrt(7) times 2, winning volatility source: ${volatilitySource || "none"}`,
    floorPct: "15% floor"
  };
  const winningKey = Object.keys(components).reduce((best, key) => components[key] > components[best] ? key : best, "floorPct");
  const magnitudePct = Math.min(80, components[winningKey]);
  return {
    stressMovePct: -magnitudePct,
    magnitudePct,
    capped: components[winningKey] > 80,
    winningComponent: winningKey,
    winningLabel: labels[winningKey],
    winningMagnitudePct: components[winningKey],
    components,
    volatilityPct,
    volatilitySource,
    solVolatilityPct: solVol,
    poolVolatilityPct: poolVol
  };
}

export function stressMoveForPool(input = {}) {
  return stressMoveDetail(input).stressMovePct;
}

export function breakevenDays({ position, feeApr, movePct = -30, volumeHaircut = 0.5 }) {
  if (![position, feeApr, movePct].every(Number.isFinite) || position <= 0 || feeApr <= 0) return null;
  const ratio = 1 + movePct / 100;
  const ilRaw = impermanentLoss(ratio);
  if (ilRaw == null) return null;
  const il = Math.abs(ilRaw);
  const holdValue = position * (0.5 + 0.5 * ratio);
  const lossVsHold = holdValue * il;
  const dailyFees = position * feeApr * (1 - Math.min(0.95, Math.max(0, Number(volumeHaircut) || 0))) / 365;
  return dailyFees > 0 ? lossVsHold / dailyFees : null;
}

export function feeSensitivity({ position, feeApr, days }) {
  const valid = [position, feeApr, days].every(Number.isFinite) && position >= 0 && feeApr >= 0 && days >= 0;
  return [0, 0.5, 0.75].map((haircut) => ({
    haircut,
    fees: valid ? position * feeApr * (1 - haircut) * days / 365 : null
  }));
}

export function riskVerdict({ reserve, volume24h, position, capital, feeApr }) {
  const flags = [];
  if (!Number.isFinite(reserve) || reserve < 100000) flags.push("Reserve below USD 100,000");
  if (reserve > 0 && Number.isFinite(volume24h) && volume24h / reserve > 5) flags.push("Volume is more than 5x reserve, fee estimate may be unstable");
  if (capital > 0 && Number.isFinite(position) && position / capital > 0.2) flags.push("Position exceeds 20% of capital");
  if (Number.isFinite(feeApr) && feeApr > 2) flags.push("Fee APR above 200% is likely temporary");
  if (Number.isFinite(feeApr) && feeApr < 0.05) flags.push("Fee APR below 5% may not compensate IL and costs");
  return flags;
}

export function decisionVerdict({ flags = [], reserve, feeApr, breakeven, safetyFlags = [], safetyUnavailable = false, stablePair = false, ageHours = null, fdvReserveRatio = null, imbalanceRatio = null, ohlcvVolumeTrendPct = null, dexName = "", feeTierKnown = null }) {
  // Hard Avoid conditions win over every Wait condition, so a thin pool on a
  // concentrated DEX is never softened to Wait and verify.
  if (!Number.isFinite(reserve) || reserve < 50000) return { label: "Avoid for now", reason: "Reserve is too thin for a reliable paper sizing decision." };
  if (flags.length >= 3) return { label: "Avoid for now", reason: "Multiple risk flags are active at the same time." };
  if (/orca|meteora|raydium/i.test(dexName)) return { label: "Wait and verify", reason: "This DEX commonly uses concentrated liquidity. The 50/50 full range model cannot confirm range, bin, or in-range share from the public payload." };
  if (/phoenix/i.test(dexName)) return { label: "Wait and verify", reason: "Phoenix is an orderbook venue, so the 50/50 AMM impermanent loss model does not fit this pool." };
  if (!Number.isFinite(feeApr) || feeApr <= 0) return { label: "Wait and verify", reason: "Fee APR is zero or could not be modeled from live pool data." };
  if (safetyFlags.length) return { label: "Wait and verify", reason: `Token safety flags from Solana RPC: ${safetyFlags.join(", ")}.` };
  if (safetyUnavailable) return { label: "Wait and verify", reason: "Solana RPC token safety data is unavailable, so authority and holder concentration are unverified." };
  if (stablePair) return { label: "Wait and verify", reason: "Stable pair detected. The volatile 50/50 IL model does not fit stable pool risk." };
  if (feeApr > 2 || flags.length >= 2) return { label: "Wait and verify", reason: "Fee or turnover assumptions look unstable. Recheck live pool data before any separate wallet action." };
  if (Number.isFinite(ageHours) && ageHours < 48) return { label: "Wait and verify", reason: "Pool is under 48 hours old. Fee and volume history is too short to trust." };
  if (Number.isFinite(fdvReserveRatio) && fdvReserveRatio > 20) return { label: "Wait and verify", reason: "FDV is more than 20x pool reserve. Valuation is far ahead of onchain liquidity." };
  if (Number.isFinite(imbalanceRatio) && imbalanceRatio > 0.6) return { label: "Wait and verify", reason: "Buy and sell counts are heavily imbalanced in the last 24 hours." };
  if (Number.isFinite(ohlcvVolumeTrendPct) && ohlcvVolumeTrendPct < -60) return { label: "Wait and verify", reason: "Pool OHLCV volume has fallen more than 60% across the sampled window." };
  if (Number.isFinite(breakeven) && breakeven > 180) return { label: "Wait and verify", reason: "Modeled fees need more than 180 days to offset a minus 30% IL scenario." };
  if (feeTierKnown === false) return { label: "Wait and verify", reason: "DEX fee tier is not known from the public payload. Verify the exact fee tier before trusting fee APR." };
  return { label: "Paper candidate", reason: "Risk cap, reserve, and fee assumptions pass the basic screen. This is not a trade recommendation." };
}

export function decisionSummary({ poolName, position, capital, feeApr, stressMovePct, stressDetail, verdict, fetchedAt, medianFee, concentrated, conservativeBreakevenDays, sourceStatus, dataMode, historicalValidation }) {
  const fmtVol = (v) => v == null || !Number.isFinite(Number(v)) ? "n/a" : `${Number(v).toFixed(2)}%`;
  const fmtApr = (v) => v == null || !Number.isFinite(Number(v)) ? "n/a" : `${(Number(v) * 100).toFixed(2)}%`;
  const rangeText = concentrated
    ? (concentrated.rangeDownPct != null && concentrated.rangeUpPct != null && concentrated.rangeDownPct !== concentrated.rangeUpPct
      ? `minus ${concentrated.rangeDownPct}% to plus ${concentrated.rangeUpPct}%`
      : `plus or minus ${concentrated.rangeUpPct ?? concentrated.rangePct}%`)
    : "";
  return [
    `Solana LP Risk Lab decision log, ${fetchedAt}`,
    `Pool: ${poolName || "Unavailable"}`,
    ...(sourceStatus || dataMode ? [`Source status: ${sourceStatus || "not recorded"}. Data mode: ${dataMode || "not recorded"}.`] : []),
    `Maximum paper position: ${Number.isFinite(Number(position)) && position != null ? `USD ${Number(position).toFixed(2)}` : "n/a"} of USD ${Number(capital || 0).toFixed(2)} capital.`,
    `Estimated fee APR: ${fmtApr(feeApr)}, scenario only, not a forecast.`,
    `Stress move used for sizing: ${Number(stressMovePct || 0).toFixed(1)}%.`,
    ...(stressDetail ? [`Stress winning component: ${stressDetail.winningLabel}. Volatility used: ${fmtVol(stressDetail.volatilityPct)} from ${stressDetail.volatilitySource || "none"} (SOL ${fmtVol(stressDetail.solVolatilityPct)}, pool OHLCV ${fmtVol(stressDetail.poolVolatilityPct)}; the larger of the two is used).`] : []),
    `Verdict: ${verdict?.label || "Unavailable"}. ${verdict?.reason || ""}`,
    ...(medianFee ? [`Median OHLCV fee APR check: ${fmtApr(medianFee.medianFeeApr)} from median daily volume over ${medianFee.completedDays ?? "n/a"} completed days, versus the 24h volume fee APR above. Fee APR band from daily volume quartiles: Q1 ${fmtApr(medianFee.feeAprQ1)} to Q3 ${fmtApr(medianFee.feeAprQ3)}. Conservative fee APR is the lower of median and 24h: ${fmtApr(medianFee.conservativeFeeApr)}.${Number.isFinite(conservativeBreakevenDays) ? ` Conservative breakeven versus hold after a minus 30% move at that fee APR with a 50% volume haircut: ${conservativeBreakevenDays.toFixed(1)} days.` : ""} ${medianFee.spike ? "The 24h volume looks like a spike versus the median, so the 24h fee APR is not trusted alone." : "No median versus 24h spike flag."}`] : []),
    ...(concentrated ? [`Concentrated range scenario at ${rangeText}: capital efficiency versus full range about ${concentrated.capitalEfficiency?.toFixed(2)}x, CL impermanent loss at the stress move ${concentrated.stressIl == null ? "n/a" : (concentrated.stressIl * 100).toFixed(2) + "%"}. Scenario only, range exit stops fees, and this does not confirm the pool range or bin.${concentrated.warnings?.length ? " Warnings: " + concentrated.warnings.join(" ") : ""}`] : []),
    ...(historicalValidation ? [historicalValidationLine(historicalValidation)] : []),
    "Data powered by CoinGecko. On-chain data powered by GeckoTerminal. Paper only, no wallet or transaction."
  ].join("\n");
}

export function scenariosToCsv(rows, meta = {}) {
  const esc = (v) => { const text = String(v ?? ""); const safe = /^[=+\-@\t\r]/.test(text) ? "'" + text : text; return `"${safe.replace(/"/g, '""')}"`; };
  const head = ["pool_name","verdict","fetched_at","capital_usd","position_usd","fee_apr","stress_move_pct","stress_winning_component","volatility_source","sol_volatility_pct","pool_volatility_pct","median_daily_volume_usd","median_fee_apr","completed_ohlcv_days","median_fee_apr_q1","median_fee_apr_q3","conservative_fee_apr","cl_range_pct","cl_range_down_pct","cl_range_up_pct","cl_il_at_stress","horizon_days","move_pct","impermanent_loss","hold_value_usd","lp_value_usd","fees_usd","net_vs_hold_usd","net_vs_capital_usd","attribution"];
  const detail = meta.stressDetail || {};
  const lines = (rows || []).map((r) => [meta.poolName || "", meta.verdict?.label || meta.verdict || "", meta.fetchedAt || "", meta.capital ?? "", meta.position ?? "", meta.feeApr ?? "", meta.stressMovePct ?? "", detail.winningLabel || "", detail.volatilitySource || "", detail.solVolatilityPct ?? "", detail.poolVolatilityPct ?? "", meta.medianFee?.medianDailyVolume ?? "", meta.medianFee?.medianFeeApr ?? "", meta.medianFee?.completedDays ?? "", meta.medianFee?.feeAprQ1 ?? "", meta.medianFee?.feeAprQ3 ?? "", meta.medianFee?.conservativeFeeApr ?? "", meta.concentrated?.rangePct ?? "", meta.concentrated?.rangeDownPct ?? "", meta.concentrated?.rangeUpPct ?? "", meta.concentrated?.stressIl ?? "", meta.days ?? "", r.movePct, r.il, r.holdValue, r.lpValue, r.fees, r.netVsHold, r.netVsCapital, "Data powered by CoinGecko. On-chain data powered by GeckoTerminal."].map(esc).join(","));
  return [head.join(","), ...lines].join("\n");
}

export function realizedVolatilityPct(prices) {
  const byTime = new Map();
  const plain = [];
  for (const row of prices || []) {
    if (Array.isArray(row)) {
      const ts = Number(row[0]); const value = Number(row[1]);
      if (Number.isFinite(ts) && Number.isFinite(value) && value > 0) byTime.set(ts, value);
    } else {
      const value = Number(row);
      if (Number.isFinite(value) && value > 0) plain.push(value);
    }
  }
  const values = byTime.size ? [...byTime.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v) : plain;
  if (values.length < 3) return null;
  const returns = [];
  for (let i = 1; i < values.length; i++) returns.push(Math.log(values[i] / values[i-1]));
  const mean = returns.reduce((a,b)=>a+b,0) / returns.length;
  const variance = returns.reduce((a,b)=>a+(b-mean)**2,0) / Math.max(1, returns.length - 1);
  return Math.sqrt(variance) * 100;
}

// Linear interpolation quantile, position (n - 1) * p. Used for the OHLCV
// daily volume quartiles behind the fee APR band.
export function quantile(values, p) {
  const sorted = (values || []).filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length || !Number.isFinite(p)) return null;
  const pos = Math.min(1, Math.max(0, p)) * (sorted.length - 1);
  const lo = Math.floor(pos); const hi = Math.ceil(pos);
  return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function ohlcvSummary(list, now = Date.now()) {
  const nowMs = Number(now && typeof now === "object" ? (now.now ?? now.nowMs) : now);
  const referenceMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const timestampMs = (value) => {
    const ts = Number(value);
    if (!Number.isFinite(ts)) return NaN;
    // GeckoTerminal returns Unix seconds. Accept milliseconds too, and keep
    // small synthetic timestamps in tests on the seconds scale.
    return ts > 1e11 ? ts : ts * 1000;
  };
  // Validate per row so a bad close or volume cannot shift the volume and
  // close arrays out of alignment, then dedupe by timestamp, last row wins.
  const byTime = new Map();
  for (const r of list || []) {
    if (!Array.isArray(r) || r.length < 6) continue;
    const ts = timestampMs(r[0]); const close = Number(r[4]); const volume = Number(r[5]);
    if (!Number.isFinite(ts) || !Number.isFinite(close) || close <= 0 || !Number.isFinite(volume) || volume < 0) continue;
    byTime.set(ts, { ts, close, volume });
  }
  const allRows = [...byTime.values()].sort((a, b) => a.ts - b.ts);
  // A daily candle is partial until its full UTC day interval has ended.
  // Exclude it from every average, trend, median, quartile, close change,
  // and the pool close volatility, because its volume and close are not final.
  const rows = allRows.filter((r) => r.ts + 86400000 <= referenceMs);
  const excludedPartialCandle = rows.length < allRows.length;
  if (!rows.length) return null;
  const volumes = rows.map((r) => r.volume);
  const closes = rows.map((r) => r.close);
  // Daily candles must be consecutive. A gap is disclosed as missingDays,
  // and window statistics that assume consecutive days (7d average, 7v7
  // trend, close volatility) only use consecutive trailing candles or
  // consecutive close pairs, so a missing day cannot silently stretch a
  // one day return or a 7 day window across a longer span.
  const DAY_MS = 86400000;
  let missingDays = 0;
  for (let i = 1; i < rows.length; i++) {
    const steps = Math.round((rows[i].ts - rows[i - 1].ts) / DAY_MS);
    if (steps > 1) missingDays += steps - 1;
  }
  const trailingConsecutive = (count) => {
    if (rows.length < count) return null;
    const tail = rows.slice(-count);
    for (let i = 1; i < tail.length; i++) if (tail[i].ts - tail[i - 1].ts !== DAY_MS) return null;
    return tail;
  };
  const last7 = trailingConsecutive(7);
  const last14 = trailingConsecutive(14);
  const consecutiveReturns = [];
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].ts - rows[i - 1].ts === DAY_MS) consecutiveReturns.push(Math.log(rows[i].close / rows[i - 1].close));
  }
  const closeVolatilityPct = consecutiveReturns.length < 2 ? null : (() => {
    const mean = consecutiveReturns.reduce((a, b) => a + b, 0) / consecutiveReturns.length;
    const variance = consecutiveReturns.reduce((a, b) => a + (b - mean) ** 2, 0) / (consecutiveReturns.length - 1);
    return Math.sqrt(variance) * 100;
  })();
  return {
    days: rows.length,
    completedDays: rows.length,
    excludedPartialCandle,
    missingDays,
    avgDailyVolume: volumes.reduce((a,b)=>a+b,0) / volumes.length,
    avg7dVolume: last7 ? last7.reduce((a, r) => a + r.volume, 0) / 7 : null,
    latestVolume: volumes.at(-1) ?? null,
    volumeTrendPct: volumes.length > 1 && volumes[0] > 0 ? (volumes.at(-1) / volumes[0] - 1) * 100 : null,
    medianDailyVolume: quantile(volumes, 0.5),
    volumeQ1: quantile(volumes, 0.25),
    volumeQ3: quantile(volumes, 0.75),
    volumeTrend7v7Pct: (() => { if (!last14) return null; const avg = (xs) => xs.reduce((a, r) => a + r.volume, 0) / xs.length; const prev7 = last14.slice(0, 7); const recent7 = last14.slice(7); return avg(prev7) > 0 ? (avg(recent7) / avg(prev7) - 1) * 100 : null; })(),
    closeChangePct: closes.length > 1 ? (closes.at(-1) / closes[0] - 1) * 100 : null,
    closeVolatilityPct
  };
}

export const DEX_FEE_PRESETS = [
  [/orca/i, 0.30, "Orca common tier assumption"],
  [/raydium/i, 0.25, "Raydium common tier assumption"],
  [/meteora/i, 0.25, "Meteora common tier assumption"],
  [/pumpswap|pump/i, 0.25, "PumpSwap common tier assumption"],
  [/phoenix/i, 0.10, "Phoenix common tier assumption"]
];
export function feePresetForDex(dexName) {
  const found = DEX_FEE_PRESETS.find(([pattern]) => pattern.test(String(dexName || "")));
  return found ? { feeRatePct: found[1], label: found[2], known: true } : { feeRatePct: 0.25, label: "Unknown DEX fee tier, user assumption required", known: false };
}
export function tokenSafetyFlags({ mintAuthority, freezeAuthority, topHolderShare } = {}) {
  const flags = [];
  if (mintAuthority) flags.push("Mint authority active");
  if (freezeAuthority) flags.push("Freeze authority active");
  if (Number.isFinite(topHolderShare) && topHolderShare > 0.3) flags.push("Largest token account above 30% of supply");
  return flags;
}

// Concentrated liquidity scenario model. The user picks a hypothetical
// range, symmetric plus or minus rangePct, or asymmetric minus
// rangeDownPct to plus rangeUpPct around the entry relative price, so
// lower = 1 - down/100 and upper = 1 + up/100. Values follow the standard
// constant product concentrated position amounts. This is a scenario for a
// hypothetical range the user picks. It does not read the pool range, bin,
// or tick from the public payload, and it never upgrades a verdict by itself.
export function concentratedRange(rangeDownPct, rangeUpPct) {
  const down = Number(rangeDownPct);
  const up = rangeUpPct == null ? down : Number(rangeUpPct);
  if (!Number.isFinite(down) || down < 1 || down > 90) return null;
  if (!Number.isFinite(up) || up < 1 || up > 300) return null;
  return { rangePct: down, rangeDownPct: down, rangeUpPct: up, lower: 1 - down / 100, upper: 1 + up / 100 };
}

export function concentratedCapitalEfficiency(rangeDownPct, rangeUpPct) {
  const range = concentratedRange(rangeDownPct, rangeUpPct);
  if (!range) return null;
  // Same liquidity L: full range capital at entry price 1 is 2 normalized
  // units, concentrated capital is x0 + y0 from the entry amounts below.
  const capital = (1 - 1 / Math.sqrt(range.upper)) + (1 - Math.sqrt(range.lower));
  return capital > 0 ? 2 / capital : null;
}

export function concentratedValues(priceRatio, rangeDownPct, rangeUpPct) {
  const range = concentratedRange(rangeDownPct, rangeUpPct);
  const r = Number(priceRatio);
  if (!range || !Number.isFinite(r) || r <= 0) return null;
  const { lower: a, upper: b } = range;
  const x0 = 1 - 1 / Math.sqrt(b);
  const y0 = 1 - Math.sqrt(a);
  const entryValue = x0 + y0;
  const holdValue = r * x0 + y0;
  let lpValue;
  if (r <= a) lpValue = r * (1 / Math.sqrt(a) - 1 / Math.sqrt(b));
  else if (r >= b) lpValue = Math.sqrt(b) - Math.sqrt(a);
  else lpValue = 2 * Math.sqrt(r) - r / Math.sqrt(b) - Math.sqrt(a);
  return {
    priceRatio: r,
    inRange: r > a && r < b,
    entryValue,
    holdValue: holdValue / entryValue,
    lpValue: lpValue / entryValue,
    il: Math.abs(lpValue / holdValue - 1) < 1e-12 ? 0 : lpValue / holdValue - 1
  };
}

export function concentratedImpermanentLoss(priceRatio, rangeDownPct, rangeUpPct) {
  return concentratedValues(priceRatio, rangeDownPct, rangeUpPct)?.il ?? null;
}

// Fee APR the position would need over the horizon to offset CL loss versus
// hold, assuming it stays in range and earns for the whole horizon. If the
// end price is out of range this is a lower bound only, because fees stop
// after range exit at an unknown time on the path.
export function concentratedScenario({ position, feeApr, days, rangePct, rangeDownPct, rangeUpPct, stressMovePct } = {}) {
  const down = rangeDownPct ?? rangePct;
  const up = rangeUpPct ?? rangePct;
  const range = concentratedRange(down, up);
  if (!range || ![position, days].every(Number.isFinite) || position <= 0 || days <= 0) return null;
  const rows = [-50, -30, -15, 0, 15, 30, 50, 100].map((movePct) => {
    const ratio = 1 + movePct / 100;
    const cl = concentratedValues(ratio, down, up);
    const holdValue = position * cl.holdValue;
    const lpValue = position * cl.lpValue;
    const lossVsHold = Math.max(0, holdValue - lpValue);
    return {
      movePct,
      inRange: cl.inRange,
      ilFull: impermanentLoss(ratio),
      ilCl: cl.il,
      holdValue,
      lpValue,
      lossVsHold,
      neededFeeApr: lossVsHold / (position * days / 365)
    };
  });
  const stress = Number.isFinite(Number(stressMovePct))
    ? concentratedValues(1 + Number(stressMovePct) / 100, down, up)
    : null;
  const efficiency = concentratedCapitalEfficiency(down, up);
  // Safety bounds for the hypothetical range. A very narrow range shows a
  // huge capital efficiency number that is easy to misread as an advantage,
  // when it mainly means fees stop after a small move and IL is amplified.
  const warnings = [];
  if (efficiency != null && efficiency > 20) warnings.push(`Capital efficiency above 20x (${efficiency.toFixed(1)}x) means a very narrow range. Treat the efficiency number as a warning, not an advantage: fees stop after a small move and CL impermanent loss is amplified.`);
  if (range.rangeDownPct + range.rangeUpPct <= 10) warnings.push("Range width is 10% or less in total. A routine daily move can exit this range, after which the position earns no fees.");
  if (stress && !stress.inRange) warnings.push("The stress move exits this range, so needed fee APR at stress is a lower bound only and fees would stop at range exit.");
  return {
    warnings,
    rangePct: range.rangePct,
    rangeDownPct: range.rangeDownPct,
    rangeUpPct: range.rangeUpPct,
    lower: range.lower,
    upper: range.upper,
    capitalEfficiency: efficiency,
    feeAprScenario: Number.isFinite(Number(feeApr)) ? Number(feeApr) : null,
    stressIl: stress?.il ?? null,
    stressInRange: stress?.inRange ?? null,
    rows
  };
}

// Fee APR from median completed day OHLCV volume next to the 24h figure.
// A spike flag needs at least 7 completed days so a short sample cannot
// downgrade a pool on noise.
export function medianFeeAprComparison({ medianDailyVolume, volumeQ1, volumeQ3, volume24h, reserve, feeRate, activeShare = 1, completedDays } = {}) {
  const medianFeeApr = estimateFeeApr({ volume24h: medianDailyVolume, reserve, feeRate, activeShare });
  const feeApr24h = estimateFeeApr({ volume24h, reserve, feeRate, activeShare });
  const days = Number.isFinite(Number(completedDays)) ? Number(completedDays) : null;
  const ratio = medianFeeApr != null && feeApr24h > 0 ? medianFeeApr / feeApr24h : null;
  return {
    medianDailyVolume: medianDailyVolume == null || !Number.isFinite(Number(medianDailyVolume)) ? null : Number(medianDailyVolume),
    volumeQ1: volumeQ1 == null || !Number.isFinite(Number(volumeQ1)) ? null : Number(volumeQ1),
    volumeQ3: volumeQ3 == null || !Number.isFinite(Number(volumeQ3)) ? null : Number(volumeQ3),
    feeAprQ1: estimateFeeApr({ volume24h: volumeQ1, reserve, feeRate, activeShare }),
    feeAprQ3: estimateFeeApr({ volume24h: volumeQ3, reserve, feeRate, activeShare }),
    completedDays: days,
    medianFeeApr,
    feeApr24h,
    ratio,
    spike: Boolean(ratio != null && ratio < 0.5 && days != null && days >= 7),
    conservativeFeeApr: medianFeeApr == null ? feeApr24h : (feeApr24h == null ? medianFeeApr : Math.min(medianFeeApr, feeApr24h))
  };
}

// Exports and copy stay locked until OHLCV, volatility, and RPC safety
// enrichment has finished, because enrichment can change the stress move,
// the position size, and the verdict.
export function exportReadiness(decision) {
  if (!decision) return { ready: false, reason: "No decision yet. Load a pool first." };
  if (decision.enrichmentPending) return { ready: false, reason: "Enrichment pending: pool OHLCV, volatility, and Solana RPC safety checks must finish before copy or export, because they can change sizing and verdict." };
  return { ready: true, reason: "Enrichment complete. Copy and export match the displayed decision." };
}

// Enrichment findings can only move a Paper candidate down to Wait and
// verify. They must never soften an Avoid for now verdict.
export function applyEnrichmentDowngrade(verdict, reasons = []) {
  const active = (reasons || []).filter(Boolean);
  if (!active.length || verdict?.label !== "Paper candidate") return verdict;
  return { label: "Wait and verify", reason: active[0] };
}

export const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

// Pure parser for Solana RPC getAccountInfo jsonParsed, getTokenLargestAccounts,
// and getTokenSupply results. Defensive about extension shapes: unknown
// shapes are listed by name only and never treated as safe or unsafe alone.
// RPC uiAmount can be null for very large amounts. Fall back to
// uiAmountString, then to raw amount over 10^decimals, instead of reading
// null as zero.
export function parseUiAmount(row) {
  if (row == null) return null;
  if (typeof row === "number" || typeof row === "string") return numOrNull(row);
  if (row.uiAmount != null && Number.isFinite(Number(row.uiAmount))) return Number(row.uiAmount);
  if (row.uiAmountString != null && row.uiAmountString !== "" && Number.isFinite(Number(row.uiAmountString))) return Number(row.uiAmountString);
  const amount = Number(row.amount); const decimals = Number(row.decimals);
  if (Number.isFinite(amount) && Number.isFinite(decimals) && decimals >= 0) return amount / 10 ** decimals;
  return null;
}

export function tokenSafetyDetail({ accountValue, largestAccounts, supplyUiAmount } = {}) {
  const info = accountValue?.data?.parsed?.info || null;
  const owner = accountValue?.owner || null;
  const programLabel = owner === TOKEN_PROGRAM_ID ? "SPL Token"
    : owner === TOKEN_2022_PROGRAM_ID ? "Token-2022"
    : owner ? "Unrecognized token program" : "Unavailable";
  const amounts = (largestAccounts || [])
    .map((row) => parseUiAmount(row))
    .filter((v) => Number.isFinite(v) && v >= 0)
    .sort((a, b) => b - a);
  const supply = parseUiAmount(supplyUiAmount);
  const share = (n) => supply > 0 && amounts.length ? amounts.slice(0, n).reduce((a, b) => a + b, 0) / supply : null;
  const topHolderShare = share(1);
  const top5Share = share(5);
  const top10Share = share(10);
  const extensions = Array.isArray(info?.extensions) ? info.extensions : [];
  const extensionNames = extensions.map((e) => typeof e === "string" ? e : e?.extension).filter(Boolean);
  const extState = (name) => extensions.find((e) => (typeof e === "string" ? e : e?.extension) === name)?.state || {};
  const flags = tokenSafetyFlags({
    mintAuthority: info?.mintAuthority,
    freezeAuthority: info?.freezeAuthority,
    topHolderShare
  });
  if (owner && programLabel === "Unrecognized token program") flags.push("Mint owned by an unrecognized token program");
  if (Number.isFinite(top5Share) && top5Share > 0.5) flags.push("Largest 5 token accounts above 50% of supply (may include pool vaults)");
  if (Number.isFinite(top10Share) && top10Share > 0.8) flags.push("Largest 10 token accounts above 80% of supply (may include pool vaults)");
  if (info && info.isInitialized === false) flags.push("Token mint is not initialized");
  if (extensionNames.includes("permanentDelegate") && extState("permanentDelegate").delegate) flags.push("Token-2022 permanent delegate set");
  if (extensionNames.includes("transferHook") && extState("transferHook").programId) flags.push("Token-2022 transfer hook set");
  if (extensionNames.includes("defaultAccountState") && extState("defaultAccountState").accountState === "frozen") flags.push("Token-2022 default account state is frozen");
  if (extensionNames.includes("mintCloseAuthority") && extState("mintCloseAuthority").closeAuthority) flags.push("Token-2022 mint close authority set");
  if (extensionNames.includes("transferFeeConfig")) flags.push("Token-2022 transfer fee extension present");
  if (extensionNames.includes("nonTransferable")) flags.push("Token-2022 non-transferable extension present");
  if (extensionNames.includes("pausableConfig") && (extState("pausableConfig").authority || extState("pausableConfig").paused)) flags.push("Token-2022 pausable config set, transfers can be paused");
  if (extensionNames.includes("scaledUiAmountConfig")) flags.push("Token-2022 scaled UI amount extension present, displayed amounts can change");
  if (extensionNames.includes("confidentialTransferMint")) flags.push("Token-2022 confidential transfer extension present, holder amounts are not fully public");
  if (Number.isFinite(supply) && supply <= 0) flags.push("Token supply is zero");
  return {
    parsed: Boolean(info),
    programLabel,
    owner,
    mintAuthority: info?.mintAuthority ?? null,
    freezeAuthority: info?.freezeAuthority ?? null,
    decimals: numOrNull(info?.decimals),
    supplyUiAmount: supply,
    extensionNames,
    topHolderShare,
    top5Share,
    top10Share,
    flags
  };
}

// Limited historical validation, walk forward over completed daily OHLCV
// candles. For each day after a lookback window, fee estimates use only
// prior days, then compare with the fee implied by that day actual volume.
// No future candle enters a prediction. Four estimators the UI actually
// shows are scored on the same predicted days: prior day volume (the 24h
// volume fee APR proxy), prior lookback median volume, prior lookback Q1
// volume, and the lower of median and prior day (the conservative fee APR
// analogue). Only predicted days whose lookback window and target day are
// consecutive daily candles count, so a missing candle cannot stretch a
// lookback across a gap. It is not a profit backtest: reserve is held at
// the current value because reserve history is not in the public payload,
// fee tier and active share are user assumptions, and range, bin, in-range
// share, rewards, gas, and taxes are outside the model.
export function historicalLpValidation({ candles, reserveUsd, feeRate, activeShare = 0.7, positionUsd, lookbackDays = 7, now = Date.now() } = {}) {
  const limits = [
    "Reserve history is not in the public payload, so current reserve is held constant for every historical day.",
    "Fee tier and active share are assumptions, not values read from the pool, so realized fees here are model implied, not paid fees.",
    "Concentrated range, bin, and in-range share are not read, so a real concentrated position could earn less or stop earning after range exit.",
    "Rewards, gas, taxes, slippage on entry and exit, and smart contract risk are excluded.",
    "Close to close price ratio only, intraday path and volume timing inside each day are invisible."
  ];
  const reserve = Number(reserveUsd);
  const position = Number(positionUsd);
  const rate = Number(feeRate);
  const shareActive = Number(activeShare);
  const lookback = Math.max(3, Math.floor(Number(lookbackDays) || 7));
  const nowMs = Number(now && typeof now === "object" ? (now.now ?? now.nowMs) : now);
  const referenceMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const byTime = new Map();
  for (const r of candles || []) {
    if (!Array.isArray(r) || r.length < 6) continue;
    const rawTs = Number(r[0]);
    const ts = rawTs > 1e11 ? rawTs : rawTs * 1000;
    const close = Number(r[4]);
    const volume = Number(r[5]);
    if (!Number.isFinite(ts) || !Number.isFinite(close) || close <= 0 || !Number.isFinite(volume) || volume < 0) continue;
    byTime.set(ts, { ts, close, volume });
  }
  const rows = [...byTime.values()].sort((a, b) => a.ts - b.ts).filter((r) => r.ts + 86400000 <= referenceMs);
  const DAY_MS = 86400000;
  let missingDays = 0;
  for (let i = 1; i < rows.length; i++) {
    const steps = Math.round((rows[i].ts - rows[i - 1].ts) / DAY_MS);
    if (steps > 1) missingDays += steps - 1;
  }
  const insufficient = (reason) => ({
    verdict: "insufficient history", reason, completedDays: rows.length, lookbackDays: lookback,
    predictedDays: 0, missingDays, zeroRealizedDays: null, estimators: null,
    medianAbsPctError: null, meanBiasPct: null, conservativeHitRate: null,
    totalPredictedFeesUsd: null, totalRealizedFeesUsd: null, priceRatio: null,
    impermanentLoss: null, netVsHoldUsd: null, limits
  });
  if (!(reserve > 0) || !(position > 0) || !(rate > 0) || !(shareActive > 0)) return insufficient("reserve, position, fee rate, and active share must be positive");
  if (rows.length < lookback + 7) return insufficient(`need at least ${lookback + 7} completed days for ${lookback} lookback days plus 7 predicted days`);
  const poolShare = position / (reserve + position);
  const feeForVolume = (volume) => poolShare * volume * rate * shareActive;
  const estimatorKeys = ["priorDay", "priorMedian", "priorQ1", "minMedianPriorDay"];
  const estimatorRuns = Object.fromEntries(estimatorKeys.map((key) => [key, { errors: [], biases: [], atOrBelow: 0, halfAtOrBelow: 0, totalPredicted: 0 }]));
  const errors = [];
  const biases = [];
  let conservativeHits = 0;
  let totalPredicted = 0;
  let totalRealized = 0;
  let predictedDays = 0;
  let zeroRealizedDays = 0;
  let firstPredictedIndex = null;
  for (let i = lookback; i < rows.length; i++) {
    // The lookback window plus the target day must be consecutive daily
    // candles. A gap anywhere in that span disqualifies the prediction
    // instead of silently treating distant candles as adjacent days.
    let consecutive = true;
    for (let j = i - lookback + 1; j <= i; j++) {
      if (rows[j].ts - rows[j - 1].ts !== DAY_MS) { consecutive = false; break; }
    }
    if (!consecutive) continue;
    const priorVolumes = rows.slice(i - lookback, i).map((r) => r.volume);
    const medianVolume = quantile(priorVolumes, 0.5);
    const priorDayVolume = rows[i - 1].volume;
    const predictedVolumes = {
      priorDay: priorDayVolume,
      priorMedian: medianVolume,
      priorQ1: quantile(priorVolumes, 0.25),
      minMedianPriorDay: Math.min(medianVolume, priorDayVolume)
    };
    const predicted = feeForVolume(medianVolume);
    const realized = feeForVolume(rows[i].volume);
    totalPredicted += predicted;
    totalRealized += realized;
    predictedDays += 1;
    if (firstPredictedIndex == null) firstPredictedIndex = i;
    if (realized === 0) zeroRealizedDays += 1;
    if (predicted * 0.5 <= realized) conservativeHits += 1;
    if (realized > 0) {
      errors.push(Math.abs(predicted - realized) / realized);
      biases.push((predicted - realized) / realized);
    }
    for (const key of estimatorKeys) {
      const run = estimatorRuns[key];
      const estimate = feeForVolume(predictedVolumes[key]);
      run.totalPredicted += estimate;
      if (estimate <= realized) run.atOrBelow += 1;
      if (estimate * 0.5 <= realized) run.halfAtOrBelow += 1;
      if (realized > 0) {
        run.errors.push(Math.abs(estimate - realized) / realized);
        run.biases.push((estimate - realized) / realized);
      }
    }
  }
  if (predictedDays < 7) return insufficient(`only ${predictedDays} predicted days have a consecutive ${lookback} day lookback window, need at least 7 (${missingDays} missing daily candles in the sample)`);
  const startClose = rows[firstPredictedIndex - 1].close;
  const endClose = rows.at(-1).close;
  const priceRatio = endClose / startClose;
  const il = impermanentLoss(priceRatio);
  const holdValue = position * (1 + priceRatio) / 2;
  const lpValue = position * Math.sqrt(priceRatio);
  const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;
  const estimators = Object.fromEntries(estimatorKeys.map((key) => {
    const run = estimatorRuns[key];
    return [key, {
      medianAbsPctError: run.errors.length ? round(quantile(run.errors, 0.5) * 100, 2) : null,
      meanBiasPct: run.biases.length ? round((run.biases.reduce((a, b) => a + b, 0) / run.biases.length) * 100, 2) : null,
      atOrBelowRate: round(run.atOrBelow / predictedDays, 4),
      halfAtOrBelowRate: round(run.halfAtOrBelow / predictedDays, 4),
      totalPredictedFeesUsd: round(run.totalPredicted, 2),
      totalRatio: totalRealized > 0 ? round(run.totalPredicted / totalRealized, 4) : null
    }];
  }));
  return {
    verdict: "limited walk forward fee check, not a profit backtest",
    reason: null,
    completedDays: rows.length,
    lookbackDays: lookback,
    predictedDays,
    missingDays,
    zeroRealizedDays,
    estimators,
    medianAbsPctError: errors.length ? round(quantile(errors, 0.5) * 100, 2) : null,
    meanBiasPct: biases.length ? round((biases.reduce((a, b) => a + b, 0) / biases.length) * 100, 2) : null,
    conservativeHitRate: round(conservativeHits / predictedDays, 4),
    totalPredictedFeesUsd: round(totalPredicted, 2),
    totalRealizedFeesUsd: round(totalRealized, 2),
    priceRatio: round(priceRatio, 6),
    impermanentLoss: il == null ? null : round(il, 6),
    netVsHoldUsd: round(lpValue + totalRealized - holdValue, 2),
    limits
  };
}
export function historicalValidationLine(validation) {
  if (!validation) return "Historical validation: unavailable.";
  if (validation.verdict === "insufficient history") {
    return `Historical validation: insufficient history (${validation.completedDays} completed days, ${validation.reason}). No backtest claim is made.`;
  }
  const est = validation.estimators;
  const estimatorText = est ? ` Estimator comparison on the same days, median absolute error and estimate at or below realized: prior day volume (24h fee APR proxy) ${est.priorDay.medianAbsPctError}% and ${Math.round(est.priorDay.atOrBelowRate * 100)}%, prior median ${est.priorMedian.medianAbsPctError}% and ${Math.round(est.priorMedian.atOrBelowRate * 100)}%, prior Q1 ${est.priorQ1.medianAbsPctError}% and ${Math.round(est.priorQ1.atOrBelowRate * 100)}%, lower of median and prior day (conservative fee APR analogue) ${est.minMedianPriorDay.medianAbsPctError}% and ${Math.round(est.minMedianPriorDay.atOrBelowRate * 100)}%.` : "";
  const gapText = validation.missingDays ? ` ${validation.missingDays} missing daily candles were excluded from prediction windows.` : "";
  const zeroText = validation.zeroRealizedDays ? ` ${validation.zeroRealizedDays} predicted days had zero realized volume and are excluded from percentage error and bias, which would otherwise divide by zero.` : "";
  return `Historical validation, limited walk forward fee check over ${validation.predictedDays} predicted days after ${validation.lookbackDays} lookback days: median absolute fee error ${validation.medianAbsPctError}%, mean bias ${validation.meanBiasPct}%, conservative estimate at or below realized on ${Math.round(validation.conservativeHitRate * 100)}% of days, model implied fees USD ${validation.totalRealizedFeesUsd} versus predicted USD ${validation.totalPredictedFeesUsd}, price ratio ${validation.priceRatio}, IL ${validation.impermanentLoss == null ? "n/a" : (validation.impermanentLoss * 100).toFixed(2) + "%"}, net versus hold USD ${validation.netVsHoldUsd}.${estimatorText}${gapText}${zeroText} Reserve held at current value, fee tier and active share assumed, range and rewards excluded. Not a profit backtest and not a forecast.`;
}
