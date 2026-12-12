import { estimateFeeApr, impermanentLoss, maxPositionByRisk, scenarioTable, slippageEstimate, riskVerdict, poolMetrics, rankPools, stressMoveDetail, breakevenDays, feeSensitivity, decisionVerdict, decisionSummary, scenariosToCsv, realizedVolatilityPct, ohlcvSummary, feePresetForDex, tokenSafetyFlags, concentratedScenario, medianFeeAprComparison, exportReadiness, applyEnrichmentDowngrade, tokenSafetyDetail, historicalLpValidation, historicalValidationLine } from "./core.js";
import { coinGeckoRequest, onchainRequest, dataModeLabel } from "./api.js";
let userKey=""; const apiMode=()=>userKey?"pro":"public";
const $=(id)=>document.getElementById(id);
const money=(v)=>v!=null&&Number.isFinite(Number(v))?`USD ${Number(v).toLocaleString("en-US",{maximumFractionDigits:2})}`:"n/a";
const pct=(v)=>v!=null&&Number.isFinite(Number(v))?`${(Number(v)*100).toFixed(2)}%`:"n/a";
const esc=(v)=>String(v??"").replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let pools=[],ranked=[],fetchedAt="",solMarket=null,lastDecision=null,tokenById={},dexById={},enrichSeq=0,enrichCache=new Map(),solRealizedVol=null,poolVolatility=null,poolVolatilityFor=null;
async function getJson(url,headers={}){
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),12000);
  try{const r=await fetch(url,{headers,signal:controller.signal}); if(!r.ok) throw new Error(`${r.status} from ${new URL(url).hostname}`); return await r.json();}
  finally{clearTimeout(timer);}
}
let sourceNotes="";
async function loadSource(key,url,headers,validate=()=>true){
  try{const data=await getJson(url,headers); if(!validate(data)) throw new Error("malformed payload from "+new URL(url).hostname); try{localStorage.setItem(key,JSON.stringify({fetchedAt,data}));}catch{} return {data,stale:false,error:null};}
  catch(error){try{const c=JSON.parse(localStorage.getItem(key)||"null"); if(c?.data&&validate(c.data)&&Date.now()-Date.parse(c.fetchedAt)<6*3600*1000) return {data:c.data,stale:true,cachedAt:c.fetchedAt,error:error.message};}catch{}
    return {data:null,stale:false,error:error.message};}
}
function download(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);}
function setExportLock(){const r=exportReadiness(lastDecision); for(const id of ["copyLog","exportJson","exportCsv"]) $(id).disabled=!r.ready; $("exportStatus").textContent=r.reason; return r;}
function selectedPool(){const v=$("pool").value; return v===""?null:pools[Number(v)];}
const isBase58=(v)=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(v||""));
function setVerdict(v){const el=$("verdict"); el.className="verdict "+(v.label==="Paper candidate"?"paper":v.label==="Avoid for now"?"avoid":"wait"); el.innerHTML=`<strong>${esc(v.label)}</strong><span>${esc(v.reason)}</span>`;}
function applyFeePreset(){const pool=selectedPool(); const dex=dexById[pool?.relationships?.dex?.data?.id]||""; const preset=feePresetForDex(dex);  $("fee").value=preset.feeRatePct; return preset;}
function inputs(){
  const capital=Math.max(1,Number($("capital").value)||1);
  const riskBudgetPct=Math.min(20,Math.max(0.1,Number($("risk").value)||0.1));
  const feeRate=Math.min(10,Math.max(0,Number($("fee").value)||0))/100;
  const activeShare=Math.min(100,Math.max(1,Number($("active").value)||1))/100;
  const days=Math.min(365,Math.max(1,Number($("days").value)||1));
  const rangeDownPct=Math.min(90,Math.max(1,Number($("rangeDown").value)||25));
  const rangeUpPct=Math.min(300,Math.max(1,Number($("rangeUp").value)||25));
  const clamped=[];
  const check=(id,label,value,shown)=>{const raw=Number($(id).value);const bad=!Number.isFinite(raw)||Math.abs(raw-shown)>1e-9;$(id).setAttribute("aria-invalid",bad?"true":"false");if(bad)clamped.push(`${label} set to ${shown}`);};
  check("capital","Capital USD",capital,capital);check("risk","Risk budget %",riskBudgetPct,riskBudgetPct);
  check("fee","Fee rate %",feeRate*100,feeRate*100);check("active","Active range share %",activeShare*100,activeShare*100);
  check("days","Horizon days",days,days);check("rangeDown","Range down %",rangeDownPct,rangeDownPct);check("rangeUp","Range up %",rangeUpPct,rangeUpPct);
  $("inputNote").textContent=clamped.length?`Input adjusted to the supported range: ${clamped.join("; ")}.`:"";
  $("capital").value=capital;$("risk").value=riskBudgetPct;$("fee").value=feeRate*100;$("active").value=activeShare*100;$("days").value=days;$("rangeDown").value=rangeDownPct;$("rangeUp").value=rangeUpPct;
  return {capital,riskBudgetPct,feeRate,activeShare,days,rangeDownPct,rangeUpPct};
}
function renderPoolOptions(){
  const q=$("poolSearch").value.trim().toLowerCase();
  const visible=pools.map((pool,index)=>({pool,index})).filter(({pool})=>{
    const a=pool.attributes||{}; const dex=dexById[pool.relationships?.dex?.data?.id]||"";
    return !q||`${a.name||""} ${dex}`.toLowerCase().includes(q);
  });
  const previous=$("pool").value;
  $("pool").innerHTML=visible.map(({pool,index})=>`<option value="${index}">${esc(String(pool.attributes?.name||"Unnamed pool").replace(/\s+/g," "))} | reserve ${money(pool.attributes?.reserve_in_usd)}</option>`).join("");
  if(visible.some(({index})=>String(index)===previous)) $("pool").value=previous;
  else if(visible.length) $("pool").value=String(visible[0].index);
}
function renderCompare(feeRate,activeShare){
  ranked=rankPools(pools,(pool,dex,preset)=>preset.known?preset.feeRatePct/100:feeRate,activeShare,dexById);
  $("compare").innerHTML=ranked.slice(0,12).map(({pool,metrics,qualityScore,qualityBreakdown,effectiveFeeRate})=>{
    const a=pool.attributes||{}; const dex=dexById[pool.relationships?.dex?.data?.id]||"Solana DEX";
    return `<tr><th scope="row"><strong>${esc(String(a.name||"Unnamed pool").replace(/\s+/g," "))}</strong></th><td>${esc(dex)}</td><td>${qualityScore}<br><small>Base ${qualityBreakdown.base} + L ${qualityBreakdown.liquidity} + A ${qualityBreakdown.activity} + S ${qualityBreakdown.stability} - penalties ${qualityBreakdown.fdvPenalty+qualityBreakdown.agePenalty+qualityBreakdown.imbalancePenalty}</small></td><td>${money(metrics.reserve)}</td><td>${metrics.turnover==null?"n/a":metrics.turnover.toFixed(2)+"x"}</td><td>${pct(metrics.feeApr)}<br><small>fee ${(effectiveFeeRate*100).toFixed(2)}%</small></td><td class="${metrics.change24h>=0?"pos":"neg"}">${metrics.change24h==null?"n/a":metrics.change24h.toFixed(2)+"%"}</td></tr>`;
  }).join("");
}
function renderChart(rows){
  const max=Math.max(1,...rows.map(r=>Math.max(Math.abs(r.netVsHold),Math.abs(r.netVsCapital))));
  $("chart").innerHTML=`<h3>Net versus hold and net versus capital by relative price move</h3><p class="muted">A green net versus hold bar can still be below starting capital. Read both numbers.</p>`+rows.map(r=>`<div class="chartrow"><span>${r.movePct>0?"+":""}${r.movePct}%</span><div class="chartbar"><i class="${r.netVsHold>=0?"posbar":"negbar"}" style="width:${Math.max(2,Math.abs(r.netVsHold)/max*100)}%"></i></div><strong class="${r.netVsHold>=0?"pos":"neg"}">vs hold ${money(r.netVsHold)}</strong><strong class="${r.netVsCapital>=0?"pos":"neg"}">vs capital ${money(r.netVsCapital)}</strong></div>`).join("");
}
function renderHistory(){
  let history=[]; try{history=JSON.parse(localStorage.getItem("lp-risk-history")||"[]");}catch{}
  $("history").innerHTML=history.length?history.slice(0,5).map(h=>`<li>${esc(h.fetchedAt)}: ${esc(h.poolName)}, paper position ${money(h.position)}, ${esc(h.verdict)}</li>`).join(""):"<li>No saved paper decision yet.</li>";
}
function calculate(save=false){
  const pool=selectedPool(); if(!pool){lastDecision=null;setExportLock();$("clPanel").innerHTML="";$("verdict").textContent="No pool matches the current search.";$("decision").innerHTML="";$("scenarios").innerHTML="";$("chart").innerHTML="";$("poolFacts").innerHTML="";$("historyFacts").innerHTML="";return;}
  const a=pool.attributes||{}; const {capital,riskBudgetPct,feeRate,activeShare,days,rangeDownPct,rangeUpPct}=inputs();
  const metrics=poolMetrics(pool,feeRate,activeShare);
  const reserve=metrics.reserve, volume24h=metrics.volume24h;
  const feeApr=estimateFeeApr({volume24h,reserve,feeRate,activeShare});
  const currentPoolVolatility=poolVolatilityFor===(a.address||null)?poolVolatility:null;
  const stressDetail=stressMoveDetail({solChange7dPct:solMarket?.price_change_percentage_7d_in_currency,poolChange24hPct:metrics.change24h,realizedVolatilityPct:solRealizedVol,poolVolatilityPct:currentPoolVolatility});
  const stressMovePct=stressDetail.stressMovePct;
  const stressIl=impermanentLoss(1+stressMovePct/100);
  const position=maxPositionByRisk({capital,riskBudgetPct,stressMovePct,ilAtStress:stressIl});
  const slip=slippageEstimate({tradeUsd:position/2,reserveUsd:reserve});
  const flags=riskVerdict({reserve,volume24h,position,capital,feeApr});
  const breakeven=breakevenDays({position,feeApr,movePct:-30});
  const baseSymbol=String(tokenById[pool.relationships?.base_token?.data?.id]?.attributes?.symbol||"").toUpperCase();
  const quoteSymbol=String(tokenById[pool.relationships?.quote_token?.data?.id]?.attributes?.symbol||"").toUpperCase();
  const stableSymbols=new Set(["USDC","USDT","USDG","PYUSD"]);
  const pairText=String(a.name||"").toUpperCase();
  const stablePair=(baseSymbol&&quoteSymbol)?(stableSymbols.has(baseSymbol)&&stableSymbols.has(quoteSymbol)):(/USDC|USDT|USDG|PYUSD/.test(pairText.split("/")[0])&&/USDC|USDT|USDG|PYUSD/.test(pairText.split("/")[1]||""));
  const ageHours=(Date.now()-Date.parse(a.pool_created_at))/36e5;
  const buys=Number(a.transactions?.h24?.buys||0), sells=Number(a.transactions?.h24?.sells||0);
  const imbalanceRatio=buys+sells>100?Math.abs(buys-sells)/(buys+sells):null;
  const dexNameForVerdict=dexById[pool.relationships?.dex?.data?.id]||"";
  let verdict=decisionVerdict({dexName:dexNameForVerdict,flags,reserve,feeApr,breakeven,stablePair,ageHours:Number.isFinite(ageHours)?ageHours:null,fdvReserveRatio:metrics.fdv&&reserve?metrics.fdv/reserve:null,imbalanceRatio,feeTierKnown:feePresetForDex(dexNameForVerdict).known});
  const rows=scenarioTable({position,feeApr,days});
  const sensitivity=feeSensitivity({position,feeApr,days});
  const baseId=pool.relationships?.base_token?.data?.id; const token=tokenById[baseId]?.attributes||{};
  const quoteToken=tokenById[pool.relationships?.quote_token?.data?.id]?.attributes||{};
  const dex=dexById[pool.relationships?.dex?.data?.id]||"Solana DEX";
  const feePreset=feePresetForDex(dex);
  $("poolFacts").innerHTML=[
    `<div><strong>${esc(String(a.name||"Unnamed pool").replace(/\s+/g," "))}</strong><br>${esc(dex)} on Solana<br>${isBase58(a.address)?`<a href="https://www.geckoterminal.com/solana/pools/${esc(a.address)}" target="_blank" rel="noreferrer">GeckoTerminal pool</a> · <a href="https://solscan.io/account/${esc(a.address)}" target="_blank" rel="noreferrer">Solscan pool</a>`:"Pool address unavailable"}${isBase58(token.address)?`<br><a href="https://solscan.io/token/${esc(token.address)}" target="_blank" rel="noreferrer">Solscan base token ${esc(token.symbol||"")}</a>`:""}${isBase58(quoteToken.address)?`<br><a href="https://solscan.io/token/${esc(quoteToken.address)}" target="_blank" rel="noreferrer">Solscan quote token ${esc(quoteToken.symbol||"")}</a>`:""}</div>`,
    `<div>Reserve <strong>${money(reserve)}</strong><br>Volume 24h <strong>${money(volume24h)}</strong><br>Turnover <strong>${metrics.turnover==null?"n/a":metrics.turnover.toFixed(2)+"x"}</strong><br>Change 24h <strong>${metrics.change24h==null?"n/a":metrics.change24h.toFixed(2)+"%"}</strong></div>`,
    `<div>Transactions 24h <strong>${metrics.txns24h}</strong><br>FDV <strong>${money(metrics.fdv)}</strong><br>Market cap <strong>${money(metrics.marketCap)}</strong></div>`
  ].join("");
  setVerdict(verdict);
  $("decision").innerHTML=[
    `<div>Maximum paper position<br><strong>${money(position)}</strong><br>${pct(position/capital)} of capital under a ${stressMovePct.toFixed(1)}% stress move. Winning stress component: <strong>${esc(stressDetail.winningLabel)}</strong>. Stress uses the largest of SOL 7d move scaled by 1.5, pool 24h move doubled, and daily volatility scaled by sqrt(7) times 2, floored at 15% and capped at 80%. Daily volatility used is the larger of SOL 30d realized volatility (${stressDetail.solVolatilityPct==null?"n/a":stressDetail.solVolatilityPct.toFixed(2)+"%"}) and this pool OHLCV close volatility from completed daily candles (${stressDetail.poolVolatilityPct==null?"pending or n/a":stressDetail.poolVolatilityPct.toFixed(2)+"%"}), so the winning volatility source is ${esc(stressDetail.volatilitySource||"none yet")}.</div>`,
    `<div>Estimated fee APR <strong>${pct(feeApr)}</strong><br>Assumes current 24h volume repeats, selected fee rate, and ${pct(activeShare)} active share. DEX fee preset check: ${esc(feePreset.label)} at ${feePreset.feeRatePct}%. Fee sensitivity over ${days} days: ${sensitivity.map(s=>`${s.haircut*100}% volume haircut = ${money(s.fees)}`).join("; ")}.</div>`,
    `<div>Estimated entry slippage <strong>${pct(slip)}</strong><br>Simple constant product approximation using half of reserve as one side. Breakeven versus hold after a minus 30% move: <strong>${Number.isFinite(breakeven)?breakeven.toFixed(1)+" days":"not modeled"}</strong>.</div>`,
    `<div class="${flags.length?"warn":"pos"}">${flags.length?esc(flags.join(". ")):"No basic risk flag triggered."}</div>`
  ].join("");
  $("scenarios").innerHTML=rows.map(r=>`<tr><th scope="row">${r.movePct>0?"+":""}${r.movePct}%</th><td>${pct(r.il)}</td><td>${money(r.holdValue)}</td><td>${money(r.lpValue)}</td><td>${money(r.fees)}</td><td class="${r.netVsHold>=0?"pos":"neg"}">${money(r.netVsHold)}</td><td class="${r.netVsCapital>=0?"pos":"neg"}">${money(r.netVsCapital)}</td></tr>`).join("");
  renderChart(rows); renderCompare(feeRate,activeShare);
  const concentrated=concentratedScenario({position,feeApr,days,rangeDownPct,rangeUpPct,stressMovePct});
  $("clPanel").innerHTML=concentrated?`<h3>Concentrated range scenario, minus ${rangeDownPct}% to plus ${rangeUpPct}% (hypothetical range you pick)</h3><p class="muted">Capital efficiency versus full range about ${concentrated.capitalEfficiency.toFixed(2)}x at entry. Needed fee APR is the APR that would offset CL loss versus hold over ${days} days if the position stays in range and earns the whole horizon. Out of range rows are a lower bound only, because fees stop after range exit. Compare needed fee APR with the 24h and median fee APR scenarios. This does not read the pool range, bin, or tick, and it does not upgrade the verdict.</p>${concentrated.warnings?.length?`<p class="warn" role="status">${concentrated.warnings.map(esc).join(" ")}</p>`:""}<div class="tablewrap" tabindex="0" role="region" aria-label="Concentrated range scenario table, scrollable"><table><caption class="sr-only">Hypothetical concentrated range scenario by price move, with needed fee APR</caption><thead><tr><th scope="col">Price move</th><th scope="col">In range</th><th scope="col">Full range IL</th><th scope="col">CL IL</th><th scope="col">CL LP value</th><th scope="col">Loss vs hold</th><th scope="col">Needed fee APR</th></tr></thead><tbody>${concentrated.rows.map(r=>`<tr><th scope="row">${r.movePct>0?"+":""}${r.movePct}%</th><td>${r.inRange?"yes":"no, fees stopped"}</td><td>${pct(r.ilFull)}</td><td class="neg">${pct(r.ilCl)}</td><td>${money(r.lpValue)}</td><td>${money(r.lossVsHold)}</td><td>${pct(r.neededFeeApr)}</td></tr>`).join("")}</tbody></table></div>`:"";
  $("evidence").innerHTML=[
    `Solana pool data fetched ${fetchedAt}. Data mode: ${dataModeLabel(apiMode())}. Source status: ${sourceNotes || "live check pending"}.`,
    solMarket?`CoinGecko SOL price ${money(solMarket.current_price)}, 24h ${Number.isFinite(Number(solMarket.price_change_percentage_24h))?Number(solMarket.price_change_percentage_24h).toFixed(2)+"%":"n/a"}, 7d ${Number.isFinite(Number(solMarket.price_change_percentage_7d_in_currency))?Number(solMarket.price_change_percentage_7d_in_currency).toFixed(2)+"%":"n/a"}.`:"CoinGecko SOL source unavailable, stress uses a conservative 30% base, pool move, and the 15% floor.",
    "IL uses the standard 50/50 constant product formula. Position sizing caps the modeled stress loss rate, about half the stress move plus IL at stress, inside the risk budget.",
    "Fee APR extrapolates one day of volume. Sensitivity rows haircut volume by 50% and 75%. Scenario fees shrink by 1 divided by (1 plus the absolute price move), so a 50% move keeps two thirds of the fee estimate.",
    "Median fee APR uses completed daily OHLCV candles only, with a Q1 to Q3 band from daily volume quartiles at the same fee rate, active share, and current reserve. Reserve history is not in the payload, so the band is a volume uncertainty band, not a full history reconstruction.",
    "Concentrated liquidity range, emissions, gas, taxes, token risk, and smart contract risk are outside the model. For Orca Whirlpool, Meteora DLMM, and Raydium CLMM pools, verify range, bin, exact fee tier, and in-range share separately before trusting this 50/50 estimate.",
    "Paper only. No wallet, swap, LP deposit, or transaction."
  ].map(i=>`<li>${esc(i)}</li>`).join("");
  const enrichPoolAddress=a.address||null;
  enrichPool(pool, token).catch(()=>{if(lastDecision&&lastDecision.poolAddress===enrichPoolAddress){lastDecision.enrichmentPending=false;lastDecision.verdict=applyEnrichmentDowngrade(lastDecision.verdict,["Enrichment failed, so OHLCV, volatility, and RPC safety are unverified."]);setVerdict(lastDecision.verdict);setExportLock();}});
  lastDecision={days,feeRate,activeShare,rangePct:rangeDownPct,rangeDownPct,rangeUpPct,reserve,volume24h,concentrated,fetchedAt,poolName:String(a.name||"Unnamed pool").replace(/\s+/g," "),poolAddress:a.address||null,dex,capital,position,feeApr,stressMovePct,stressDetail,solVolatilityPct:stressDetail.solVolatilityPct,poolVolatilityPct:stressDetail.poolVolatilityPct,verdict,flags,breakevenDays:breakeven,scenarios:rows,attribution:"Data powered by CoinGecko. On-chain data powered by GeckoTerminal.",enrichmentPending:true,sourceStatus:sourceNotes,dataMode:dataModeLabel(apiMode())};
  setExportLock();
  if(save){
    let history=[]; try{history=JSON.parse(localStorage.getItem("lp-risk-history")||"[]");}catch{}
    history.unshift({fetchedAt,poolName:lastDecision.poolName,position,verdict:verdict.label});
    try{localStorage.setItem("lp-risk-history",JSON.stringify(history.slice(0,20)));}catch{}
    renderHistory();
  }
}
async function rpc(method,params,attempt=0){
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),10000);
  try{const r=await fetch("https://api.mainnet-beta.solana.com",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params}),signal:controller.signal});
  if(r.status===429&&attempt<2){await new Promise((resolve)=>setTimeout(resolve,1500*(attempt+1))); return rpc(method,params,attempt+1);}
  if(!r.ok) throw new Error(`RPC HTTP ${r.status}`); const data=await r.json();
  if(data.error&&/too many requests/i.test(data.error.message||"")&&attempt<2){await new Promise((resolve)=>setTimeout(resolve,1500*(attempt+1))); return rpc(method,params,attempt+1);}
  if(data.error) throw new Error(data.error.message||"RPC error"); return data;}
  finally{clearTimeout(timer);}
}
function applyEnrichmentVerdict(enrichment){
  if(!lastDecision) return;
  const solVolChanged=enrichment.solRealizedVolatilityPct!=null&&solRealizedVol!==enrichment.solRealizedVolatilityPct;
  if(enrichment.solRealizedVolatilityPct!=null) solRealizedVol=enrichment.solRealizedVolatilityPct;
  const poolVolChanged=enrichment.poolAddress!=null&&(poolVolatilityFor!==enrichment.poolAddress||poolVolatility!==enrichment.poolVolatilityPct);
  if(enrichment.poolAddress!=null){poolVolatilityFor=enrichment.poolAddress;poolVolatility=enrichment.poolVolatilityPct??null;}
  lastDecision.enrichment=enrichment; lastDecision.enrichmentPending=false;
  const medianFee=medianFeeAprComparison({medianDailyVolume:enrichment.ohlcv?.medianDailyVolume,volumeQ1:enrichment.ohlcv?.volumeQ1,volumeQ3:enrichment.ohlcv?.volumeQ3,volume24h:lastDecision.volume24h,reserve:lastDecision.reserve,feeRate:lastDecision.feeRate,activeShare:lastDecision.activeShare,completedDays:enrichment.ohlcv?.completedDays});
  const conservativeBreakeven=breakevenDays({position:lastDecision.position,feeApr:medianFee.conservativeFeeApr,movePct:-30});
  lastDecision.conservativeBreakevenDays=conservativeBreakeven;
  lastDecision.medianFee=medianFee;
  lastDecision.historicalValidation=historicalLpValidation({candles:enrichment.ohlcvList,reserveUsd:lastDecision.reserve,feeRate:lastDecision.feeRate,activeShare:lastDecision.activeShare,positionUsd:lastDecision.position});
  document.getElementById("medianFeeNote")?.remove();
  if(medianFee.medianFeeApr!=null){const note=document.createElement("div");note.id="medianFeeNote";note.innerHTML=`Median OHLCV fee APR check <strong>${pct(medianFee.medianFeeApr)}</strong><br>Median daily volume ${money(medianFee.medianDailyVolume)} over ${medianFee.completedDays} completed days, same fee rate, active share, and reserve as the 24h fee APR (${pct(medianFee.feeApr24h)}). Daily volume quartile band: Q1 fee APR ${pct(medianFee.feeAprQ1)} to Q3 fee APR ${pct(medianFee.feeAprQ3)}. Conservative fee APR is the lower of median and 24h: ${pct(medianFee.conservativeFeeApr)}. Conservative breakeven versus hold after a minus 30% move, 50% volume haircut: ${Number.isFinite(conservativeBreakeven)?conservativeBreakeven.toFixed(1)+" days":"not modeled"}.${medianFee.spike?" The 24h volume is more than 2x the median, so treat the 24h fee APR as a spike scenario.":""}<br>${esc(historicalValidationLine(lastDecision.historicalValidation))}`;$("decision").appendChild(note);}
  const trend=enrichment.ohlcv?.volumeTrend7v7Pct ?? enrichment.ohlcv?.volumeTrendPct;
  const reasons=[];
  if(enrichment.safetyFlags?.length) reasons.push(`Token safety flags from Solana RPC: ${enrichment.safetyFlags.join(", ")}.`);
  if(enrichment.safetyUnavailable) reasons.push("Solana RPC token safety data is unavailable, so authority and holder concentration are unverified.");
  if(Number.isFinite(trend)&&trend<-60) reasons.push("Pool OHLCV volume has fallen more than 60% on a 7 day average versus prior 7 day average basis.");
  if(medianFee.spike) reasons.push(`24h volume is more than 2x the median completed day volume over ${medianFee.completedDays} days. Median fee APR ${pct(medianFee.medianFeeApr)} versus 24h fee APR ${pct(medianFee.feeApr24h)}, so the fee assumption looks like a spike.`);
  if(Number.isFinite(conservativeBreakeven)&&conservativeBreakeven>180) reasons.push(`Conservative fee APR ${pct(medianFee.conservativeFeeApr)} needs ${conservativeBreakeven.toFixed(0)} days to offset a minus 30% IL scenario with a 50% volume haircut, past the 180 day screen.`);
  const downgraded=applyEnrichmentDowngrade(lastDecision.verdict,reasons);
  if(downgraded!==lastDecision.verdict){lastDecision.verdict=downgraded;setVerdict(downgraded);}
  try{let history=JSON.parse(localStorage.getItem("lp-risk-history")||"[]"); const i=history.findIndex(h=>h.fetchedAt===lastDecision.fetchedAt&&h.poolName===lastDecision.poolName); if(i>=0){history[i].verdict=lastDecision.verdict.label; localStorage.setItem("lp-risk-history",JSON.stringify(history.slice(0,20))); renderHistory();}}catch{}
  setExportLock();
  if((solVolChanged||(poolVolChanged&&enrichment.poolAddress===lastDecision.poolAddress))&&!window.__recalculating){window.__recalculating=true; calculate(false); window.__recalculating=false;}
}
let enrichTimer=null;
async function enrichPool(pool, token){
  const seq=++enrichSeq;
  clearTimeout(enrichTimer);
  await new Promise((resolve)=>{enrichTimer=setTimeout(resolve,350);});
  if(seq!==enrichSeq) return;
  const a=pool.attributes||{}; const mint=token?.address;
  const cacheKey=a.address||mint;
  if(cacheKey&&enrichCache.has(cacheKey)){const cached=enrichCache.get(cacheKey); $("historyFacts").innerHTML=cached.html; applyEnrichmentVerdict(cached); return;}
  $("historyFacts").innerHTML="<div>Loading pool OHLCV, SOL realized volatility, and Solana RPC token safety...</div>";
  const jobs=[
    (()=>{const r=onchainRequest(`/networks/solana/pools/${a.address}/ohlcv/day?aggregate=1&limit=30`,userKey);return getJson(r.url,r.headers);})().catch(e=>({error:e.message})),
    (()=>{const r=coinGeckoRequest("/coins/solana/market_chart?vs_currency=usd&days=30&interval=daily",userKey);return getJson(r.url,r.headers);})().catch(e=>({error:e.message})),
    (async()=>{if(!mint) return [{error:"mint unavailable"},{error:"mint unavailable"},{error:"mint unavailable"}];
      // Sequential on purpose: the public RPC rate limits parallel
      // getTokenLargestAccounts calls, observed as HTTP 429 in live check.
      const out=[]; for(const [method,params] of [["getAccountInfo",[mint,{encoding:"jsonParsed"}]],["getTokenLargestAccounts",[mint]],["getTokenSupply",[mint]]]){try{out.push(await rpc(method,params));}catch(e){out.push({error:e.message});}} return out;})()
  ];
  const [ohlcv,chart,[mintInfo,largest,supply]]=await Promise.all(jobs);
  if(seq!==enrichSeq) return;
  const summary=ohlcvSummary(ohlcv?.data?.attributes?.ohlcv_list);
  const vol=realizedVolatilityPct(chart?.prices);
  const accountValue=mintInfo?.result?.value||null;
  const info=accountValue?.data?.parsed?.info||{};
  const detail=tokenSafetyDetail({accountValue,largestAccounts:largest?.result?.value,supplyUiAmount:supply?.result?.value});
  const supplyAmount=detail.supplyUiAmount;
  const topShare=detail.topHolderShare;
  const safety=detail.flags;
  const safetyUnavailable=Boolean(mintInfo?.error||largest?.error||supply?.error||!mint||!accountValue||!detail.parsed||!Array.isArray(largest?.result?.value)||supplyAmount==null);
  $("historyFacts").innerHTML=[
    summary?`<div>Pool OHLCV ${summary.days} completed days${summary.excludedPartialCandle?" (current partial daily candle excluded from averages, trend, median, and close volatility)":""}: average daily volume ${money(summary.avgDailyVolume)}, 7d average ${money(summary.avg7dVolume)}, latest ${money(summary.latestVolume)}, volume trend ${summary.volumeTrendPct==null?"n/a":summary.volumeTrendPct.toFixed(1)+"%"}, close change ${summary.closeChangePct==null?"n/a":summary.closeChangePct.toFixed(1)+"%"}, close volatility ${summary.closeVolatilityPct==null?"n/a":summary.closeVolatilityPct.toFixed(2)+"%"}, median daily volume ${money(summary.medianDailyVolume)}, volume trend last 7d vs prior 7d ${summary.volumeTrend7v7Pct==null?"n/a":summary.volumeTrend7v7Pct.toFixed(1)+"%"}. Trend uses 7 day averages of completed candles, not single candles.${summary.missingDays?` ${summary.missingDays} missing daily candles in the sample, consecutive window statistics that span the gap stay n/a.`:""}</div>`:`<div>Pool OHLCV unavailable${ohlcv?.error?": "+esc(ohlcv.error):""}.</div>`,
    vol!=null?`<div>SOL 30d realized daily volatility from CoinGecko market chart: ${vol.toFixed(2)}%.</div>`:`<div>SOL market chart unavailable${chart?.error?": "+esc(chart.error):""}.</div>`,
    `<div>Solana RPC token safety: mint authority ${mintInfo?.error?"unavailable":(info.mintAuthority?"active":"none")}, freeze authority ${mintInfo?.error?"unavailable":(info.freezeAuthority?"active":"none")}, largest account share ${topShare==null?"unavailable":(topShare*100).toFixed(1)+"%"}, largest 5 share ${detail.top5Share==null?"unavailable":(detail.top5Share*100).toFixed(1)+"%"}, largest 10 share ${detail.top10Share==null?"unavailable":(detail.top10Share*100).toFixed(1)+"%"} (may include pool vaults), token program ${esc(detail.programLabel)}${detail.extensionNames.length?", extensions: "+esc(detail.extensionNames.join(", ")):""}. ${safety.length?esc(safety.join(". ")):(safetyUnavailable?"Safety data unavailable, verdict downgraded.":"No basic token safety flag from RPC.")}</div>`
  ].join("");
  const enrichment={poolAddress:a.address||null,poolVolatilityPct:summary?.closeVolatilityPct??null,ohlcv:summary,ohlcvList:ohlcv?.data?.attributes?.ohlcv_list||null,solRealizedVolatilityPct:vol,safetyFlags:safety,safetyUnavailable,topHolderShare:topShare,top5Share:detail.top5Share,top10Share:detail.top10Share,tokenProgram:detail.programLabel,tokenExtensions:detail.extensionNames,html:$("historyFacts").innerHTML};
  if(cacheKey) enrichCache.set(cacheKey,enrichment);
  applyEnrichmentVerdict(enrichment);
}
async function load(){
  $("refresh").disabled=true; $("status").textContent="Loading live sources independently"; fetchedAt=new Date().toISOString();
  const poolReq=onchainRequest("/networks/solana/trending_pools?include=base_token,quote_token,dex",userKey);
  const solReq=coinGeckoRequest("/coins/markets?vs_currency=usd&ids=solana&price_change_percentage=24h,7d,30d",userKey);
  const [poolRes,solRes]=await Promise.all([
    loadSource("lp-pools-"+apiMode(),poolReq.url,poolReq.headers,(d)=>Array.isArray(d?.data)),
    loadSource("lp-sol-"+apiMode(),solReq.url,solReq.headers,Array.isArray)
  ]);
  pools=(poolRes.data?.data||[]).filter(p=>Number(p.attributes?.reserve_in_usd)>0).slice(0,20);
  tokenById=Object.fromEntries((poolRes.data?.included||[]).filter(i=>i.type==="token").map(i=>[i.id,i]));
  dexById=Object.fromEntries((poolRes.data?.included||[]).filter(i=>i.type==="dex").map(i=>[i.id,i.attributes?.name||i.id]));
  solMarket=Array.isArray(solRes.data)?solRes.data[0]:null;
  $("sol").textContent=solMarket?`${money(solMarket.current_price)}, ${Number.isFinite(Number(solMarket.price_change_percentage_24h))?Number(solMarket.price_change_percentage_24h).toFixed(2)+"%":"n/a"} 24h, ${Number.isFinite(Number(solMarket.price_change_percentage_7d_in_currency))?Number(solMarket.price_change_percentage_7d_in_currency).toFixed(2)+"%":"n/a"} 7d`:"CoinGecko SOL unavailable";
  renderPoolOptions();
  const topRanked=rankPools(pools,(pool,dex,preset)=>preset.known?preset.feeRatePct/100:0.0025,0.7,dexById)[0];
  if(topRanked) $("pool").value=String(pools.indexOf(topRanked.pool)); applyFeePreset(); solRealizedVol=null; poolVolatility=null; poolVolatilityFor=null; enrichCache.clear();
  const notes=[poolRes,solRes].map(r=>r.stale?`labelled cache age ${Math.max(0,Math.round((Date.now()-Date.parse(r.cachedAt))/60000))} min`:(!r.data?"unavailable":"live")).join(", ");
  $("status").textContent=pools.length?`Pools loaded ${fetchedAt}. Sources: ${sourceNotes=notes}.`:`Pool source unavailable. No substitute numbers shown. Sources: ${notes}.`;
  calculate(false); renderHistory(); $("refresh").disabled=false;
}
$("applyKey").addEventListener("click",()=>{userKey=$("apiKey").value.trim();$("apiKey").value="";$("keyStatus").textContent=userKey?"Pro mode on, key held in tab memory only":"Public mode, no key";enrichCache.clear();solRealizedVol=null;poolVolatility=null;poolVolatilityFor=null;load();});
$("clearKey").addEventListener("click",()=>{userKey="";$("apiKey").value="";$("keyStatus").textContent="Public mode, no key";enrichCache.clear();solRealizedVol=null;poolVolatility=null;poolVolatilityFor=null;load();});
$("refresh").addEventListener("click",load);
$("calculate").addEventListener("click",()=>calculate(true));
$("pool").addEventListener("change",()=>{applyFeePreset(); calculate(false);});
for(const id of ["capital","risk","fee","active","days","rangeDown","rangeUp"]) $(id).addEventListener("change",()=>calculate(false));
$("poolSearch").addEventListener("input",()=>{const before=$("pool").value;renderPoolOptions();if($("pool").value!==before)applyFeePreset();calculate(false);});
$("copyLog").addEventListener("click",async()=>{if(!setExportLock().ready)return;try{await navigator.clipboard.writeText(decisionSummary(lastDecision)+(lastDecision.enrichment?`\nSafety flags: ${lastDecision.enrichment.safetyUnavailable?"unavailable, unverified":((lastDecision.enrichment.safetyFlags||[]).join(", ")||"none")}. SOL realized volatility: ${lastDecision.enrichment.solRealizedVolatilityPct?.toFixed(2)??"n/a"}%. Pool OHLCV close volatility: ${lastDecision.enrichment.poolVolatilityPct?.toFixed(2)??"n/a"}%.`:"\nSafety enrichment pending."));$("copyLog").textContent="Copied";}catch{download("solana-lp-risk-log.txt",decisionSummary(lastDecision),"text/plain");$("copyLog").textContent="Downloaded log";}setTimeout(()=>$("copyLog").textContent="Copy log",1600);});
$("lookup").addEventListener("keydown",(e)=>{if(e.key==="Enter"){e.preventDefault();$("lookupBtn").click();}});
$("poolSearch").addEventListener("keydown",(e)=>{if(e.key==="Escape"&&$("poolSearch").value){$("poolSearch").value="";$("poolSearch").dispatchEvent(new Event("input"));}});
$("lookupBtn").addEventListener("click",async()=>{
  const query=$("lookup").value.trim(); if(!query) return;
  $("status").textContent="Looking up pool or token mint...";
  try{
    if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(query)) throw new Error("paste a valid Solana pool address or token mint");
    let data=null; let searchFallback=false;
    const lookupGet=async(path)=>{const r=onchainRequest(path,userKey);return getJson(r.url,r.headers);};
    try{const single=await lookupGet(`/networks/solana/pools/${encodeURIComponent(query)}?include=base_token,quote_token,dex`); if(single?.data) data={data:[single.data],included:single.included||[]};}catch{}
    if(!data) try{data=await lookupGet(`/networks/solana/tokens/${encodeURIComponent(query)}/pools?include=base_token,quote_token,dex`);}catch{}
    if(!data?.data?.length){data=await lookupGet(`/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token,quote_token,dex`); searchFallback=true;}
    for(const item of data.included||[]){if(item.type==="token")tokenById[item.id]=item;if(item.type==="dex")dexById[item.id]=item.attributes?.name||item.id;}
    let found=(data.data||[]).filter(p=>Number(p.attributes?.reserve_in_usd)>0);
    if(searchFallback) found=found.filter(p=>p.attributes?.address===query||tokenById[p.relationships?.base_token?.data?.id]?.attributes?.address===query||tokenById[p.relationships?.quote_token?.data?.id]?.attributes?.address===query);
    if(!found.length) throw new Error("no Solana pool found for that address or mint");
    pools=[...found,...pools.filter(p=>!found.some(f=>f.attributes?.address===p.attributes?.address))].slice(0,30);
    $("poolSearch").value=""; renderPoolOptions(); const best=rankPools(found,0.0025,0.7,dexById)[0]; $("pool").value=String(best?pools.indexOf(best.pool):0); applyFeePreset(); fetchedAt=new Date().toISOString(); sourceNotes="lookup live"; calculate(false);
    $("status").textContent=`Lookup loaded ${found.length} pool(s) for ${query.slice(0,8)}...`;
  }catch(error){$("status").textContent=`Lookup failed: ${error.message}. No substitute pool shown.`;}
});
$("exportJson").addEventListener("click",()=>{if(setExportLock().ready)download("solana-lp-risk-decision.json",JSON.stringify(lastDecision,(key,value)=>key==="html"?undefined:value,2),"application/json");});
$("exportCsv").addEventListener("click",()=>{if(setExportLock().ready)download("solana-lp-risk-scenarios.csv",scenariosToCsv(lastDecision.scenarios,lastDecision),"text/csv");});
load();
