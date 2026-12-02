'use strict';
// Observational BP baseline for full careers, using the established world soak.
// Its match outcomes are sampled, not complete engine bouts.
const {play}=require('../tests/_world.cjs');
function run(seed,weeks,sourceTransform=null){
 let root,observations=0,pairWeeks=0,alliedPairWeeks=0,rivalPairWeeks=0,peakPairs=0,peakPending=0;
 const seen=new Map(),capture=m=>{if(m?.kind==='decision'&&m.dtype)seen.set(m.id,{type:m.dtype,answer:m.answer,mediatorOffered:m.options?.some(o=>String(o.id).startsWith('mediate:'))||false});};
 function observe(){
  const s=root.OfficeGame.S;if(!s)return;
  for(const m of s.inbox)capture(m);
  const ids=s.roster.map(w=>w.id);observations++;
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
   const n=root.OfficeBonds.score(ids[i],ids[j]);pairWeeks++;
   if(n>=35)alliedPairWeeks++;if(n<=-35)rivalPairWeeks++;
  }
  peakPairs=Math.max(peakPairs,Object.keys(s.bonds?.pairs||{}).length);
  peakPending=Math.max(peakPending,s.inbox.filter(m=>m.kind==='decision'&&!m.answer).length);
 }
 const r=play(seed,weeks,x=>{
  root=x;const G=x.OfficeGame,end=G.endWeek,answer=G.answer;
  G.endWeek=function(...args){const out=end.apply(this,args);observe();return out;};
  G.answer=function(...args){const m=G.S.inbox.find(x=>x.id===args[0]);capture(m);const out=answer.apply(this,args);capture(m);return out;};
 },null,sourceTransform);
 const decisions={},answered={};let mediatorOffered=0,mediatorSelected=0;for(const m of seen.values()){
  decisions[m.type]=(decisions[m.type]||0)+1;
  if(m.answer)answered[m.type]=(answered[m.type]||0)+1;
  if(m.mediatorOffered)mediatorOffered++;
  if(String(m.answer||'').startsWith('mediate:'))mediatorSelected++;
 }
 return {seed,requestedWeeks:weeks,weeks:r.stats.weeks,matches:r.stats.matches,
  observationsIncludingReloadWeek:observations,pairWeeks,alliedPairWeeks,rivalPairWeeks,peakPairs,peakPending,
  decisions,answered,mediatorOffered,mediatorSelected,problems:r.problems,systemErrors:root.OfficeGame.S.systemErrors||[]};
}
if(require.main===module){
 const weeks=Number(process.argv[2]||48),seeds=(process.argv[3]||'13,27,41,91').split(',').map(Number);
 if(!Number.isInteger(weeks)||weeks<1||weeks>480||seeds.some(x=>!Number.isSafeInteger(x)||x<1))throw Error('Usage: node tools/backstage-politics-career-audit.cjs [1-480 weeks] [comma-separated positive seeds]');
 const rows=seeds.map(seed=>run(seed,weeks));console.log(JSON.stringify(rows,null,2));
 if(rows.some(r=>r.problems.length||r.systemErrors.length))process.exitCode=1;
}
module.exports={run};
