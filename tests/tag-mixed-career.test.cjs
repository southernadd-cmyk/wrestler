'use strict';
// Three-season mixed-career integration regression. Actual engines, offers,
// decisions and settlements in a single shared career, not paired simulations.
// Large opening cash isolates state integrity from the separate economic audit.
const assert=require('node:assert/strict');
const {engine,check,bookingLedger}=require('./_world.cjs');
const {promoBanks}=require('./_source.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const absolute=h=>(h.season-1)*16+h.week;

function run(seed){
 const {root:r}=engine(seed,null,{features:{tagTeams:true}});
 const G=r.OfficeGame,D=r.OfficeData,B=r.OfficeTagBookings,TT=r.OfficeTagTeams,C=r.OfficeTagCircuit,E=r.OfficeMatch,TE=r.OfficeTagMatch;
 G.fresh();G.S.cash=100000;
 const counts={weeks:0,singles:0,tags:0,mixedShows:0,reloads:0,decisions:0,negotiations:0,releases:0,formations:0,aftermath:0,aiTags:0};
 let tagId=null;
 // M1C: every show date across formats, including this week's own results.
 const ledger=bookingLedger(r,'mixed career '+seed);
 const seen=new Set(),must=(v,m)=>assert.ok(v,'seed '+seed+' week '+G.abs()+': '+m);
 function answer(){
  for(let n=0;n<50;n++){
   const m=G.pending()[0];if(!m)return;
   const ordered=[...m.options].sort((a,b)=>Number(!/listen|stay|keep|rest|calm|decline/i.test(a.id))-Number(!/listen|stay|keep|rest|calm|decline/i.test(b.id)));
   for(const o of ordered){G.answer(m.id,o.id);if(m.answer)break;}
   must(m.answer,'inbox decision '+m.dtype);counts.decisions++;
  }
  assert.fail('inbox failed to clear');
 }
 function verify(s){
  assert.deepEqual(check(r,s,'mixed career '+seed+' '+G.abs()),[]);
  assert.deepEqual(ledger.observe(s),[]);
  const teams=s.tagTeams.teams.filter(t=>['active','paused'].includes(t.status)),teamMembers=new Set();
  for(const t of teams)for(const id of t.members){
   must(!teamMembers.has(id),'worker is in two active partnerships '+id);teamMembers.add(id);
   assert.equal(TT.stableOf(s,id),t.owner,'ownership agrees with partnership');
   assert.equal(G.W(t.id),undefined,'team cannot resolve as wrestler');
  }
  for(const pid of C.PROMOTIONS){
   const h=s.tagCircuit.promotions[pid].title;
   if(h.holder)must(teams.some(t=>t.id===h.holder),'invalid tag champion '+pid);
  }
  const bookings=[...s.card,...s.futureBookings,...s.tagBookings.fixtures.filter(c=>c.status==='signed')];
  const reserved=new Set();
  for(const c of bookings){
   const tag=c.format==='tag',week=c.eventAbs??c.week;
   const ids=tag?c.participants:[c.wid,c.rid];
   must(week>=G.abs(),'past signed date '+c.id);
   must(new Set(ids).size===(tag?4:2),'duplicate participant within '+c.id);
   for(const id of ids){
    const key=week+':'+id;must(!reserved.has(key),'signed double booking '+key);reserved.add(key);
   }
   if(tag){
    must(teams.some(t=>t.id===c.a&&t.owner==='player'&&t.status==='active'),'missing player partnership '+c.id);
    must(teams.some(t=>t.id===c.b&&t.owner!=='player'&&t.status==='active'),'missing rival partnership '+c.id);
    for(const id of c.aMembers)must(G.W(id)&&G.W(id).restWeek!==week,'invalid own participant '+id);
   }
  }
  const week=s.territory.lastResults?.week,actual=new Set();
  function record(ids,label){for(const id of ids){must(!actual.has(id),'actual double booking '+id+' '+label);actual.add(id);}}
  if(Number.isInteger(week)){
   for(const m of s.territory.lastResults.matches||[])record([m.a,m.b],m.id);
   for(const m of s.territory.lastResults.tagMatches||[]){record(m.participants,m.id);counts.aiTags++;}
   for(const h of s.history.filter(h=>absolute(h)===week))record(h.format==='tag'?h.participants:[h.wid,h.rid],h.cid);
  }
  must(new Set(s.history.map(h=>h.cid)).size===s.history.length,'duplicate history receipt');
  for(const h of s.history.filter(h=>h.format==='tag')){
   must(h.members?.w?.length===2&&h.members?.f?.length===2,'incomplete tag history');
   for(const id of h.members.w)must(G.historyOwnMember(h,id),'missing participant credit '+id);
  }
 }
 function playTag(s,c,wk){
  const plan=B.plan(s,c.id,{game:'safe',talk:'calm',tags:'normal',starter:c.aMembers[wk%2]},{insist:true});
  must(plan.plan,'tag plan unavailable');
  const TP=r.OfficeTagPromo,st=TP.begin(s,c.id,{banks:promoBanks(...TP.bankIds(c))});
  for(let n=0;n<24&&st.stage!=='done';n++){const o=TP.choices(st)[0];must(o&&TP.choose(st,o.id),'tag promo choice');}
  assert.equal(st.stage,'done');B.promoDone(s,c.id,TP.result(st));
  const T=B.start(s,c.id);
  for(let n=0;n<9000&&!T.done;n++){if(T.M.decision&&!T.M.queue.length)TE.resolve(T,T.M.decision.options[0].id);TE.next(T);}
  must(T.done,'tag bout did not finish');G.atomicSettlement(()=>B.settle(s,c.id));
  const A=r.OfficeTagAfter;A.begin(s,c.id);
  for(let n=0;n<24;n++){const v=A.view(s,c.id);if(v.stage==='done')break;const o=v.options.find(o=>o.id==='none'||o.id==='walk')||v.options[0];must(o&&A.choose(s,c.id,o.id),'tag aftermath choice');counts.aftermath++;}
  assert.equal(A.view(s,c.id).stage,'done');
  const cash=s.cash;must(B.settle(s,c.id).already,'tag duplicate settlement guard');assert.equal(s.cash,cash);
  counts.tags++;
 }
 function playSingles(s,c,wk){
  const w=G.W(c.wid),f=G.F(c.rid),p=G.P(c.pid),prep=G.matchPreparation(w);
  must(w&&f&&p,'invalid singles contract');
  const P=r.OfficeStory.Graph,st=P.begin(c,w,f,G.feud(w.id,f.id));
  for(let n=0;n<24&&st.stage!=='done';n++){const o=P.choices(st.stage,st)[0];must(o,'singles promo choice');P.choose(st,o.id);}
  assert.equal(st.stage,'done');
  const M=E.create({cid:c.id,w:{...w,fatigue:Math.min(100,w.fatigue+prep.trainingFatigue)},f,p,slot:c.slot,minutes:c.minutes,finish:c.finish,stip:c.stip||null,seed:seed+wk*103+counts.singles,plan:{game:'safe',leash:'script',talk:'calm'},preparation:prep.preparation,promo:P.result(st),feudHeat:G.feud(w.id,f.id)?.heat||0,memory:r.OfficeMemory.context(w.id,f.id)});
  for(let n=0;n<9000&&!M.done;n++){if(M.decision&&!M.queue.length)E.resolve(M,M.decision.options[0].id);E.next(M);}
  must(M.done,'singles bout did not finish');G.applyResult(c,M.final);
  const A=r.OfficeAfter,after=A.begin(c,M.final);
  for(let n=0;n<24&&after.stage!=='done';n++){
   const options=A.view(after).options,o=options.find(o=>o.id==='none'||o.id==='walk')||options[0];must(o,'singles aftermath choice');
   if(after.stage==='angle')A.choose(after,o.id);else if(after.stage==='follow')A.continueAngle(after,o.id);else A.speak(after,o.id);counts.aftermath++;
  }
  assert.equal(after.stage,'done');const cash=s.cash;G.applyResult(c,M.final);assert.equal(s.cash,cash);
  counts.singles++;
 }
 for(let wk=0;wk<48;wk++){
  let s=G.S,week=G.abs();must(!s.over,'career prematurely ended');
  answer();
  // Exercise release with actual ownership churn, rather than altering contracts.
  if(wk>0&&wk%12===0&&s.roster.length>=3){
   const t=tagId&&TT.get(s,tagId),id=t?.status==='active'?t.members[1]:s.roster[0].id;
   if(G.W(id)){G.release(id);counts.releases++;}
  }
  for(const f of s.free.filter(w=>D.divisionOf(w)==='men'&&!w.injury).sort((a,b)=>a.fee-b.fee)){
   if(s.roster.length>=4)break;G.sign(f.id);
  }
  let t=tagId&&TT.get(s,tagId);
  if(t?.status==='paused')TT.resume(s,t.id);
  if(!t||t.status==='split'){
   const pair=s.roster.filter(w=>!TT.teamOf(s,w.id)&&!w.injury).slice(0,2);
   if(pair.length===2){const created=TT.create(s,pair[0].id,pair[1].id,'Mixed audit '+wk);if(created.team){tagId=created.team.id;counts.formations++;}}
  }
  t=tagId&&TT.get(s,tagId);
  for(const w of s.roster)if(!w.injury&&!w.program)G.setTraining(w.id,'rest');
  if(t?.status==='active'){
   if(!B.offers(s,t.id).length)B.makeOffers(s,G.rand,{only:t.id});
   for(const o of B.offers(s,t.id).filter(o=>!o.tagProgramme&&o.week<=week+1).sort((a,b)=>a.week-b.week)){
    if(wk%4===0&&s.focus>0){const meet=G.meeting(o.id,t.id);if(!meet.error)counts.negotiations++;}
    if(B.book(s,o.id).booking)break;
   }
  }
  for(const o of s.offers.filter(o=>!B.isTagOffer(o)&&!o.programme&&o.eventAbs<=week+1).sort((a,b)=>a.eventAbs-b.eventAbs)){
   const w=s.roster.find(w=>!t?.members.includes(w.id)&&D.divisionOf(w)===D.divisionOf(o.rid)&&G.availableAt(w,o.eventAbs)&&(!o.wid||o.wid===w.id)&&(!o.talk||o.talk.wid===w.id));
   if(w)G.book(o.id,w.id);
  }
  verify(s);
  let singles=0,tags=0;
  const due=[...s.card,...B.pending(s)].sort((a,b)=>D.SLOTS[a.slot].rank-D.SLOTS[b.slot].rank);
  for(const c of due){
   answer();
   const tag=c.format==='tag';
   if(tag?!B.pending(s).some(x=>x.id===c.id):!s.card.some(x=>x.id===c.id))continue;
   if(tag){playTag(s,c,wk);tags++;}else{playSingles(s,c,wk);singles++;}
   must(!seen.has(c.id),'duplicate career match ID '+c.id);seen.add(c.id);
   assert.equal(s.history.filter(h=>h.cid===c.id).length,1);
  }
  if(singles&&tags)counts.mixedShows++;
  assert.deepEqual(ledger.observe(s),[],'match night agrees with the circuit');
  answer();must(G.save()!==false,'save failed');
  const history=s.history.map(h=>h.cid),cash=s.cash;
  must(G.load(),'load failed');s=G.S;assert.deepEqual(json(s.history.map(h=>h.cid)),json(history));assert.equal(s.cash,cash);counts.reloads++;
  G.endWeek();assert.equal(G.abs(),week+1);counts.weeks++;
  verify(G.S);
 }
 assert.equal(counts.weeks,48);assert.equal(counts.reloads,48);
 must(counts.singles>=8&&counts.tags>=8&&counts.mixedShows>=3,'both formats must actually play together '+JSON.stringify(counts));
 must(counts.releases>=3&&counts.formations>=2&&counts.decisions>0&&counts.negotiations>0&&counts.aftermath>0&&counts.aiTags>0,'integration paths must be exercised '+JSON.stringify(counts));
 return {...counts,ledger:ledger.stats};
}
for(const seed of [43,91])console.log('MIXED CAREER '+seed+' '+JSON.stringify(run(seed)));
