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
 const transform=mode==='variety'?null:src=>{
  const flag='const TP13D_TUNING=true;';assert.equal(src.split(flag).length,2);src=src.replace(flag,'const TP13D_TUNING=false;');
  if(mode==='teamwork'||mode==='tp13d-off')return src;
  const team='const TP13C_TUNING=true;';assert.equal(src.split(team).length,2);src=src.replace(team,'const TP13C_TUNING=false;');
  if(mode==='current'||mode==='tp13c-off')return src;
  const sprint='const TP13B_TUNING=true;';assert.equal(src.split(sprint).length,2);src=src.replace(sprint,'const TP13B_TUNING=false;');
  if(mode==='adaptive'||mode==='tp13b-off')return src;
  if(mode==='tp13a-off'){const flag='const TP13A_TUNING=true;';assert.equal(src.split(flag).length,2);return src.replace(flag,'const TP13A_TUNING=false;');}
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
function bout(r,o,layout,calls=[]){
 const E=r.OfficeTagMatch,T=E.create({...json(o),tagPlan:{layout,tags:'normal',...(calls.length?{calledSpots:calls}:{})}});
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
 for(const call of f.calledSpots||[]){
  if(!call.delivered)continue;
  const e=T.events.find(x=>x.seq===call.delivered.seq),window=E.CALL_WINDOWS[call.slot];
  assert.ok(e&&e.t===call.delivered.t&&e.t/T.M.len>=window.from&&e.t/T.M.len<window.to,label+' actual named spot in window');
  if(call.actor)assert.ok(e.graph&&e.id===call.move&&e.participants.w===call.actor,label+' named legal performer');
  else assert.ok(e.id==='double_team'&&e.moveKey===call.key&&e.side==='w',label+' exact combination');
 }
 const handovers=T.events.filter(e=>e.id==='tag_contact'&&e.side==='w'&&e.coordinatedHandover);
 const handoverHits=handovers.filter(e=>{
  const stop=T.events.find(x=>x.seq>e.seq&&x.id==='tag_contact');
  return T.events.some(x=>x.seq>e.seq&&(!stop||x.seq<stop.seq)&&x.t<=e.t+40&&x.graph&&x.participants?.w===e.to&&x.preControl==='w'&&x.control==='w'&&x.victim==='f'&&
   (r.OfficeMatch.GRAPH.A[x.id]?.down==='d'||r.OfficeMatch.GRAPH.A[x.id]?.focus>0||r.OfficeMatch.GRAPH.A[x.id]?.crowd>0)&&
   ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!x[k]||x[k]==='landed'));
 }).length;
 const attacks=T.events.filter(e=>{
  const q=r.OfficeMatch.GRAPH.A[e.id];
  return e.graph&&q&&!q.reverse&&!q.counterOf&&!q.blockOf&&['w','f'].includes(e.preControl)&&e.control===e.preControl&&
   ['strike','running','power','suplex','ground','neck','aerial','springboard','lucha','corner','rope','chain','submission'].includes(q.family)&&
   (q.down==='d'||q.focus>0||q.crowd>0)&&['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]==='landed');
 });
 const seenMoves=new Set(),repeatMoves=attacks.filter(e=>{const key=e.preControl+':'+e.id,repeat=seenMoves.has(key);seenMoves.add(key);return repeat;}).length;
 const n=k=>(p.w[k]||0)+(p.f[k]||0);
 return {seed:o.seed,layout,minutes:o.minutes,finish:o.finish,objectives:Array.from(objectives,x=>x.status),
  witnessed:objectives.filter(x=>x.status==='witnessed').length,
  reached:objectives.filter(x=>x.status!=='not-reached').length,
  tags:n('tags'),ourTags:p.w.tags,isolated:p.w.isolations,opponentIsolated:p.f.isolations,
  ourCutoffs:p.w.cutoffsMade,ourRotations:p.w.rotations,ourHotTags:p.w.hotTags,
  ourComebacks:p.w.payoffs,ourTandems:p.w.tandems,ourSaves:p.w.saves,
  ourRallyStarts:T.events.filter(e=>e.id==='tag_comeback_start'&&e.side==='w').length,
  ourRallyHits:T.events.filter(e=>e.id==='tag_comeback_hit'&&e.side==='w').length,
  attacks:attacks.length,uniqueAttacks:seenMoves.size,repeatMoves,tandems:n('tandems'),distinctTandems:n('distinctTandems'),repeatedTandems:n('repeatedTandems'),trademarks:n('trademarks'),
  handovers:handovers.length,handoverHits,cutoffsSuffered:p.w.cutoffsSuffered,
  called:(f.calledSpots||[]).length,calledLanded:(f.calledSpots||[]).filter(x=>x.delivered).length,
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
// A small paired diagnostic with three phase-valid representative catalogue
// calls, identical in both arms. This is not a browser planner replay.
function runNamed({count=6}={}){
 assert.ok(count>0&&count<=seeds.length);
 const previous=[],adaptive=[];
 for(let i=0;i<count;i++){
  const seed=seeds[i],r=boot(seed,'adaptive'),b=boot(seed,'tp13a-off'),o=fixture(r,seed,i);
  const E=r.OfficeTagMatch,[a,f]=o.teams,options=E.calledOptions(a.members,f.members);
  for(const layout of layouts){
   const used=new Set(),calls=E.CALL_WINDOWS.map((_,slot)=>{
    const actor=a.members[slot===0||slot===1&&layout==='comeback'?0:1].id;
    const available=E.optionsForSlot(options,slot).filter(x=>!used.has(x.key));
    const pick=(layout==='tandem'&&slot>0?available.find(x=>!x.actor):null)||
     available.find(x=>x.actor===actor&&x.move==='st_forearm')||
     available.find(x=>x.actor===actor&&x.kind==='offence'&&x.after<=E.CALL_WINDOWS[slot].from);
    assert.ok(pick,'named fixture has a valid call');used.add(pick.key);return pick.key;
   });
   previous.push(bout(b,o,layout,calls));adaptive.push(bout(r,o,layout,calls));
  }
 }
 const summary=rows=>Object.fromEntries(layouts.map(layout=>{
  const group=rows.filter(x=>x.layout===layout),sum=k=>group.reduce((v,x)=>v+x[k],0);
  return [layout,{matches:group.length,objectiveDelivery:round(sum('witnessed')/sum('reached')),calledDelivery:round(sum('calledLanded')/sum('called')),stars:round(sum('stars')/group.length),booked:sum('booked'),botches:sum('botches')}];
 }));
 return {matches:previous.length+adaptive.length,previous:summary(previous),adaptive:summary(adaptive)};
}
// Paired quick-fire audit: identical roster, seed, signed plan and calls.
function runSprint({count=12}={}){
 assert.ok(count>0&&count<=seeds.length);
 const rows={open:[],previous:[],current:[],namedPrevious:[],namedCurrent:[]};
 for(let i=0;i<count;i++){
  const seed=seeds[i],r=boot(seed,'current'),b=boot(seed,'tp13b-off'),o=fixture(r,seed,i);
  const E=r.OfficeTagMatch,[a,f]=o.teams,options=E.calledOptions(a.members,f.members),used=new Set();
  const calls=E.CALL_WINDOWS.map((_,slot)=>{
   const actor=a.members[slot===0?0:1].id,available=E.optionsForSlot(options,slot).filter(x=>!used.has(x.key));
   const pick=available.find(x=>x.actor===actor&&x.move==='st_forearm')||
    available.find(x=>x.actor===actor&&x.kind==='offence'&&x.after<=E.CALL_WINDOWS[slot].from);
   assert.ok(pick);used.add(pick.key);return pick.key;
  });
  rows.open.push(bout(r,o,'balanced'));rows.previous.push(bout(b,o,'sprint'));rows.current.push(bout(r,o,'sprint'));
  rows.namedPrevious.push(bout(b,o,'sprint',calls));rows.namedCurrent.push(bout(r,o,'sprint',calls));
 }
 const summary=group=>{
  const sum=k=>group.reduce((v,x)=>v+x[k],0);
  return {matches:group.length,tags:round(sum('tags')/group.length),tagsPer10Minutes:round(group.reduce((n,x)=>n+x.tags*10/x.minutes,0)/group.length),
   objectiveDelivery:round(sum('witnessed')/sum('reached')),phaseDelivery:[0,1,2].map(i=>group.filter(x=>x.objectives[i]==='witnessed').length),
   calledDelivery:sum('called')?round(sum('calledLanded')/sum('called')):null,stars:round(sum('stars')/group.length),booked:sum('booked'),botches:sum('botches'),allWorked:sum('allWorked')};
 };
 return {matches:Object.values(rows).reduce((n,x)=>n+x.length,0),...Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,summary(v)]))};
}
// Factorial comparison: same four wrestlers, fatigue, seed and opponent.
 // Vary chemistry independently of shared experience and compare old/new.
