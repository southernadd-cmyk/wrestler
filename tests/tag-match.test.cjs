'use strict';
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
// Tag offers come in the weekly round; a new team gets a first look on forming.
function firstOffer(r,s,id){const B=r.OfficeTagBookings;for(let i=0;i<10;i++){B.makeOffers(s,r.OfficeGame.rand,{only:id});const o=B.offers(s,id)[0];if(o)return o;}return null;}
function reach(G,week){while(G.abs()<week)G.endWeek();}
function boot(seed=43){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
function fixture(r,seed=901){
 const s=r.OfficeGame.S,[a,b]=s.tagTeams.teams;
 return {cid:'fixture',seed,p:json(s.promoters[0]),slot:'mid',minutes:10,finish:'win_clean',
  teams:[a,b].map(t=>({id:t.id,name:t.name,members:t.members.map((id,i)=>({...r.OfficeTagCircuit.worker(s,id),fatigue:i?5:45}))}))};
}
// The real entrance must retain its signed outcome and its ordered venue cues.
{
 const r=boot(),E=r.OfficeTagMatch;
 for(const [side,kind,ok,story] of [
  ['w','scooter',false,' enters on a mobility scooter. The battery gives out halfway down the aisle.'],
  ['f','scooter',false,' enters on a mobility scooter. The battery gives out halfway down the aisle.'],
  ['w','smoke',true,' emerges through a wall of smoke. It looks tremendous.']
 ]){
  const o=fixture(r),worker=o.teams[side==='w'?0:1].members[0],line=worker.short+story;
  o.sheet={flags:{entranceStunt:{side,ok,line}},entrance:[line]};
  const T=E.create(o);
  assert.equal(T.M.entranceScripts[side].kind,kind);
  const frames=[];for(let i=0;i<10&&!frames.some(f=>f.kind==='entrance');i++)frames.push(E.next(T));
  const lines=frames.find(f=>f.kind==='entrance').lines;
  assert.deepEqual(Array.from(lines.filter(l=>l.tagEntranceSide),l=>l.tagEntranceSide),['f','w']);
  const cue=lines.find(l=>l.tagEntranceSide===side);
  assert.ok(cue.text.includes(line));
  assert.ok(cue.text.includes(o.teams[side==='w'?0:1].members[1].name));
  assert.equal(lines.filter(l=>l.kind==='bell').length,1);
  if(kind==='smoke'){
   assert.equal(cue.lightingCue,'smoke');
   assert.ok(lines.findIndex(l=>l.lightingCue==='normal')>lines.indexOf(cue));
  }
  const restored=E.restore(json(T));
  assert.deepEqual(json(restored.M.entranceScripts),json(T.M.entranceScripts));
 }
 console.log('PASS signed tag entrance stunts, both teams, arena cues and checkpoint restore');
}
function run(r,T,resume=false){
 let n=0;while(!T.done&&n++<1200){
  r.OfficeTagMatch.next(T);
  if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);
  if(resume&&n%7===0)T=r.OfficeTagMatch.restore(json(T));
 }
 assert.ok(T.done,'bout terminates');return T;
}
{
 const r=boot(),E=r.OfficeTagMatch,o=fixture(r),before=JSON.stringify(o),T=E.create(o);
 assert.equal(JSON.stringify(o),before,'engine owns copies of all four personnel records');
 E.next(T);T.auto={w:false,f:false};
 T.M.story.position='mat';T.M.story.down='w';T.M.story.control='f';
 assert.ok(E.requestTag(T));const old=T.legal.w;E.next(T);
 assert.equal(T.legal.w,old,'a trapped worker cannot tag from the mat');
 T.M.story.position='standing';T.M.story.down=null;T.M.story.control='w';
 T.M.graph.pendingAerial=null;T.M.graph.pendingGrapple=null;T.M.graph.pendingStrike=null;T.M.graph.pendingContact=null;r.OfficeMatch.GRAPH.resetPhysical(T.M);
 const incoming=E.partner(T,'w'),outgoing=E.legal(T,'w');
 outgoing.graph.damage=7;T.M.graph.damage.w=7;outgoing.injury=2;T.M.injury=2;T.M.injuryPart='ribs';T.M.offScript='showboat';
 const approach=E.next(T);assert.equal(approach.kind,'tag_approach');assert.equal(T.legal.w,old,'approach alone is not a legal tag');
 const energy=incoming.stamina,contact=E.next(T);assert.equal(contact.kind,'tag_contact');
 assert.equal(T.legal.w,incoming.worker.id);assert.ok(contact.events[0].refereeSaw);assert.equal(outgoing.location,'apron');
 assert.equal(T.M.offScript,null,'fresh partner does not inherit an off-script behaviour');assert.equal(outgoing.cooperation.offScript,'showboat');
 assert.equal(outgoing.graph.damage,7);assert.equal(outgoing.injury,2);assert.equal(T.M.graph.damage.w,0,'incoming wrestler does not inherit partner damage');
 assert.equal(T.M.graph.events.length,0,'pair-specific move setups end at the tag');assert.ok(T.events.some(e=>e.graph),'complete four-person tape is retained');
 assert.ok(incoming.stamina>=energy,'resting partner recovers breathing');
 assert.equal(new Set(Object.keys(T.people)).size,4);
 console.log('PASS four persistent identities, blocked tags, witnessed corner contact and individual damage/injury');
}
for(const seed of [3,11,36,901,7712,9301]){
 const r=boot(),a=run(r,r.OfficeTagMatch.create(fixture(r,seed))),b=run(r,r.OfficeTagMatch.create(fixture(r,seed)),true);
 assert.deepEqual(json(a.final),json(b.final),'save/resume agrees at seed '+seed);
 assert.equal(a.events.filter(e=>e.id==='tag_contact').length>0,true);
 for(const e of a.events.filter(e=>e.graph)){
  assert.equal(new Set(Object.values(e.participants)).size,2);
  assert.ok(a.sides.w.members.includes(e.participants.w));assert.ok(a.sides.f.members.includes(e.participants.f));
 }
 for(const p of Object.values(a.people)){
  assert.equal(Math.round(p.activeSeconds+p.restSeconds),a.M.t);
  assert.ok(p.stamina>=0&&p.stamina<=100);assert.ok(p.activeSeconds>0,'both partners work');
 }
 assert.ok(Object.values(a.final.legalAtBell).includes(a.final.scorer),'only a legal wrestler can score');
}
console.log('PASS six full bouts: seeded save/resume, legal action provenance, four condition histories and legal finishes');
{
 const r=boot(),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Our Pair').team;firstOffer(r,s,t.id);const before=JSON.stringify(s),offer=B.offers(s,t.id)[0];
 assert.ok(offer);assert.equal(JSON.stringify(s),before,'tag offers are read-only');
 const c=B.book(s,offer.key).booking;
 for(const id of c.aMembers)assert.ok(!G.availableAt(G.W(id),c.week),'reserves both player partners');
 for(const id of c.participants)assert.ok(G.bookingConflict('kit',id,c.week),'singles contract rejects a tag participant');
 assert.ok(r.OfficeTagTeams.split(s,t.id).error,'signed team cannot disappear');
 const circuit=r.OfficeBooking.decide(s,s.territory,c.week);
 assert.ok(![...circuit.bill.flatMap(m=>[m.a.id,m.b.id]),...circuit.tags.flatMap(m=>m.participants)].some(id=>c.participants.includes(id)),'all four reserved from AI singles and tags');
 reach(G,c.week);assert.equal(B.pending(G.S).length,1);
 const unchanged=JSON.stringify(G.S);assert.throws(()=>G.endWeek(),/tag matches/);assert.equal(JSON.stringify(G.S),unchanged,'unfinished tags block charges and time advancement');
 const P=B.planFor(G.S,c.id);
 assert.ok(P.entrances.length===2,'both team members have an authored idea');
 const agreed=B.plan(G.S,c.id,{game:P.base.game,starter:c.aMembers[0],entranceIdea:true},{insist:true});
 assert.ok(agreed.plan.entranceIdea);
 let live=B.start(G.S,c.id);
 assert.equal(live.M.o.sheet.flags.entranceStunt.side,'w');
 const signed=live.M.o.sheet.flags.entranceStunt.line;
 assert.ok(signed);
 r.OfficeTagMatch.next(live);G.save();G.load();live=B.start(G.S,c.id);
 assert.equal(live.M.o.sheet.flags.entranceStunt.line,signed,'approved entrance is not rerolled');
 run(r,live);
 const cash=G.S.cash,stats=Object.fromEntries(c.participants.map(id=>[id,r.OfficeTagCircuit.worker(G.S,id).matches||0]));
 const out=G.atomicSettlement(()=>B.settle(G.S,c.id));assert.equal(G.S.cash,cash+out.result.purse);
 for(const id of c.participants){assert.equal(r.OfficeTagCircuit.worker(G.S,id).matches,stats[id]+1);assert.ok(out.result.condition[id]);}
 assert.equal(G.trainingWeekPlan(G.W('kit')).worked,true);assert.equal(G.trainingWeekPlan(G.W('sol')).worked,true);
 assert.equal(B.results(G.S).length,1);assert.equal(B.played(G.S),1);assert.equal(G.S.seasonResults.filter(h=>h.format==='tag').length,1,'one team performance in the season rating ledger');
 assert.equal(G.monthStatus().okMatch,out.result.stars>=3,'sponsor recognises tag performances');
 assert.equal(G.S.tagTeams.teams.find(x=>x.id===t.id).record.matches,1);
 const once=JSON.stringify(G.S);G.atomicSettlement(()=>B.settle(G.S,c.id));assert.equal(JSON.stringify(G.S),once,'repeated settlement pays and records once');
 assert.deepEqual(check(r,G.S,'tag career'),[]);G.endWeek();
 console.log('PASS real career booking, four-worker reservations, save/resume, once-only settlement, workload and week progression');
}
{
 const r=boot(13),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;G.sign('kit');G.sign('sol');
 const t=r.OfficeTagTeams.create(s,'kit','sol','Pair').team,c=B.book(s,firstOffer(r,s,t.id).key).booking;
 s.roster.find(w=>w.id==='sol').injury=4;G.save();assert.equal(c.status,'cancelled','unavailability cancels future tag date');
 assert.ok(!B.reserved(s,c.week).includes('kit'));
 console.log('PASS future injury cancellation releases all four reservations');
}
