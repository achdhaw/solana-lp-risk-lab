import test from "node:test";
import assert from "node:assert/strict";
import { impermanentLoss, estimateFeeApr, maxPositionByRisk, slippageEstimate, scenarioTable, riskVerdict, poolMetrics, rankPools, stressMoveForPool, breakevenDays, feeSensitivity, decisionVerdict, decisionSummary, scenariosToCsv } from "../src/core.js";

test("IL exact values",()=>{
  assert.equal(impermanentLoss(1),0);
  assert.ok(Math.abs(impermanentLoss(2)-(-0.0571909584))<1e-9);
  assert.ok(Math.abs(impermanentLoss(0.5)-(-0.0571909584))<1e-9);
  assert.equal(impermanentLoss(0),null);
});
test("fee APR uses volume fee reserve active share",()=>{
  assert.equal(estimateFeeApr({volume24h:100000,reserve:1000000,feeRate:0.0025,activeShare:1}),0.09125);
  assert.equal(estimateFeeApr({volume24h:100000,reserve:0,feeRate:0.0025}),null);
});
test("risk cap never exceeds capital and respects budget",()=>{
  const p=maxPositionByRisk({capital:1000,riskBudgetPct:1,stressMovePct:-30,ilAtStress:impermanentLoss(0.7)});
  assert.ok(p>0&&p<=1000);
  assert.ok(p*(0.15+Math.abs(impermanentLoss(0.7)))<=10.01);
});
test("slippage rises with trade size",()=>{
  assert.ok(slippageEstimate({tradeUsd:10000,reserveUsd:100000})>slippageEstimate({tradeUsd:100,reserveUsd:100000}));
});
test("scenario table includes stress upside and haircut",()=>{
  const rows=scenarioTable({position:100,feeApr:0.2,days:30});
  assert.equal(rows.length,8); assert.equal(rows[0].movePct,-50); assert.equal(rows.at(-1).movePct,100);
  const cut=scenarioTable({position:100,feeApr:0.2,days:30,volumeHaircut:0.5});
  assert.ok(Math.abs(cut[3].fees-rows[3].fees/2)<1e-9);
});
test("pool metrics and ranking prefer deep stable pools",()=>{
  const pools=[
    {attributes:{name:"Thin",reserve_in_usd:"10000",volume_usd:{h24:"100000"},price_change_percentage:{h24:"80"},transactions:{h24:{buys:1,sells:2}}}},
    {attributes:{name:"Deep",reserve_in_usd:"5000000",volume_usd:{h24:"1000000"},price_change_percentage:{h24:"2"},transactions:{h24:{buys:100,sells:90}},fdv_usd:"10000000"}}
  ];
  assert.equal(poolMetrics(pools[1]).txns24h,190);
  assert.equal(rankPools(pools)[0].pool.attributes.name,"Deep");
});
test("stress uses pool move when larger than SOL",()=>{
  assert.equal(stressMoveForPool({solChange7dPct:-4,poolChange24hPct:-20}),-40);
  assert.equal(stressMoveForPool({solChange7dPct:null,poolChange24hPct:null}),-30);
});
test("breakeven and fee sensitivity",()=>{
  assert.ok(breakevenDays({position:1000,feeApr:0.365,movePct:-30})>0);
  const s=feeSensitivity({position:1000,feeApr:0.365,days:10});
  assert.equal(s[0].fees,10); assert.equal(s[1].fees,5); assert.equal(s[2].fees,2.5);
});
test("verdicts are explicit",()=>{
  const flags=riskVerdict({reserve:10000,volume24h:100000,position:500,capital:1000,feeApr:3});
  assert.ok(flags.length>=3);
  assert.equal(decisionVerdict({flags,reserve:10000,feeApr:3,breakeven:10}).label,"Avoid for now");
  assert.equal(decisionVerdict({flags:[],reserve:1000000,feeApr:0.2,breakeven:30}).label,"Paper candidate");
});
test("summary and csv are exportable",()=>{
  const rows=scenarioTable({position:100,feeApr:0.2,days:30});
  assert.match(scenariosToCsv(rows),/move_pct/);
  assert.match(decisionSummary({poolName:"SOL / USDC",position:10,capital:1000,feeApr:0.2,stressMovePct:-30,verdict:{label:"Paper candidate",reason:"Pass."},fetchedAt:"2026-12-10"}),/Data powered by CoinGecko/);
});
import { realizedVolatilityPct, ohlcvSummary, feePresetForDex, tokenSafetyFlags } from "../src/core.js";
test("realized volatility and ohlcv summary",()=>{
  assert.ok(realizedVolatilityPct([[0,100],[1,110],[2,99],[3,108]])>0);
  const s=ohlcvSummary([[2,1,2,1,2,300],[1,1,2,1,1,100]]);
  assert.equal(s.avgDailyVolume,200); assert.equal(s.closeChangePct,100);
});
test("fee presets and token safety flags",()=>{
  assert.equal(feePresetForDex("Orca").known,true);
  assert.equal(feePresetForDex("UnknownDEX").known,false);
  assert.deepEqual(tokenSafetyFlags({mintAuthority:"x",freezeAuthority:null,topHolderShare:0.4}),["Mint authority active","Largest token account above 30% of supply"]);
});
test("verdict downgrades safety and null fee",()=>{
  assert.equal(decisionVerdict({flags:[],reserve:1e6,feeApr:null,breakeven:10}).label,"Wait and verify");
  assert.equal(decisionVerdict({flags:[],reserve:1e6,feeApr:0.2,breakeven:10,safetyFlags:["Mint authority active"]}).label,"Wait and verify");
  assert.equal(decisionVerdict({flags:[],reserve:1e6,feeApr:0.2,breakeven:10,stablePair:true}).label,"Wait and verify");
});
test("fee zero verdict waits",()=>{
  assert.equal(decisionVerdict({flags:[],reserve:1e6,feeApr:0,breakeven:null}).label,"Wait and verify");
});

