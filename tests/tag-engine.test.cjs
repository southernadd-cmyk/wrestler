'use strict';
// Phase C: the tag match engine judges and resolves the whole four-person match.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
// Tag offers come in the weekly round; a new team gets a first look on forming.
function firstOffer(r,s,id){const B=r.OfficeTagBookings;for(let i=0;i<10;i++){B.makeOffers(s,r.OfficeGame.rand,{only:id});const o=B.offers(s,id)[0];if(o)return o;}return null;}
function reach(G,week){while(G.abs()<week)G.endWeek();}
function boot(seed=43){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
function fixture(r,seed){
 const s=r.OfficeGame.S,[a,b]=s.tagTeams.teams;
 return {cid:'engine-'+seed,seed,p:json(s.promoters[0]),slot:'main',minutes:14,finish:'win_clean',
  teams:[a,b].map(t=>({id:t.id,name:t.name,members:t.members.map(id=>({...r.OfficeTagCircuit.worker(s,id),fatigue:30}))}))};
}
function run(r,T){let n=0;while(!T.done&&n++<2000){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}return T;}

// C1: the rating sees every pairing's work; sequences never link across a tag.
{
 let tagged=0,widened=0;
 for(const seed of [3,11,36,901,7712,9301,4242,5150]){
  const r=boot(),E=r.OfficeMatch,T=run(r,r.OfficeTagMatch.create(fixture(r,seed))),g=T.M.graph;
  assert.ok(T.done,'bout completes at seed '+seed);
  const tags=T.events.filter(e=>e.id==='tag_contact').length;
  assert.equal(T.segment||0,tags,'one segment per tag at seed '+seed);
  assert.ok((g.archive||[]).every(e=>Number.isInteger(e.seg)&&e.seg>=1&&e.seg<=tags),'archived events carry their pairing at seed '+seed);
  if(!tags)continue;
  tagged++;
  const isAction=e=>r.OfficeMatch.GRAPH.A[e.id]&&e.preControl;
  const all=[...g.archive,...g.events].filter(isAction),c=T.M.final.psychology.construction;
  assert.equal(c.actions,all.length,'construction grades every action in the match at seed '+seed);
  if(c.actions>g.events.filter(isAction).length)widened++;
  // Recount links with the segment rule: never across a tag.
  let links=0;for(let i=1;i<all.length;i++){const p=all[i-1],e=all[i];
   if(p.seg===e.seg&&p.control===e.preControl&&p.preControl===p.control&&e.preControl===e.control&&e.t>=p.t&&e.t-p.t<=30&&
      r.OfficeMatch.GRAPH.A[p.id].next.some(([to])=>to===e.id))links++;}
  assert.equal(c.linkedPairs,links,'linked pairs respect tag boundaries at seed '+seed);
  const damage=Object.values(T.people).reduce((n,p)=>n+(p.graph.damage||0),0);
  assert.equal(c.workedDamage,damage,'worked damage covers all four wrestlers at seed '+seed);
 }
 assert.ok(tagged>=4,'most seeded bouts include tags ('+tagged+')');
 assert.ok(widened>=tagged-1,'the rating now sees earlier pairings, not only the last one');
 console.log('PASS C1 whole-match rating: '+tagged+' tagged bouts, archive per tag, no cross-tag links, four-person damage');
}

// C2: each legal opponent is worked over for their own weakness.
{
 let retargeted=0,changed=0;
 for(const seed of [3,11,36,901,7712,9301,4242,5150]){
  // Opposing partners with different weaknesses: a technician (knee) and a brawler (ribs).
  const r=boot(),fx=fixture(r,seed);fx.teams[1].members[0].style='Technical';fx.teams[1].members[1].style='Brawl';
  for(const m of fx.teams[1].members)m.sub=false;
  const T=r.OfficeTagMatch.create(fx);let n=0;
  while(!T.done&&n++<2000){
   const before=T.legal.f,was=T.M.story?.target;r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);
   if(!T.done&&T.legal.f!==before){assert.equal(T.M.story.target,r.OfficeMatch.storyTarget(T.M),'target follows the new legal opponent at seed '+seed);retargeted++;if(T.M.story.target!==was)changed++;}
  }
 }
 assert.ok(retargeted>0,'opponents tagged during the seeded bouts');
 assert.ok(changed>0,'some tags bring in an opponent with a different weakness');
 console.log('PASS C2 story target follows each legal opponent ('+retargeted+' opponent tags, '+changed+' new targets)');
}

// C3: an unagreed tag match runs on the same default plan as a singles match.
{
 const leashFor=(kitEgo)=>{
  const r=boot(),G=r.OfficeGame,B=r.OfficeTagBookings;
  assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
  for(const id of ['kit','sol']){const w=G.W(id);w.psych=80;w.ego=50;}
  G.W('kit').ego=kitEgo;
  const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team,o=firstOffer(r,G.S,t.id),c=B.book(G.S,o.key).booking;
  reach(G,c.week);const T=B.start(G.S,c.id),starter=G.W(c.aMembers[0]);
  assert.equal(T.M.planId,r.OfficeData.STYLE_PLAN[starter.style],'style plan follows the starting wrestler');
  assert.deepEqual(JSON.parse(JSON.stringify(G.defaultPlan([starter]))).game,T.M.planId);
  return T.M.leash;
 };
 assert.equal(leashFor(50),'free','two trusted veterans get a free leash, as a singles veteran would');
 assert.equal(leashFor(90),'script','one big ego keeps the team on the script');
 console.log('PASS C3 tag matches use the shared default plan: style from the starter, free leash only when both partners earn it');
}

