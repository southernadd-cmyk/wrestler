'use strict';
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const {root:r}=engine(43,null,{features:{tagTeams:true}});
const {OfficeGame:G,OfficeTagBookings:B,OfficeTagTeams:TT,OfficeTerritory:T,OfficeData:D}=r;
const s=G.fresh();s.cash=100000;
assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
for(const id of ['kit','sol'])G.W(id).training='rest';
const own=TT.create(s,'kit','sol','Circuit test pair').team;
assert.ok(own);
let o=null,realWeeks=0,checked=0;
function verifyOffers(){
 const now=G.abs(),busy=T.circuitBusy(s,now);
 if(busy.size)realWeeks++;
 for(const offer of B.offers(s,own.id)){
  const dates=offer.tagProgramme?.beats?.map(b=>b.week)||[offer.week];
  if(dates.includes(now)){
   checked++;
   assert.ok(offer.participants.every(id=>!busy.has(id)),'no offered tag participant has already worked on the circuit');
  }
 }
}
for(let n=0;n<12&&!o;n++){
 B.makeOffers(s,G.rand,{only:own.id});verifyOffers();
 o=B.offers(s,own.id).find(x=>x.week===G.abs()&&!x.title&&!x.tagProgramme&&!x.tournament);
 if(!o)G.endWeek();
}
assert.ok(o,'obtain a real, available immediate offer');
const now=G.abs(),baseline=copy(s.territory.lastResults),before=copy(s.offers);
const actual=s.offers.find(x=>x.id===o.id);
assert.equal(B.candidates(s,actual).length,2,'both members eligible before conflict');
assert.ok(!G.meeting(o.id,own.id).error,'negotiation can open before conflict');
// Remove the opened discussion so the test isolates availability rather than
// negotiation state. Reuse a genuinely bookable future date for the same cast.
s.offers=copy(before);
const future=Array.from({length:7},(_,i)=>now+i+1).map(week=>({...copy(actual),id:'future-circuit-test',key:'future-circuit-test',week,eventAbs:week,expiresAbs:now+1})).find(x=>B.candidates(s,x).length===2);
assert.ok(future,'same four workers can work a future date');
const makeBeat=week=>({week,eventAbs:week,slot:o.slot,finish:o.finish,boost:o.boost||1,title:null,tag:'Tag programme',minutes:o.minutes,seed:o.seed});
const programme={...copy(actual),id:'programme-circuit-test',key:'programme-circuit-test',tag:'Tag programme',tagProgramme:{id:'tp-circuit-test',type:'rematch',beats:[makeBeat(now),makeBeat(future.week)]}};
assert.equal(B.candidates(s,programme).length,2,'all programme dates initially available');
s.offers.push(future,programme);
const contractsBefore=JSON.stringify(s.tagBookings.fixtures),trustBefore=JSON.stringify(s.promoters.map(p=>p.trust));
for(const id of o.bMembers){
 const other=D.ALL.find(w=>w.id!==id&&!o.participants.includes(w.id)&&D.divisionOf(w.id)===D.divisionOf(id)).id;
 // One isolated settled singles result is sufficient to block the entire team.
 s.territory.lastResults={week:now,matches:[...(baseline?.week===now?baseline.matches||[]:[]),{a:id,b:other}],tagMatches:baseline?.week===now?baseline.tagMatches||[]:[]};
 assert.equal(B.candidates(s,s.offers.find(x=>x.id===o.id)).length,0);
 assert.ok(!B.offers(s,own.id).some(x=>x.id===o.id||x.id===programme.id));
 assert.equal(B.offerAvailability(s,actual)[1].ready,false);
 assert.ok(B.offerAvailability(s,actual)[1].members.find(w=>w.id===id).reasons.some(x=>/committed/.test(x)));
 assert.equal(B.programmeAvailability(s,programme)[0].teams[1].ready,false);
 assert.ok(B.programmeAvailability(s,programme)[1].teams.every(x=>x.ready),'future chapter remains available');
 assert.ok(G.meeting(o.id,own.id).error,'cannot negotiate stale offer');
 assert.ok(G.book(o.id,own.id),'shared booking rejects stale offer');
 assert.ok(B.book(s,programme.id).error,'programme cannot sign even one conflicting chapter');
 assert.ok(B.offers(s,own.id).some(x=>x.id===future.id),'same workers available on a later date');
 assert.equal(JSON.stringify(s.tagBookings.fixtures),contractsBefore,'no partial signing');
 assert.equal(JSON.stringify(s.promoters.map(p=>p.trust)),trustBefore,'no trust penalty for refused unsigned offer');
}
B.makeOffers(s,G.rand,{only:own.id});
assert.ok(!s.offers.some(x=>x.id===o.id||x.id===programme.id),'offer refresh removes stale invitations');
verifyOffers();
s.territory.lastResults=baseline;
s.offers.push(future);
const signed=B.book(s,future.id).booking;
assert.ok(signed,'valid future booking signs');
while(G.abs()<signed.week){G.endWeek();verifyOffers();}
assert.ok(signed.participants.every(id=>!T.circuitBusy(s,signed.week).has(id)),'real circuit honours signed tag reservation');
assert.ok(B.pending(s,signed.week).some(x=>x.id===signed.id),'signed booking still pending on its date');
assert.ok(realWeeks>0,'real circuit weeks exercised');
G.save();G.load();
assert.ok(B.pending(G.S,signed.week).some(x=>x.id===signed.id),'signed reservation survives reload');
console.log('PASS M1B: both rival members, stale negotiation and booking, all programme chapters, future dates, signed reservation and reload; real circuit weeks='+realWeeks+' current offers checked='+checked);