test("ohlcv ascending order latest is last candle",()=>{
  const s=ohlcvSummary([[1,1,2,1,100,1000],[2,1,2,1,110,2000],[3,1,2,1,121,3000]]);
  assert.equal(s.latestVolume,3000); assert.equal(s.volumeTrendPct,200); assert.ok(Math.abs(s.closeChangePct-21)<1e-9); assert.equal(s.avg7dVolume,2000);
});

test("verdict downgrades young pool, fdv gap, imbalance, ohlcv drop",()=>{
  const ok={flags:[],reserve:1e6,feeApr:0.2,breakeven:10};
  assert.equal(decisionVerdict({...ok,ageHours:10}).label,"Wait and verify");
  assert.equal(decisionVerdict({...ok,fdvReserveRatio:25}).label,"Wait and verify");
  assert.equal(decisionVerdict({...ok,imbalanceRatio:0.8}).label,"Wait and verify");
  assert.equal(decisionVerdict({...ok,ohlcvVolumeTrendPct:-70}).label,"Wait and verify");
  assert.equal(decisionVerdict({...ok,ageHours:200,fdvReserveRatio:3,imbalanceRatio:0.1,ohlcvVolumeTrendPct:-10}).label,"Paper candidate");
});

test("csv carries pool metadata, verdict, timestamp, net vs capital, attribution",()=>{
  const rows=scenarioTable({position:1000,feeApr:0.5,days:30});
  const csv=scenariosToCsv(rows,{poolName:"STONK / SOL",verdict:{label:"Wait and verify"},fetchedAt:"2026-12-11T02:45:00.000Z"});
  assert.match(csv,/pool_name,verdict,fetched_at/);
  assert.match(csv,/STONK \/ SOL/);
  assert.match(csv,/net_vs_capital_usd/);
  assert.match(csv,/Data powered by CoinGecko/);
});
test("ohlcv summary median and 7v7 trend use averages",()=>{
  const rows=Array.from({length:14},(_,i)=>[i+1,1,2,1,100+i,i<7?100:200]);
  const s=ohlcvSummary(rows);
  assert.equal(s.volumeTrend7v7Pct,100);
  assert.ok(s.medianDailyVolume>=100);
});
test("core verdict downgrades concentrated and orderbook DEX pools",()=>{
  const base={flags:[],reserve:1000000,feeApr:0.5,breakeven:10};
  assert.equal(decisionVerdict({...base,dexName:"Orca"}).label,"Wait and verify");
  assert.equal(decisionVerdict({...base,dexName:"Phoenix"}).label,"Wait and verify");
  assert.equal(decisionVerdict({...base,dexName:"PumpSwap"}).label,"Paper candidate");
});