function runTeamwork({count=6}={}){
 assert.ok(count>0&&count<=seeds.length);
 const rows={};
 for(const chemistry of [35,80])for(const matches of [0,16])rows[chemistry+'-'+matches]={previous:[],current:[]};
 for(let i=0;i<count;i++){
  const seed=seeds[i],r=boot(seed,'teamwork'),b=boot(seed,'tp13c-off'),o=fixture(r,seed,i);
  for(const chemistry of [35,80])for(const matches of [0,16]){
   const f=json(o);f.teams[0].chemistry=chemistry;f.teams[0].broadcastContext={matches,wins:0};
   f.teams[1].chemistry=50;f.teams[1].broadcastContext={matches:4,wins:0};
   for(const layout of ['balanced','tandem']){
    const pair=rows[chemistry+'-'+matches];
    pair.previous.push(bout(b,f,layout));pair.current.push(bout(r,f,layout));
   }
  }
 }
 const summary=group=>{
  const sum=k=>group.reduce((n,x)=>n+x[k],0),avg=k=>round(sum(k)/group.length);
  return {matches:group.length,tags:avg('ourTags'),tandems:avg('ourTandems'),saves:avg('ourSaves'),cutoffsSuffered:avg('cutoffsSuffered'),rotations:avg('ourRotations'),
   handovers:sum('handovers'),handoverHits:sum('handoverHits'),objectiveDelivery:round(sum('witnessed')/sum('reached')),
   stars:avg('stars'),booked:sum('booked'),botches:sum('botches'),allWorked:sum('allWorked')};
 };
 return {matches:count*16,groups:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,{previous:summary(v.previous),current:summary(v.current)}]))};
}
// All six layouts, identical calls and workers. Half the seeds have
// three representative legal named spots; all teams have real career context.
function runVariety({count=6}={}){
 assert.ok(count>0&&count<=seeds.length);
 const previous=[],current=[];
 for(let i=0;i<count;i++){
  const seed=seeds[i],r=boot(seed,'variety'),b=boot(seed,'tp13d-off'),o=fixture(r,seed,i);
  for(const t of o.teams)t.broadcastContext={matches:10,wins:5};
  const E=r.OfficeTagMatch,[a,f]=o.teams,options=E.calledOptions(a.members,f.members);
  for(const layout of layouts){
   const used=new Set(),calls=i%2?E.CALL_WINDOWS.map((_,slot)=>{
    const actor=a.members[slot===0||slot===1&&layout==='comeback'?0:1].id;
    const available=E.optionsForSlot(options,slot).filter(x=>!used.has(x.key));
    const pick=(layout==='tandem'&&slot>0?available.find(x=>!x.actor):null)||
     available.find(x=>x.actor===actor&&x.move==='st_forearm')||
     available.find(x=>x.actor===actor&&x.kind==='offence'&&x.after<=E.CALL_WINDOWS[slot].from);
    assert.ok(pick);used.add(pick.key);return pick.key;
   }):[];
   previous.push(bout(b,o,layout,calls));current.push(bout(r,o,layout,calls));
  }
 }
 const summary=group=>{
  const sum=k=>group.reduce((n,x)=>n+x[k],0),avg=k=>round(sum(k)/group.length);
  return {matches:group.length,attacks:avg('attacks'),distinctAttacks:avg('uniqueAttacks'),repeatRate:round(sum('repeatMoves')/Math.max(1,sum('attacks'))),
   tandems:sum('tandems'),distinctTandems:sum('distinctTandems'),repeatedTandems:sum('repeatedTandems'),trademarks:sum('trademarks'),
   objectiveDelivery:round(sum('witnessed')/sum('reached')),calledDelivery:sum('called')?round(sum('calledLanded')/sum('called')):null,
   stars:avg('stars'),booked:sum('booked'),botches:sum('botches')};
 };
 return {matches:previous.length+current.length,previous:summary(previous),current:summary(current),
  layouts:Object.fromEntries(layouts.map(l=>[l,{previous:summary(previous.filter(x=>x.layout===l)),current:summary(current.filter(x=>x.layout===l))}]))};
}
module.exports={run,runNamed,runSprint,runTeamwork,runVariety};