// M1B tournament: a player tournament round outranks the bookers' planned
// singles storyline beats, as AI-only rounds do (bracketPlan), so the rival
// pair is kept off the singles circuit and the final is still offered. The
// forecast and the settled week agree, and nobody works twice that week.
{
 const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};
 const {root:r}=engine(17,null,{features:{tagTeams:true}});
 const {OfficeGame:G,OfficeTagBookings:B,OfficeTagCircuit:C,OfficeTagTeams:TT,OfficeTerritory:T}=r;
 const s=G.fresh();s.cash=100000;s.rep=60;
 const answer=()=>{for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);};
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=TT.create(s,'kit','sol','Our Pair').team,tn=()=>G.S.tagCircuit.tournaments.crown;
 s.tagCircuit.tournaments.crown={status:'pending'};C.prepare(s,G.abs());
 s.tagCircuit.promotions.crown.standings[t.id].score=99;s.tagCircuit.tournaments.crown={status:'pending'};C.prepare(s,G.abs());
 const play=o=>{
  const c=B.book(G.S,o.key).booking;assert.ok(c,'the tournament match signs');
  while(G.abs()<c.week){answer();G.endWeek();}
  assert.ok(B.pending(G.S).some(x=>x.id===c.id),'the signed round survives settlement');
  assert.ok(c.participants.every(id=>!T.circuitBusy(G.S,c.week).has(id)),'no signed participant also worked the circuit');
  answer();B.plan(G.S,c.id,{...PLAN,starter:c.aMembers[0]});B.promoDone(G.S,c.id,null);
  const M=B.start(G.S,c.id);let k=0;while(!M.done&&k++<2500){r.OfficeTagMatch.next(M);if(M.M.decision)r.OfficeTagMatch.resolve(M,M.M.decision.options[0].id);}
  G.atomicSettlement(()=>B.settle(G.S,c.id));return G.S.tagCircuit.results.find(x=>x.id===c.id);
 };
 B.makeOffers(s,G.rand,{only:t.id});
 const semi=B.offers(s,t.id).find(o=>o.tournament?.round==='semis');assert.ok(semi,'the semi-final comes as an offer');
 const res=play(semi);
 assert.equal(tn().status,'final','seed 17: your team reaches the final ('+res.winner+')');
 const week=tn().week,rival=tn().final.find(id=>id!==t.id),members=s.tagTeams.teams.find(x=>x.id===rival).members;
 // Precondition, so a drifting seed fails loudly rather than passing vacuously.
 const beats=Object.values(s.territory.booking?.promos||{}).flatMap(p=>p.live||[]).filter(st=>(st.beats||[]).some(b=>!b.done&&b.at===week)&&members.some(id=>[st.a,st.b].includes(id)));
 assert.ok(beats.length>0,'a rival finalist has a singles storyline beat on the final date');
 const forecast=T.circuitPlan(s,s.territory,week);
 answer();G.endWeek();assert.equal(G.abs(),week);
 const busy=T.circuitBusy(s,week);
 assert.ok(members.every(id=>!busy.has(id)),'the rival finalists are not booked on the singles circuit');
 assert.deepEqual(s.territory.lastResults.matches.map(m=>[m.pid,m.a,m.b]),forecast.bill.map(m=>[r.OfficeData.PROMOS[m.i].id,m.a.id,m.b.id]),'forecast and settled singles agree');
 assert.deepEqual((s.territory.lastResults.tagMatches||[]).map(m=>m.id),(forecast.tags||[]).map(m=>m.id),'forecast and settled tags agree');
 const seen=new Set();for(const id of [...s.territory.lastResults.matches.flatMap(m=>[m.a,m.b]),...(s.territory.lastResults.tagMatches||[]).flatMap(m=>m.participants)]){assert.ok(!seen.has(id),'works twice in one week: '+id);seen.add(id);}
 G.save();G.load();
 const fin=B.offers(G.S,t.id).find(o=>o.tournament?.round==='final');
 assert.ok(fin&&fin.slot==='main'&&fin.b===rival,'the final comes as a main-event offer after reload');
 const out=play(fin);assert.ok(out,'the final is played');
 assert.equal(tn().status,'done','the bracket records the final');assert.equal(C.title(G.S,'crown')?.holder,tn().champion,'the winners hold the belts');
 console.log('PASS M1B tournament: final offered over a rival storyline beat, forecast = settlement, no double booking, reload');
}