import { stressMoveDetail } from "../src/core.js";
test("ohlcv summary excludes the current partial daily candle",()=>{
  const day=86400;
  const start=Date.UTC(2026,11,1)/1000;
  const rows=Array.from({length:14},(_,i)=>[start+i*day,1,2,1,100+i,(i+1)*100]);
  // Current partial candle on 2026-12-15 with tiny volume and a wild close.
  rows.push([start+14*day,1,2,1,10000,1]);
  const now=Date.UTC(2026,11,15,12,0,0);
  const s=ohlcvSummary(rows,now);
  assert.equal(s.days,14);
  assert.equal(s.excludedPartialCandle,true);
  assert.equal(s.latestVolume,1400);
  assert.equal(s.avgDailyVolume,750);
  assert.equal(s.medianDailyVolume,750);
  assert.equal(s.volumeTrend7v7Pct,((1100)/(400)-1)*100);
  assert.ok(Math.abs(s.closeChangePct-13)<1e-9);
  assert.ok(s.closeVolatilityPct<5);
  // Only a partial candle means no completed summary yet.
  assert.equal(ohlcvSummary([[start+14*day,1,2,1,100,500]],now),null);
});
test("ohlcv median averages the two middle values for an even count",()=>{
  const s=ohlcvSummary([[1,1,2,1,100,400],[2,1,2,1,100,100],[3,1,2,1,100,300],[4,1,2,1,100,200]]);
  assert.equal(s.medianDailyVolume,250);
  const odd=ohlcvSummary([[1,1,2,1,100,400],[2,1,2,1,100,100],[3,1,2,1,100,300]]);
  assert.equal(odd.medianDailyVolume,300);
});
test("stress uses the larger of SOL and pool volatility and names the winner",()=>{
  const poolWins=stressMoveDetail({solChange7dPct:2,poolChange24hPct:3,realizedVolatilityPct:4,poolVolatilityPct:9});
  assert.equal(poolWins.volatilityPct,9);
  assert.equal(poolWins.volatilitySource,"pool OHLCV close volatility");
  assert.equal(poolWins.winningComponent,"volatilityPct");
  assert.match(poolWins.winningLabel,/pool OHLCV/);
  assert.ok(Math.abs(poolWins.stressMovePct-(-(9*Math.sqrt(7)*2)))<1e-9);
  assert.equal(stressMoveForPool({solChange7dPct:2,poolChange24hPct:3,realizedVolatilityPct:4,poolVolatilityPct:9}),poolWins.stressMovePct);
  const solWins=stressMoveDetail({solChange7dPct:2,poolChange24hPct:3,realizedVolatilityPct:8,poolVolatilityPct:5});
  assert.equal(solWins.volatilityPct,8);
  assert.equal(solWins.volatilitySource,"SOL 30d realized volatility");
  const poolMoveWins=stressMoveDetail({solChange7dPct:2,poolChange24hPct:25,realizedVolatilityPct:4,poolVolatilityPct:6});
  assert.equal(poolMoveWins.winningComponent,"pool24hPct");
  assert.equal(poolMoveWins.stressMovePct,-50);
});
test("exports name the stress winning component and both volatilities",()=>{
  const detail=stressMoveDetail({solChange7dPct:2,poolChange24hPct:3,realizedVolatilityPct:4,poolVolatilityPct:9});
  const summary=decisionSummary({poolName:"X / SOL",position:10,capital:1000,feeApr:0.2,stressMovePct:detail.stressMovePct,stressDetail:detail,verdict:{label:"Wait and verify",reason:"Check."},fetchedAt:"2026-12-11"});
  assert.match(summary,/Stress winning component:/);
  assert.match(summary,/pool OHLCV close volatility/);
  const csv=scenariosToCsv(scenarioTable({position:100,feeApr:0.2,days:30}),{stressDetail:detail,stressMovePct:detail.stressMovePct});
  assert.match(csv,/stress_winning_component,volatility_source,sol_volatility_pct,pool_volatility_pct/);
  assert.match(csv,/pool OHLCV close volatility/);
});
