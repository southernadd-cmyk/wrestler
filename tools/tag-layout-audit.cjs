'use strict';
// TP9: paired, reproducible audit of TP8 versus the same engine with the
// additional objective advice disabled. No mocked actions, inflated ratings
// or forced finishes; the existing layout intent stays active in both arms.
const assert=require('node:assert/strict');
const {engine}=require('../tests/_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const seeds=[3,11,36,901,7712,9301,4242,5150,17,43,91,27];
const layouts=['balanced','comeback','isolate','sprint','tandem','struggle'];
const scenarios=[
 {minutes:8,game:'story',fatigue:[25,5,20,5],chemistry:50,finish:'win_clean'},
 {minutes:12,game:'technical',fatigue:[45,5,10,20],chemistry:70,finish:'lose_clean'},
 {minutes:14,game:'brawl',fatigue:[15,20,40,5],chemistry:35,finish:'win_clean'},
 {minutes:10,game:'spots',fatigue:[35,5,25,10],chemistry:55,finish:'lose_clean'}
];
function boot(seed,mode){
 const transform=mode==='adaptive'?null:src=>{
  const showcase='const TP11_TUNING=true;';
  assert.equal(src.split(showcase).length,2,'exactly one TP11 tuning flag');
  src=src.replace(showcase,'const TP11_TUNING=false;');
  if(mode==='tp10')return src;
  const tuning='const TP10_TUNING=true;';
  assert.equal(src.split(tuning).length,2,'exactly one TP10 tuning flag');
  src=src.replace(tuning,'const TP10_TUNING=false;');
  const marker='function objectiveAdvice(T){';
  assert.equal(src.split(marker).length,2,'exactly one adaptive advice entry');
  return src.replace(marker,marker+'return null;');
 };
 const {root:r}=engine(seed,transform,{features:{tagTeams:true}});
 r.OfficeGame.fresh();return r;
}
function fixture(r,seed,i){
 const s=r.OfficeGame.S,sc=scenarios[i%scenarios.length];
 const teams=s.tagTeams.teams.filter(t=>t.status==='active');
 assert.ok(teams.length>=2);
 const a=teams[i%teams.length],b=teams[(i+1+Math.floor(i/teams.length))%teams.length];
 const pair=a.id===b.id?[a,teams[(i+1)%teams.length]]:[a,b];
 return {cid:'tp9-'+seed,seed,p:json(s.promoters[i%s.promoters.length]),slot:'mid',minutes:sc.minutes,finish:sc.finish,
  plan:{game:sc.game,leash:'script',talk:'none'},
  teams:pair.map((t,j)=>({id:t.id,name:t.name,identity:true,chemistry:sc.chemistry,
   members:t.members.map((id,k)=>({...json(r.OfficeTagCircuit.worker(s,id)),fatigue:sc.fatigue[j*2+k]}))}))};
}
function bout(r,o,layout){
 const E=r.OfficeTagMatch,T=E.create({...json(o),tagPlan:{layout,tags:'normal'}});
 let steps=0;
 while(!T.done&&steps++<2000){
  E.next(T);
  if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);
 }
 const label=o.seed+' '+layout;
 assert.ok(T.done,label+' terminates');
 const f=T.final,p=f.performance.sides,objectives=E.report(T).tag.plan.objectives;
 assert.equal(objectives.length,3,label);
 assert.ok(Number.isFinite(f.stars)&&f.stars>=0&&f.stars<=5,label+' rating range');
 assert.equal(f.stars,T.M.final.stars,label+' no extra assessment stars');
 if(f.outcome==='booked')assert.equal(f.winnerSide,o.finish.startsWith('win')?'w':'f',label+' booked outcome');
 if(f.scorer)assert.equal(f.scorer,f.legalAtBell[f.winnerSide],label+' legal scorer');
 for(const e of T.events.filter(e=>e.id==='tag_contact')){
  assert.ok(e.refereeSaw&&e.from!==e.to&&e.after[e.side]===e.to&&e.before[e.side]===e.from,label+' genuine tag');
 }
 for(const obj of objectives)for(const e of obj.evidence){
  assert.ok(T.events.some(x=>x.seq===e.seq&&x.id===e.id),label+' real objective evidence');
  assert.ok(e.t/T.M.len>=obj.from&&(obj.phase===2?e.t/T.M.len<=obj.to:e.t/T.M.len<obj.to),label+' objective timing');
 }
 const n=k=>(p.w[k]||0)+(p.f[k]||0);
 return {seed:o.seed,layout,minutes:o.minutes,finish:o.finish,objectives:Array.from(objectives,x=>x.status),
  witnessed:objectives.filter(x=>x.status==='witnessed').length,
  reached:objectives.filter(x=>x.status!=='not-reached').length,
  tags:n('tags'),ourTags:p.w.tags,isolated:p.w.isolations,opponentIsolated:p.f.isolations,
  ourCutoffs:p.w.cutoffsMade,ourRotations:p.w.rotations,ourHotTags:p.w.hotTags,
  ourComebacks:p.w.payoffs,ourTandems:p.w.tandems,ourSaves:p.w.saves,
  ourRallyStarts:T.events.filter(e=>e.id==='tag_comeback_start'&&e.side==='w').length,
  ourRallyHits:T.events.filter(e=>e.id==='tag_comeback_hit'&&e.side==='w').length,
  allWorked:p.w.bothWorked&&p.f.bothWorked?1:0,stars:f.stars,botches:f.botches,
  booked:f.outcome==='booked'?1:0,outcome:f.outcome};
}
const keys=['witnessed','reached','tags','ourTags','isolated','opponentIsolated','ourCutoffs','ourRotations','ourHotTags','ourComebacks','ourRallyStarts','ourRallyHits','ourTandems','ourSaves','allWorked','stars','botches','booked'];
const round=x=>Math.round(x*1000)/1000;
function summarize(rows){
 const result={};
 for(const layout of layouts){
  const group=rows.filter(x=>x.layout===layout),n=group.length;
  result[layout]={matches:n,...Object.fromEntries(keys.map(k=>[k,round(group.reduce((v,x)=>v+x[k],0)/n)])),
   delivery:round(group.reduce((v,x)=>v+x.witnessed,0)/group.reduce((v,x)=>v+x.reached,0)),
   phaseDelivery:[0,1,2].map(i=>({witnessed:group.filter(x=>x.objectives[i]==='witnessed').length,reached:group.filter(x=>x.objectives[i]!=='not-reached').length}))};
 }
 return result;
}
function run({count=12}={}){
 assert.ok(Number.isInteger(count)&&count>0&&count<=seeds.length);
 const rows={baseline:[],tp10:[],adaptive:[]};
 for(let i=0;i<count;i++){
  const seed=seeds[i],r=boot(seed,'adaptive'),b=boot(seed,'baseline'),previous=boot(seed,'tp10'),o=fixture(r,seed,i);
  for(const layout of layouts){
   rows.baseline.push(bout(b,o,layout));rows.tp10.push(bout(previous,o,layout));rows.adaptive.push(bout(r,o,layout));
   if(!['comeback','tandem'].includes(layout))assert.deepEqual(rows.adaptive.at(-1),rows.tp10.at(-1),'TP11 leaves '+layout+' unchanged at seed '+seed);
  }
 }
 const baseline=summarize(rows.baseline),tp10=summarize(rows.tp10),adaptive=summarize(rows.adaptive);
 const comparison=Object.fromEntries(layouts.map(l=>[l,{deliveryDelta:round(adaptive[l].delivery-baseline[l].delivery),
  ...Object.fromEntries(keys.map(k=>[k,round(adaptive[l][k]-baseline[l][k])]))}]));
 const tuning=Object.fromEntries(layouts.map(l=>[l,{deliveryDelta:round(adaptive[l].delivery-tp10[l].delivery),...Object.fromEntries(keys.map(k=>[k,round(adaptive[l][k]-tp10[l][k])]))}]));
 return {matches:rows.adaptive.length+rows.baseline.length+rows.tp10.length,baseline,tp10,adaptive,comparison,tuning,rows};
}
if(require.main===module){
 const audit=run();
 console.log(JSON.stringify(process.argv.includes('--rows')?audit:{matches:audit.matches,baseline:audit.baseline,tp10:audit.tp10,adaptive:audit.adaptive,comparison:audit.comparison,tuning:audit.tuning},null,2));
}
module.exports={run};
