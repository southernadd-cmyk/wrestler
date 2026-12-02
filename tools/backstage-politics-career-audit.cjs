'use strict';
// Observational BP baseline for full careers, using the established world soak.
// Its match outcomes are sampled, not complete engine bouts.
const {play}=require('../tests/_world.cjs');
function run(seed,weeks,sourceTransform=null){
 let root,observations=0,pairWeeks=0,alliedPairWeeks=0,rivalPairWeeks=0,peakPairs=0,peakPending=0;
 const seen=new Map(),reports=new Set(),disputes=new Map(),issues=new Set(),aiCases=new Set();
 let directedPairWeeks=0,evidencedPairWeeks=0,professionalPairWeeks=0,cautionPairWeeks=0,envyPairWeeks=0,saturatedAxisWeeks=0,mentorWeeks=0,circleWeeks=0,travelWeeks=0,retentionWeeks=0,aiPressureWeeks=0,peakActiveDisputes=0,peakRelations=0,peakPoliticsBytes=0,peakSaveBytes=0,elapsedMs=0,maxWeekMs=0,politicalPendingPeak=0;
 const capture=m=>{
  if(m?.kind==='decision'&&m.dtype)seen.set(m.id,{type:m.dtype,answer:m.answer,mediatorOffered:m.options?.some(o=>String(o.id).startsWith('mediate:'))||false,travelOffered:m.options?.some(o=>o.id==='travel_apart')||false});
  if(m?.kind==='info'&&m.subject==='A private grievance is getting around')reports.add(m.id);
 };
 function observe(){
  const s=root.OfficeGame.S;if(!s)return;
  for(const m of s.inbox)capture(m);
  const ids=s.roster.map(w=>w.id),P=root.OfficeBackstagePolitics,at=root.OfficeGame.abs();observations++;
  const st=s.backstagePolitics,relations=st?.relations||{};
  peakRelations=Math.max(peakRelations,Object.keys(relations).length);
  peakPoliticsBytes=Math.max(peakPoliticsBytes,Buffer.byteLength(JSON.stringify({player:st||null,bonds:s.bonds||null,ai:Object.values(s.worldV4?.agencies||{}).map(a=>a.politics||null)})));
  peakSaveBytes=Math.max(peakSaveBytes,Buffer.byteLength(JSON.stringify(s)));
  politicalPendingPeak=Math.max(politicalPendingPeak,s.inbox.filter(m=>m.kind==='decision'&&!m.answer&&String(m.dtype).startsWith('bond_')).length);
  if(P){
   const before=JSON.stringify(st||null),brief=P.lockerBrief(s,at);
   if(JSON.stringify(s.backstagePolitics||null)!==before)issues.add('locker brief mutated political state');
   mentorWeeks+=brief.arrangements.filter(m=>m.kind==='mentoring').length;
   travelWeeks+=brief.arrangements.filter(m=>m.kind==='travel').length;
   circleWeeks+=brief.circles.length;retentionWeeks+=brief.retention.length;
   const active=P.disputes(s);
   peakActiveDisputes=Math.max(peakActiveDisputes,active.filter(d=>d.status==='open').length);
   if(active.filter(d=>d.status==='open').length>2)issues.add('more than two open disputes');
   for(const d of active)disputes.set([d.origin,d.against].sort().join('|')+':'+d.opened,d.status);
   for(const a of ids)for(const b of ids){
    if(a===b)continue;directedPairWeeks++;
    const r=P.read(s,a,b);if(!r?.evidence.length)continue;
    evidencedPairWeeks++;if(r.trust>=60&&r.respect>=6)professionalPairWeeks++;if(r.trust<=38)cautionPairWeeks++;if(r.jealousy>=18)envyPairWeeks++;
    if(Object.entries(P.AXES).some(([k,bounds])=>Array.isArray(bounds)&&(r[k]===bounds[1]||bounds[0]<0&&r[k]===bounds[0])))saturatedAxisWeeks++;
   }
   for(const team of s.territory?.teams||[]){
    const a=s.worldV4?.agencies?.[team.id]?.politics;
    if((a?.weeks?.length||0)>4)issues.add('AI billing history exceeds four weeks');
    for(const id of team.roster||[])if(P.aiPressure(s,team.id,id,at)>0){aiPressureWeeks++;const c=a.cases[id];aiCases.add(team.id+':'+id+':'+c.peer+':'+c.first);}
   }
  }
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
   const n=root.OfficeBonds.score(ids[i],ids[j]);pairWeeks++;
   if(n>=35)alliedPairWeeks++;if(n<=-35)rivalPairWeeks++;
  }
  peakPairs=Math.max(peakPairs,Object.keys(s.bonds?.pairs||{}).length);
  peakPending=Math.max(peakPending,s.inbox.filter(m=>m.kind==='decision'&&!m.answer).length);
 }
 const r=play(seed,weeks,x=>{
  root=x;const G=x.OfficeGame,end=G.endWeek,answer=G.answer;
  G.endWeek=function(...args){const start=process.hrtime.bigint();const out=end.apply(this,args);const ms=Number(process.hrtime.bigint()-start)/1e6;elapsedMs+=ms;maxWeekMs=Math.max(maxWeekMs,ms);observe();return out;};
  G.answer=function(...args){const m=G.S.inbox.find(x=>x.id===args[0]);capture(m);const out=answer.apply(this,args);capture(m);return out;};
 },null,sourceTransform);
 const decisions={},answered={},politicalAnswers={},disputeOutcomes={};let mediatorOffered=0,mediatorSelected=0,travelOffered=0;for(const m of seen.values()){
  decisions[m.type]=(decisions[m.type]||0)+1;
  if(m.answer)answered[m.type]=(answered[m.type]||0)+1;
  if(m.mediatorOffered)mediatorOffered++;
  if(m.travelOffered)travelOffered++;
  if(String(m.type).startsWith('bond_')&&m.answer){const k=m.type+':'+m.answer;politicalAnswers[k]=(politicalAnswers[k]||0)+1;}
  if(String(m.answer||'').startsWith('mediate:'))mediatorSelected++;
 }
 for(const status of disputes.values())disputeOutcomes[status]=(disputeOutcomes[status]||0)+1;
 return {seed,requestedWeeks:weeks,weeks:r.stats.weeks,matches:r.stats.matches,
  observationsIncludingReloadWeek:observations,pairWeeks,alliedPairWeeks,rivalPairWeeks,peakPairs,peakPending,
  decisions,answered,mediatorOffered,mediatorSelected,travelOffered,politicalAnswers,disputeOutcomes,rumourReports:reports.size,
  directedPairWeeks,evidencedPairWeeks,professionalPairWeeks,cautionPairWeeks,envyPairWeeks,saturatedAxisWeeks,mentorWeeks,circleWeeks,travelWeeks,retentionWeeks,aiPressureWeeks,aiCases:aiCases.size,
  peakActiveDisputes,politicalPendingPeak,peakRelations,peakPoliticsBytes,peakSaveBytes,
  meanWeekMs:Math.round(elapsedMs/Math.max(1,observations)),maxWeekMs:Math.round(maxWeekMs),
  predicted:r.stats.predicted,skippedPredictions:r.stats.skipped,bids:r.stats.bids,sold:r.stats.sold,released:r.stats.released,
  politicalIssues:[...issues],problems:r.problems,systemErrors:root.OfficeGame.S.systemErrors||[]};
}
if(require.main===module){
 const weeks=Number(process.argv[2]||48),seeds=(process.argv[3]||'13,27,41,91').split(',').map(Number);
 if(!Number.isInteger(weeks)||weeks<1||weeks>480||seeds.some(x=>!Number.isSafeInteger(x)||x<1))throw Error('Usage: node tools/backstage-politics-career-audit.cjs [1-480 weeks] [comma-separated positive seeds]');
 const rows=seeds.map(seed=>run(seed,weeks));console.log(JSON.stringify(rows,null,2));
 if(rows.some(r=>r.problems.length||r.systemErrors.length||r.politicalIssues.length))process.exitCode=1;
}
module.exports={run};
