export function impermanentLoss(priceRatio) {
  if (!Number.isFinite(priceRatio) || priceRatio <= 0) return null;
  return (2 * Math.sqrt(priceRatio)) / (1 + priceRatio) - 1;
}

export function estimateFeeApr({ volume24h, reserve, feeRate, activeShare = 1 }) {
  const values = [volume24h, reserve, feeRate, activeShare].map(Number);
  if (!values.every(Number.isFinite) || reserve <= 0 || volume24h < 0 || feeRate < 0 || activeShare <= 0 || activeShare > 1) return null;
  return (volume24h * feeRate * 365 * activeShare) / reserve;
}

export function maxPositionByRisk({ capital, riskBudgetPct, stressMovePct, ilAtStress }) {
  const values = [capital, riskBudgetPct, stressMovePct, ilAtStress].map(Number);
  if (!values.every(Number.isFinite) || capital <= 0 || riskBudgetPct <= 0) return null;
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
  if (![position, feeApr, days].every(Number.isFinite) || position < 0 || days < 0) return [];
  const haircut = Math.min(0.95, Math.max(0, Number(volumeHaircut) || 0));
  return [-50, -30, -15, 0, 15, 30, 50, 100].map((movePct) => {
    const ratio = 1 + movePct / 100;
    const il = impermanentLoss(ratio);
    const holdValue = position * (0.5 + 0.5 * ratio);
    const lpValue = holdValue * (1 + il);
    const volumeFactor = 1 / (1 + Math.abs(movePct) / 100); const fees = position * feeApr * (1 - haircut) * volumeFactor * days / 365;
    return { movePct, il, holdValue, lpValue, fees, volumeFactor, netVsHold: lpValue + fees - holdValue, netVsCapital: lpValue + fees - position };
  });
}

