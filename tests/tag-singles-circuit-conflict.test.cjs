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