// C4: tag bookings use the singles finish catalogue, and DQs never move the belts.
{
 const counts={};
 for(const seed of [3,11,17,36,43,91,901,4242,5150,7712,9301,1234,777,2024,31337,6]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings;
  if(G.sign('kit')||G.sign('sol'))continue;
  const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
  firstOffer(r,G.S,t.id);
  for(const o of B.offers(G.S,t.id)){
   counts[o.finish]=(counts[o.finish]||0)+1;
   assert.ok(r.OfficeData.FINISHES[o.finish],'a known booked finish');
  }
 }
 for(const f of ['win_clean','win_dirty','lose_protected','lose_clean'])assert.ok(counts[f]>0,'tag offers include '+f+' ('+JSON.stringify(counts)+')');
 for(const [finish,side] of [['win_dq','w'],['lose_dq','f'],['win_dirty','w']]){
  let seen=0;
  for(const seed of [3,11,36,901]){
   const r=boot(),fx={...fixture(r,seed),finish},T=run(r,r.OfficeTagMatch.create(fx));
   if(T.final.outcome!=='booked')continue;seen++;
   assert.equal(T.final.winnerSide,side,finish+' gives the booked side the win at seed '+seed);
   if(finish.endsWith('_dq'))assert.equal(T.final.finish,'dq',finish+' is read as a disqualification at seed '+seed);
   else{assert.ok(['pinfall','submission'].includes(T.final.finish));assert.ok(Object.values(T.final.legalAtBell).includes(T.final.scorer),'a legal wrestler scores the dirty win');}
  }
  assert.ok(seen>0,finish+' delivered as booked at least once');
 }
 // A disqualification in a tag title match retains the belts, as in singles.
 {
  const r=boot(43),G=r.OfficeGame,C=r.OfficeTagCircuit,s=G.S,pid=C.PROMOTIONS[0],held=C.title(s,pid);
  assert.ok(held,'a tag champion exists');
  const champ=s.tagTeams.teams.find(t=>t.id===held.holder),rival=s.tagTeams.teams.find(t=>t.id!==champ.id&&t.owner!==champ.owner&&C.rank(s,pid).some(x=>x.id===t.id));
  const m={id:'dq-test',pid,week:G.abs(),a:rival.id,b:champ.id,aMembers:rival.members.slice(),bMembers:champ.members.slice(),participants:[...rival.members,...champ.members],title:true,winner:rival.id,finish:'dq',minutes:12,slot:'main'};
  const res=C.record(s,m,{stars:3,condition:{}});
  assert.equal(res.titleChanged,false,'a DQ win does not transfer the tag titles');
  assert.equal(C.title(s,pid).holder,champ.id);
 }
 console.log('PASS C4 tag finishes: clean, dirty, protected and booked DQ finishes; DQ never moves the belts '+JSON.stringify(counts));
}

// C5: partner saves and hot-tag double-teams are witnessed team moments with real costs.
{
 let saves=0,doubles=0;
 for(const seed of [3,11,36,901,7712,9301,4242,5150,17,91,1234,777]){
  const r=boot(),T=r.OfficeTagMatch.create(fixture(r,seed));let n=0;
  const allLines=[];
  while(!T.done&&n++<2500){
   const legalBefore={...T.legal},people=json(T.people),f=r.OfficeTagMatch.next(T);
   if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);
   for(const e of f?.events||[]){
    if(e.id==='partner_save'){
     saves++;
     const side=e.side,members=T.sides[side].members;
     assert.ok(members.includes(e.saver)&&members.includes(e.defender)&&e.saver!==e.defender,'the defender’s own partner makes the save');
     assert.equal(legalBefore[side],e.defender,'the save protects the legal wrestler');
     assert.equal(people[e.saver].location,'apron','the saver came from the apron');
     assert.ok(T.people[e.saver].stamina<=people[e.saver].stamina,'a save costs the saver');
     const at=f.lines.findIndex(l=>l.textureId==='tag-partner-save');
     assert.ok(at>0&&!f.lines.some(l=>l.textureId==='earned-nearfall-kickout'),'the save replaces the kick-out line');
    }
    if(e.id==='double_team'){
     doubles++;
     assert.deepEqual(json(e.by).sort(),json(T.sides[e.side].members).sort(),'both partners take part');
     assert.ok(T.sides[e.side==='w'?'f':'w'].members.includes(e.on),'the opponent is hit');
     assert.ok((T.people[e.on].graph.damage||0)>(people[e.on].graph.damage||0),'the double-team lands damage');
     assert.equal(T.M.story.control,e.side,'the fresh partner keeps the advantage');
    }
   }
   allLines.push(...(f?.lines||[]));
  }
  for(const [id,c] of Object.entries(T.final.condition))assert.equal(c.saves,T.events.filter(e=>e.id==='partner_save'&&e.saver===id).length,'final record counts '+id+'’s saves');
 }
 assert.ok(saves>0&&doubles>0,'saves ('+saves+') and double-teams ('+doubles+') happen in seeded bouts');
 // Same seed, same moments, including across a save/restore.
 const a=run(boot(),(()=>{const r=boot();return r.OfficeTagMatch.create(fixture(r,4242));})());
 const r2=boot();let T=r2.OfficeTagMatch.create(fixture(r2,4242)),n=0;
 while(!T.done&&n++<2500){r2.OfficeTagMatch.next(T);if(T.M.decision)r2.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);if(n%9===0)T=r2.OfficeTagMatch.restore(json(T));}
 assert.deepEqual(json(T.events.filter(e=>['partner_save','double_team'].includes(e.id))),json(a.events.filter(e=>['partner_save','double_team'].includes(e.id))),'team moments are deterministic across restore');
 console.log('PASS C5 partner saves ('+saves+') and double-teams ('+doubles+'): right people, real costs, replaced kick-outs, deterministic resume');
}