export function poolMetrics(pool, feeRate = 0.0025, activeShare = 0.7) {
  const a = pool?.attributes || {};
  const reserve = Number(a.reserve_in_usd);
  const volume24h = Number(a.volume_usd?.h24);
  const change24h = Number(a.price_change_percentage?.h24);
  const txns24h = Number(a.transactions?.h24?.buys || 0) + Number(a.transactions?.h24?.sells || 0);
  const feeApr = estimateFeeApr({ volume24h, reserve, feeRate, activeShare });
  return {
    reserve: Number.isFinite(reserve) ? reserve : null,
    volume24h: Number.isFinite(volume24h) ? volume24h : null,
    turnover: reserve > 0 && Number.isFinite(volume24h) ? volume24h / reserve : null,
    change24h: Number.isFinite(change24h) ? change24h : null,
    txns24h,
    fdv: Number(a.fdv_usd) || null,
    marketCap: Number(a.market_cap_usd) || null,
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

export function stressMoveForPool({ solChange7dPct, poolChange24hPct, realizedVolatilityPct }) {
  const sol = solChange7dPct == null ? NaN : Math.abs(Number(solChange7dPct));
  const pool = poolChange24hPct == null ? NaN : Math.abs(Number(poolChange24hPct));
  const base = Number.isFinite(sol) ? sol * 1.5 : 30;
  const poolStress = Number.isFinite(pool) ? pool * 2 : 0;
  const volStress = Number.isFinite(Number(realizedVolatilityPct)) ? Number(realizedVolatilityPct) * Math.sqrt(7) * 2 : 0;
  return -Math.min(80, Math.max(15, base, poolStress, volStress));
}

export function breakevenDays({ position, feeApr, movePct = -30, volumeHaircut = 0.5 }) {
  if (![position, feeApr].every(Number.isFinite) || position <= 0 || feeApr <= 0) return null;
  const ratio = 1 + movePct / 100;
  const il = Math.abs(impermanentLoss(ratio));
  const holdValue = position * (0.5 + 0.5 * ratio);
  const lossVsHold = holdValue * il;
  const dailyFees = position * feeApr * (1 - Math.min(0.95, Math.max(0, Number(volumeHaircut) || 0))) / 365;
  return dailyFees > 0 ? lossVsHold / dailyFees : null;
}

export function feeSensitivity({ position, feeApr, days }) {
  return [0, 0.5, 0.75].map((haircut) => ({
    haircut,
    fees: position * feeApr * (1 - haircut) * days / 365
  }));
}

export function riskVerdict({ reserve, volume24h, position, capital, feeApr }) {
  const flags = [];
  if (!Number.isFinite(reserve) || reserve < 100000) flags.push("Reserve below USD 100,000");
  if (reserve > 0 && volume24h / reserve > 5) flags.push("Volume is more than 5x reserve, fee estimate may be unstable");
  if (capital > 0 && position / capital > 0.2) flags.push("Position exceeds 20% of capital");
  if (feeApr > 2) flags.push("Fee APR above 200% is likely temporary");
  if (feeApr < 0.05) flags.push("Fee APR below 5% may not compensate IL and costs");
  return flags;
}

export function decisionVerdict({ flags = [], reserve, feeApr, breakeven, safetyFlags = [], safetyUnavailable = false, stablePair = false, ageHours = null, fdvReserveRatio = null, imbalanceRatio = null, ohlcvVolumeTrendPct = null, dexName = "" }) {
  if (/orca|meteora|raydium/i.test(dexName)) return { label: "Wait and verify", reason: "This DEX commonly uses concentrated liquidity. The 50/50 full range model cannot confirm range, bin, or in-range share from the public payload." };
  if (/phoenix/i.test(dexName)) return { label: "Wait and verify", reason: "Phoenix is an orderbook venue, so the 50/50 AMM impermanent loss model does not fit this pool." };
  if (!Number.isFinite(feeApr) || feeApr <= 0) return { label: "Wait and verify", reason: "Fee APR is zero or could not be modeled from live pool data." };
  if (!Number.isFinite(reserve) || reserve < 50000) return { label: "Avoid for now", reason: "Reserve is too thin for a reliable paper sizing decision." };
  if (safetyFlags.length) return { label: "Wait and verify", reason: `Token safety flags from Solana RPC: ${safetyFlags.join(", ")}.` };
  if (safetyUnavailable) return { label: "Wait and verify", reason: "Solana RPC token safety data is unavailable, so authority and holder concentration are unverified." };
  if (stablePair) return { label: "Wait and verify", reason: "Stable pair detected. The volatile 50/50 IL model does not fit stable pool risk." };
  if (flags.length >= 3) return { label: "Avoid for now", reason: "Multiple risk flags are active at the same time." };
  if (feeApr > 2 || flags.length >= 2) return { label: "Wait and verify", reason: "Fee or turnover assumptions look unstable. Recheck live pool data before any separate wallet action." };
  if (Number.isFinite(ageHours) && ageHours < 48) return { label: "Wait and verify", reason: "Pool is under 48 hours old. Fee and volume history is too short to trust." };
  if (Number.isFinite(fdvReserveRatio) && fdvReserveRatio > 20) return { label: "Wait and verify", reason: "FDV is more than 20x pool reserve. Valuation is far ahead of onchain liquidity." };
  if (Number.isFinite(imbalanceRatio) && imbalanceRatio > 0.6) return { label: "Wait and verify", reason: "Buy and sell counts are heavily imbalanced in the last 24 hours." };
  if (Number.isFinite(ohlcvVolumeTrendPct) && ohlcvVolumeTrendPct < -60) return { label: "Wait and verify", reason: "Pool OHLCV volume has fallen more than 60% across the sampled window." };
  if (Number.isFinite(breakeven) && breakeven > 180) return { label: "Wait and verify", reason: "Modeled fees need more than 180 days to offset a minus 30% IL scenario." };
  return { label: "Paper candidate", reason: "Risk cap, reserve, and fee assumptions pass the basic screen. This is not a trade recommendation." };
}

export function decisionSummary({ poolName, position, capital, feeApr, stressMovePct, verdict, fetchedAt }) {
  return [
    `Solana LP Risk Lab decision log, ${fetchedAt}`,
    `Pool: ${poolName || "Unavailable"}`,
    `Maximum paper position: USD ${Number(position || 0).toFixed(2)} of USD ${Number(capital || 0).toFixed(2)} capital.`,
    `Estimated fee APR: ${(Number(feeApr || 0) * 100).toFixed(2)}%, scenario only, not a forecast.`,
    `Stress move used for sizing: ${Number(stressMovePct || 0).toFixed(1)}%.`,
    `Verdict: ${verdict?.label || "Unavailable"}. ${verdict?.reason || ""}`,
    "Data powered by CoinGecko. On-chain data powered by GeckoTerminal. Paper only, no wallet or transaction."
  ].join("\n");
}

export function scenariosToCsv(rows, meta = {}) {
  const esc = (v) => { const text = String(v ?? ""); const safe = /^[=+\-@]/.test(text) ? "'" + text : text; return `"${safe.replace(/"/g, '""')}"`; };
  const head = ["pool_name","verdict","fetched_at","capital_usd","position_usd","fee_apr","stress_move_pct","horizon_days","move_pct","impermanent_loss","hold_value_usd","lp_value_usd","fees_usd","net_vs_hold_usd","net_vs_capital_usd","attribution"];
  const lines = (rows || []).map((r) => [meta.poolName || "", meta.verdict?.label || meta.verdict || "", meta.fetchedAt || "", meta.capital ?? "", meta.position ?? "", meta.feeApr ?? "", meta.stressMovePct ?? "", meta.days ?? "", r.movePct, r.il, r.holdValue, r.lpValue, r.fees, r.netVsHold, r.netVsCapital, "Data powered by CoinGecko. On-chain data powered by GeckoTerminal."].map(esc).join(","));
  return [head.join(","), ...lines].join("\n");
}

export function realizedVolatilityPct(prices) {
  const values = (prices || []).map((row) => Array.isArray(row) ? Number(row[1]) : Number(row)).filter((v) => Number.isFinite(v) && v > 0);
  if (values.length < 3) return null;
  const returns = [];
  for (let i = 1; i < values.length; i++) returns.push(Math.log(values[i] / values[i-1]));
  const mean = returns.reduce((a,b)=>a+b,0) / returns.length;
  const variance = returns.reduce((a,b)=>a+(b-mean)**2,0) / Math.max(1, returns.length - 1);
  return Math.sqrt(variance) * 100;
}
export function ohlcvSummary(list) {
  const rows = (list || []).filter((r) => Array.isArray(r) && r.length >= 6).sort((a, b) => Number(a[0]) - Number(b[0]));
  if (!rows.length) return null;
  const volumes = rows.map((r) => Number(r[5])).filter(Number.isFinite);
  const closes = rows.map((r) => Number(r[4])).filter((v) => Number.isFinite(v) && v > 0);
  return {
    days: rows.length,
    avgDailyVolume: volumes.reduce((a,b)=>a+b,0) / Math.max(1, volumes.length),
    avg7dVolume: volumes.slice(-7).reduce((a,b)=>a+b,0) / Math.max(1, volumes.slice(-7).length),
    latestVolume: volumes.at(-1) ?? null,
    volumeTrendPct: volumes.length > 1 && volumes[0] > 0 ? (volumes.at(-1) / volumes[0] - 1) * 100 : null,
    medianDailyVolume: volumes.length ? [...volumes].sort((a, b) => a - b)[Math.floor(volumes.length / 2)] : null,
    volumeTrend7v7Pct: (() => { const last7 = volumes.slice(-7); const prev7 = volumes.slice(-14, -7); if (!last7.length || !prev7.length) return null; const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length; return avg(prev7) > 0 ? (avg(last7) / avg(prev7) - 1) * 100 : null; })(),
    closeChangePct: closes.length > 1 ? (closes.at(-1) / closes[0] - 1) * 100 : null,
    closeVolatilityPct: realizedVolatilityPct(closes)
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
