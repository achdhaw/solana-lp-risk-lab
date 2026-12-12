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
  const start=Date.UTC(2026,11,1)/1000, day=86400;
  const s=ohlcvSummary([[start,1,2,1,100,1000],[start+day,1,2,1,110,2000],[start+2*day,1,2,1,121,3000]]);
  assert.equal(s.latestVolume,3000); assert.equal(s.volumeTrendPct,200); assert.ok(Math.abs(s.closeChangePct-21)<1e-9);
  // A 7 day average needs 7 consecutive completed days, 3 days stay null.
  assert.equal(s.avg7dVolume,null); assert.equal(s.missingDays,0);
  const week=ohlcvSummary(Array.from({length:7},(_,i)=>[start+i*day,1,2,1,100,(i+1)*1000]));
  assert.equal(week.avg7dVolume,4000);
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
  const start=Date.UTC(2026,10,1)/1000, day=86400;
  const rows=Array.from({length:14},(_,i)=>[start+i*day,1,2,1,100+i,i<7?100:200]);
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

import { concentratedScenario, concentratedImpermanentLoss, concentratedCapitalEfficiency, medianFeeAprComparison, exportReadiness, applyEnrichmentDowngrade, tokenSafetyDetail, TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from "../src/core.js";
test("concentrated IL is zero at entry and amplified versus full range in range",()=>{
  assert.ok(Math.abs(concentratedImpermanentLoss(1,25))<1e-12);
  const cl=concentratedImpermanentLoss(0.85,25);
  assert.ok(cl<impermanentLoss(0.85));
  assert.ok(Math.abs(cl-(-0.0272275184))<1e-9);
  assert.equal(concentratedImpermanentLoss(0.85,0),null);
  assert.equal(concentratedImpermanentLoss(0.85,100),null);
  assert.equal(concentratedImpermanentLoss(0,25),null);
});
test("concentrated IL out of range matches hand computed position values",()=>{
  // Range 0.75 to 1.25. Below range the position is all base token, above
  // range it is all quote token. Values computed by hand from the amounts.
  assert.ok(Math.abs(concentratedImpermanentLoss(0.5,25)-(-0.3031913880))<1e-9);
  assert.ok(Math.abs(concentratedImpermanentLoss(1.5,25)-(-0.1379423912))<1e-9);
});
test("capital efficiency rises as range narrows and scenario rows are complete",()=>{
  assert.ok(concentratedCapitalEfficiency(10)>concentratedCapitalEfficiency(25));
  assert.ok(concentratedCapitalEfficiency(25)>concentratedCapitalEfficiency(50));
  assert.ok(Math.abs(concentratedCapitalEfficiency(25)-8.3490781217)<1e-9);
  const s=concentratedScenario({position:1000,feeApr:0.5,days:30,rangePct:25,stressMovePct:-30});
  assert.equal(s.rows.length,8);
  assert.equal(s.rows.find(r=>r.movePct===0).neededFeeApr,0);
  assert.equal(s.rows.find(r=>r.movePct===-15).inRange,true);
  assert.equal(s.rows.find(r=>r.movePct===-30).inRange,false);
  assert.equal(s.stressInRange,false);
  assert.ok(s.rows.find(r=>r.movePct===-15).neededFeeApr>0);
  assert.equal(concentratedScenario({position:0,feeApr:0.5,days:30,rangePct:25}),null);
});
test("median fee APR comparison flags 24h spike only with enough completed days",()=>{
  const spike=medianFeeAprComparison({medianDailyVolume:100000,volume24h:1000000,reserve:1000000,feeRate:0.0025,activeShare:0.7,completedDays:14});
  assert.equal(spike.spike,true);
  assert.ok(Math.abs(spike.ratio-0.1)<1e-12);
  assert.equal(spike.conservativeFeeApr,spike.medianFeeApr);
  const short=medianFeeAprComparison({medianDailyVolume:100000,volume24h:1000000,reserve:1000000,feeRate:0.0025,activeShare:0.7,completedDays:3});
  assert.equal(short.spike,false);
  const calm=medianFeeAprComparison({medianDailyVolume:900000,volume24h:1000000,reserve:1000000,feeRate:0.0025,activeShare:0.7,completedDays:14});
  assert.equal(calm.spike,false);
  assert.equal(medianFeeAprComparison({medianDailyVolume:null,volume24h:1000,reserve:1000,feeRate:0.0025}).medianFeeApr,null);
});
test("export stays locked until enrichment finishes",()=>{
  assert.equal(exportReadiness(null).ready,false);
  assert.equal(exportReadiness({enrichmentPending:true}).ready,false);
  assert.match(exportReadiness({enrichmentPending:true}).reason,/Enrichment pending/);
  assert.equal(exportReadiness({enrichmentPending:false}).ready,true);
});
test("enrichment downgrade never softens Avoid for now",()=>{
  const avoid={label:"Avoid for now",reason:"Thin."};
  assert.equal(applyEnrichmentDowngrade(avoid,["Safety flag."]),avoid);
  assert.equal(applyEnrichmentDowngrade({label:"Paper candidate",reason:"Pass."},["Safety flag."]).label,"Wait and verify");
  const paper={label:"Paper candidate",reason:"Pass."};
  assert.equal(applyEnrichmentDowngrade(paper,[]),paper);
});
test("token safety detail reads program, extensions, and concentration",()=>{
  const detail=tokenSafetyDetail({
    accountValue:{owner:TOKEN_2022_PROGRAM_ID,data:{parsed:{info:{mintAuthority:null,freezeAuthority:null,decimals:6,extensions:[
      {extension:"permanentDelegate",state:{delegate:"SomeDelegate111111111111111111111111111111"}},
      {extension:"transferFeeConfig",state:{}},
      {extension:"defaultAccountState",state:{accountState:"initialized"}}
    ]}}}},
    largestAccounts:[{uiAmount:40},{uiAmount:20},{uiAmount:5},{uiAmount:5},{uiAmount:5},{uiAmount:1}],
    supplyUiAmount:100
  });
  assert.equal(detail.programLabel,"Token-2022");
  assert.equal(detail.topHolderShare,0.4);
  assert.equal(detail.top5Share,0.75);
  assert.ok(detail.flags.includes("Token-2022 permanent delegate set"));
  assert.ok(detail.flags.includes("Token-2022 transfer fee extension present"));
  assert.ok(detail.flags.some(f=>f.includes("Largest 5")));
  assert.ok(!detail.flags.some(f=>f.includes("default account state")));
});
test("token safety detail classic token clean and unknown program flagged",()=>{
  const clean=tokenSafetyDetail({
    accountValue:{owner:TOKEN_PROGRAM_ID,data:{parsed:{info:{mintAuthority:null,freezeAuthority:null,decimals:9}}}},
    largestAccounts:[{uiAmount:10},{uiAmount:5}],supplyUiAmount:100
  });
  assert.equal(clean.programLabel,"SPL Token");
  assert.deepEqual(clean.flags,[]);
  const unknown=tokenSafetyDetail({
    accountValue:{owner:"UnknownProgram1111111111111111111111111111",data:{parsed:{info:{}}}},
    largestAccounts:[],supplyUiAmount:100
  });
  assert.ok(unknown.flags.some(f=>f.includes("unrecognized")));
  assert.equal(unknown.topHolderShare,null);
  assert.equal(tokenSafetyDetail({}).parsed,false);
});
test("summary and csv carry median fee and concentrated range fields",()=>{
  const medianFee=medianFeeAprComparison({medianDailyVolume:100000,volume24h:1000000,reserve:1000000,feeRate:0.0025,activeShare:0.7,completedDays:14});
  const concentrated=concentratedScenario({position:1000,feeApr:0.5,days:30,rangePct:25,stressMovePct:-30});
  const summary=decisionSummary({poolName:"X / SOL",position:10,capital:1000,feeApr:0.5,stressMovePct:-30,verdict:{label:"Wait and verify",reason:"Check."},fetchedAt:"2026-12-11",medianFee,concentrated});
  assert.match(summary,/Median OHLCV fee APR check/);
  assert.match(summary,/Concentrated range scenario at plus or minus 25%/);
  const csv=scenariosToCsv(scenarioTable({position:100,feeApr:0.2,days:30}),{medianFee,concentrated});
  assert.match(csv,/median_daily_volume_usd,median_fee_apr,completed_ohlcv_days,median_fee_apr_q1,median_fee_apr_q3,conservative_fee_apr,cl_range_pct,cl_range_down_pct,cl_range_up_pct,cl_il_at_stress/);
});

import { concentratedValues, quantile, parseUiAmount } from "../src/core.js";
test("asymmetric concentrated range matches hand computed values",()=>{
  // Minus 10% to plus 50%: lower 0.9, upper 1.5.
  assert.ok(Math.abs(concentratedCapitalEfficiency(10,50)-8.5171576920)<1e-9);
  assert.ok(Math.abs(concentratedImpermanentLoss(1,10,50))<1e-12);
  assert.ok(Math.abs(concentratedImpermanentLoss(0.8,10,50)-(-0.0405950035))<1e-9);
  assert.ok(Math.abs(concentratedImpermanentLoss(1.3,10,50)-(-0.0677858077))<1e-9);
  assert.ok(Math.abs(concentratedImpermanentLoss(2,10,50)-(-0.3400764077))<1e-9);
  const s=concentratedScenario({position:1000,feeApr:0.5,days:30,rangeDownPct:10,rangeUpPct:50,stressMovePct:-30});
  assert.equal(s.rangeDownPct,10); assert.equal(s.rangeUpPct,50);
  assert.equal(s.rows.find(r=>r.movePct===-15).inRange,false);
  assert.equal(s.rows.find(r=>r.movePct===30).inRange,true);
  assert.equal(s.rows.find(r=>r.movePct===50).inRange,false);
  assert.equal(concentratedValues(1,10,301),null);
  assert.equal(concentratedValues(1,91,50),null);
});
test("ohlcv quartiles and median fee APR band",()=>{
  assert.equal(quantile([100,200,300,400],0.25),175);
  assert.equal(quantile([100,200,300,400],0.5),250);
  assert.equal(quantile([100,200,300,400],0.75),325);
  const rows=Array.from({length:14},(_,i)=>[i+1,1,2,1,100,(i+1)*100000]);
  const s=ohlcvSummary(rows);
  assert.equal(s.volumeQ1,425000); assert.equal(s.medianDailyVolume,750000); assert.equal(s.volumeQ3,1075000);
  const band=medianFeeAprComparison({medianDailyVolume:s.medianDailyVolume,volumeQ1:s.volumeQ1,volumeQ3:s.volumeQ3,volume24h:750000,reserve:1000000,feeRate:0.0025,activeShare:0.7,completedDays:14});
  assert.ok(band.feeAprQ1<band.medianFeeApr&&band.medianFeeApr<band.feeAprQ3);
  assert.equal(band.spike,false);
});
test("missing pool data stays null instead of becoming zero",()=>{
  const m=poolMetrics({attributes:{name:"X",reserve_in_usd:"1000000"}});
  assert.equal(m.volume24h,null); assert.equal(m.change24h,null); assert.equal(m.turnover,null); assert.equal(m.feeApr,null);
  assert.deepEqual(riskVerdict({reserve:1000000,volume24h:null,position:10,capital:1000,feeApr:null}),[]);
  const rows=scenarioTable({position:100,feeApr:null,days:30});
  assert.equal(rows.length,8); assert.equal(rows[3].fees,null); assert.equal(rows[3].netVsHold,0);
  assert.equal(feeSensitivity({position:100,feeApr:null,days:30})[0].fees,null);
  const summary=decisionSummary({poolName:"X / SOL",position:10,capital:1000,feeApr:null,stressMovePct:-30,verdict:{label:"Wait and verify",reason:"Check."},fetchedAt:"2026-12-11",sourceStatus:"live, live",dataMode:"public, no key"});
  assert.match(summary,/Estimated fee APR: n\/a/);
  assert.match(summary,/Source status: live, live/);
});
test("verdict Avoid wins over concentrated DEX and safety Wait",()=>{
  assert.equal(decisionVerdict({flags:[],reserve:10000,feeApr:0.5,breakeven:10,dexName:"Orca"}).label,"Avoid for now");
  assert.equal(decisionVerdict({flags:["a","b","c"],reserve:1000000,feeApr:0.5,breakeven:10,safetyFlags:["Mint authority active"]}).label,"Avoid for now");
  assert.equal(decisionVerdict({flags:[],reserve:1000000,feeApr:0.5,breakeven:10,dexName:"NewDEX",feeTierKnown:false}).label,"Wait and verify");
  assert.equal(decisionVerdict({flags:[],reserve:1000000,feeApr:0.5,breakeven:10,dexName:"PumpSwap",feeTierKnown:true}).label,"Paper candidate");
});
test("ohlcv dedupes timestamps and drops invalid rows",()=>{
  const s=ohlcvSummary([[1,1,2,1,100,1000],[2,1,2,1,110,2000],[2,1,2,1,120,2500],[3,1,2,1,0,9999],[4,1,2,1,130,-5],[5,1,2,1,140,3000]]);
  assert.equal(s.days,3); assert.equal(s.latestVolume,3000); assert.equal(s.medianDailyVolume,2500);
  assert.ok(Math.abs(s.closeChangePct-40)<1e-9);
});
test("realized volatility sorts and dedupes timestamped prices",()=>{
  const ordered=realizedVolatilityPct([[1,100],[2,110],[3,99],[4,108]]);
  const shuffled=realizedVolatilityPct([[3,99],[1,100],[4,108],[2,105],[2,110]]);
  assert.ok(Math.abs(ordered-shuffled)<1e-12);
});
test("token safety parses uiAmount fallbacks and new extension flags",()=>{
  assert.equal(parseUiAmount({uiAmount:null,uiAmountString:"123.5",amount:"123500000",decimals:6}),123.5);
  assert.equal(parseUiAmount({uiAmount:null,amount:"2500000",decimals:6}),2.5);
  assert.equal(parseUiAmount(null),null);
  const detail=tokenSafetyDetail({
    accountValue:{owner:TOKEN_2022_PROGRAM_ID,data:{parsed:{info:{mintAuthority:null,freezeAuthority:null,isInitialized:true,extensions:[
      {extension:"pausableConfig",state:{authority:"SomeAuthority11111111111111111111111111111"}},
      {extension:"scaledUiAmountConfig",state:{}},
      {extension:"confidentialTransferMint",state:{}}
    ]}}}},
    largestAccounts:[{uiAmount:null,uiAmountString:"30"},{amount:"20000000",decimals:6},{uiAmount:15},{uiAmount:10},{uiAmount:10}],
    supplyUiAmount:{uiAmount:null,uiAmountString:"100",amount:"100000000",decimals:6}
  });
  assert.equal(detail.supplyUiAmount,100);
  assert.equal(detail.topHolderShare,0.3);
  assert.equal(detail.top10Share,0.85);
  assert.equal(detail.decimals,null);
  assert.ok(detail.flags.some(f=>f.includes("pausable")));
  assert.ok(detail.flags.some(f=>f.includes("scaled UI amount")));
  assert.ok(detail.flags.some(f=>f.includes("confidential transfer")));
  assert.ok(detail.flags.some(f=>f.includes("Largest 10")));
});
test("csv carries quartile band and asymmetric range, tab injection guarded",()=>{
  const medianFee=medianFeeAprComparison({medianDailyVolume:750000,volumeQ1:425000,volumeQ3:1075000,volume24h:750000,reserve:1000000,feeRate:0.0025,activeShare:0.7,completedDays:14});
  const concentrated=concentratedScenario({position:1000,feeApr:0.5,days:30,rangeDownPct:10,rangeUpPct:50,stressMovePct:-30});
  const csv=scenariosToCsv(scenarioTable({position:100,feeApr:0.2,days:30}),{poolName:"\t=cmd",medianFee,concentrated});
  assert.match(csv,/median_fee_apr_q1,median_fee_apr_q3,conservative_fee_apr,cl_range_pct,cl_range_down_pct,cl_range_up_pct,cl_il_at_stress/);
  assert.match(csv,/"'\t=cmd"/);
  const summary=decisionSummary({poolName:"X / SOL",position:10,capital:1000,feeApr:0.5,stressMovePct:-30,verdict:{label:"Wait and verify",reason:"Check."},fetchedAt:"2026-12-11",medianFee,concentrated,conservativeBreakevenDays:42.5});
  assert.match(summary,/Concentrated range scenario at minus 10% to plus 50%/);
  assert.match(summary,/Q1 .* to Q3/);
  assert.match(summary,/Conservative breakeven.*42\.5 days/);
});
test("token program ids match canonical Solana program addresses",()=>{
  // Literal strings on purpose: a wrong constant once flagged every SPL
  // Token mint as unrecognized, caught by live RPC check on 2026-12-11.
  assert.equal(TOKEN_PROGRAM_ID,"TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
  assert.equal(TOKEN_2022_PROGRAM_ID,"TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
  const detail=tokenSafetyDetail({
    accountValue:{owner:"TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",data:{parsed:{info:{mintAuthority:null,freezeAuthority:null,decimals:6,isInitialized:true}}}},
    largestAccounts:[{uiAmount:10}],supplyUiAmount:100
  });
  assert.equal(detail.programLabel,"SPL Token");
  assert.deepEqual(detail.flags,[]);
});
test("fee guards reject invalid moves and negative fee inputs instead of zero filling",()=>{
  assert.equal(breakevenDays({position:1000,feeApr:0.5,movePct:-100}),null);
  assert.equal(breakevenDays({position:1000,feeApr:0.5,movePct:-150}),null);
  assert.equal(breakevenDays({position:1000,feeApr:0.5,movePct:NaN}),null);
  assert.equal(feeSensitivity({position:-1000,feeApr:0.5,days:30})[0].fees,null);
  assert.equal(feeSensitivity({position:1000,feeApr:-0.5,days:30})[0].fees,null);
  assert.equal(scenarioTable({position:1000,feeApr:-0.5,days:30})[3].fees,null);
  assert.equal(maxPositionByRisk({capital:10000,riskBudgetPct:2,stressMovePct:-30,ilAtStress:null}),null);
  assert.equal(maxPositionByRisk({capital:10000,riskBudgetPct:150,stressMovePct:-30,ilAtStress:-0.02}),null);
  assert.equal(estimateFeeApr({volume24h:true,reserve:1000000,feeRate:0.0025}),null);
});
test("ohlcv gap is disclosed and breaks consecutive window statistics",()=>{
  const start=Date.UTC(2026,10,1)/1000, day=86400;
  const rows=Array.from({length:14},(_,i)=>[start+(i<7?i:i+3)*day,1,2,1,100,i<7?100:200]);
  const s=ohlcvSummary(rows,(start+30*day)*1000);
  assert.equal(s.missingDays,3);
  assert.equal(s.volumeTrend7v7Pct,null);
  assert.equal(s.avg7dVolume,200);
  assert.equal(s.medianDailyVolume,150);
});