// C5: illegal interference from the apron, only when the plan or ego allows it.
{
 let mine=0;
 for(const seed of [3,11,36,901,7712,9301,4242,5150,17,91,1234,777,2024,6,8,13]){
  const r=boot(),fx={...fixture(r,seed),finish:'win_dirty'},T=run(r,r.OfficeTagMatch.create(fx));
  const shots=T.events.filter(e=>e.id==='illegal_interference');
  for(const e of shots){
   const members=T.sides[e.side].members;
   assert.ok(members.includes(e.by),'the cheat comes from the side’s own partner');
   assert.ok(T.sides[e.side==='w'?'f':'w'].members.includes(e.on),'an opponent is hit');
   if(e.side==='w')mine++;
  }
  for(const id of Object.keys(T.people))assert.ok(shots.filter(e=>e.by===id).length<=2,'at most two cheap shots each');
  if(T.final.outcome==='booked')assert.equal(T.final.winnerSide,'w','interference never overturns the booked result');
  if(shots.some(e=>e.side==='w')){
   const fin=r.OfficeTagBookings.resultOf({participants:[...T.sides.w.members,...T.sides.f.members],aMembers:T.sides.w.members},T);
   assert.equal(fin.evidence?.dirty?.w,true,'apron cheating is the team’s dirty work in settlement');
  }
 }
 assert.ok(mine>0,'a team booked to win dirty cheats from the apron sometimes ('+mine+')');
 // A clean, scripted team never cheats.
 for(const seed of [3,11,36,901,7712,9301]){
  const r=boot(),T=run(r,r.OfficeTagMatch.create({...fixture(r,seed),finish:'win_clean'}));
  assert.equal(T.events.filter(e=>e.id==='illegal_interference'&&e.side==='w').length,0,'no unagreed cheating by your team at seed '+seed);
 }
 console.log('PASS C5 illegal interference: only with a dirty plan or a big ego, right people, capped, never decides the result, counts as dirty work ('+mine+' by your team)');
}

// Called spots must be witnessed for the named legal worker or both partners.
{
 let solo=0,tandem=0;
 for(const seed of [3,11,36,901,7712,9301,4242,5150]){
  const r=boot(),E=r.OfficeTagMatch,fx=fixture(r,seed),members=fx.teams[0].members;
  const opts=E.calledOptions(members),individual=opts.find(x=>x.actor===members[0].id&&x.move==='st_forearm'),double=opts.find(x=>!x.actor);
  assert.ok(individual&&double,'both individual and tandem choices are offered');
  assert.deepEqual(json(E.cleanCalls(members,['solo:other:st_forearm','team:bogus:0',null])),[null,null,null]);
  fx.tagPlan={tags:'quick',calledSpots:[individual.key,double.key,null]};
  let T=E.create(fx),steps=0;
  while(!T.done&&steps++<2000){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);if(steps%19===0)T=E.restore(json(T));}
  assert.ok(T.done);
  assert.equal(T.final.calledSpots.length,2);
  for(const call of T.final.calledSpots){
   if(!call.delivered)continue;
   const ev=T.events.find(e=>e.seq===call.delivered.seq);
   assert.ok(ev,'credited spot has a real receipt');
   assert.equal(ev.t,call.delivered.t);
   const window=E.CALL_WINDOWS[call.slot];
   assert.ok(ev.t/T.M.len>=window.from&&ev.t/T.M.len<window.to);
   if(call.actor){assert.equal(ev.id,call.move);assert.equal(ev.participants.w,call.actor);assert.equal(ev.preControl,'w');solo++;}
   else{assert.equal(ev.id,'double_team');assert.equal(ev.side,'w');assert.equal(ev.move,call.move);tandem++;}
  }
 }
 assert.ok(solo>0,'at least one called solo move lands');
 assert.ok(tandem>0,'at least one called double-team lands');
 console.log('PASS tag called spots: '+solo+' individual and '+tandem+' tandem deliveries verified against receipts');
}
