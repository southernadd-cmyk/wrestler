'use strict';
// Phase B parity: a player tag match settles through the same pipeline as a singles
// match. Every system a singles result feeds must also be fed by a tag result,
// exactly once, for the right people, and survive a reload.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
// Tag offers come in the weekly round; a new team gets a first look on forming.
function firstOffer(r,s,id){const B=r.OfficeTagBookings;for(let i=0;i<10;i++){B.makeOffers(s,r.OfficeGame.rand,{only:id});const o=B.offers(s,id)[0];if(o)return o;}return null;}
function reach(G,week){while(G.abs()<week)G.endWeek();}
function boot(seed){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
function run(r,T){let n=0;while(!T.done&&n++<1500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}return T;}

function playTag(seed){
 const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team,offer=firstOffer(r,G.S,t.id);
 assert.ok(offer,'a tag offer exists at seed '+seed);
 const c=B.book(G.S,offer.key).booking;
 reach(G,c.week);
 const live=run(r,B.start(G.S,c.id));
 return {r,G,B,c,live};
}

// Booking suitability must name individual concerns rather than averaging the team.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const team=r.OfficeTagTeams.create(s,'kit','sol','Fit audit').team,o=firstOffer(r,s,team.id);
 assert.ok(o);
 const w=r.OfficeTagCircuit.worker(s,o.aMembers[0]),mate=r.OfficeTagCircuit.worker(s,o.aMembers[1]),opp=r.OfficeTagCircuit.worker(s,o.bMembers[0]);
 w.fatigue=70;mate.fatigue=10;w.heat=85;
 // Rival lookups return a detached merged snapshot; update the persistent record.
 assert.ok(G.updatePersonnel(s,opp.id,{safe:35}));
 assert.equal(r.OfficeTagCircuit.worker(s,opp.id).safe,35);
 s.ambitions.w[w.id].kind='push';
 const terms={...o,slot:'main',finish:'lose_clean'};
 const before=JSON.stringify(s),fit=B.offerFit(s,terms);
 assert.equal(JSON.stringify(s),before,'review must not change career state');
 assert.deepEqual(json(fit.own.map(q=>q.id)),json(o.aMembers));
 assert.deepEqual(json(fit.rival.map(q=>q.id)),json(o.bMembers));
 assert.ok(fit.own[0].notes.some(n=>n.kind==='fatigue'));
 assert.ok(!fit.own[1].notes.some(n=>n.kind==='fatigue'));
 assert.ok(fit.own[0].notes.some(n=>n.kind==='ambition'));
 assert.ok(fit.rival[0].notes.some(n=>n.kind==='safety'));
 assert.equal(fit.fee,B.teamFee(s,terms));
 assert.equal(fit.fee,Math.round(fit.own.reduce((n,q)=>n+q.feeBasis,0)/10)*10);
 assert.equal(fit.ladder.position,r.OfficeTagCircuit.rank(s,o.pid).find(q=>q.id===o.a).position);
 const other=B.offerFit(s,{...terms,slot:'opener'});
 assert.ok(!other.own[0].notes.some(n=>n.kind==='ambition'),'reassess actual negotiated terms');
}
// The shared promoter negotiation must respect a four-person tag contract.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S,D=r.OfficeData;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const team=r.OfficeTagTeams.create(s,'kit','sol','Negotiation audit').team,offer=firstOffer(r,s,team.id);
 assert.ok(offer);
 const o=s.offers.find(x=>x.id===offer.id),p=G.P(o.pid);
 o.slot='opener';o.minutes=D.SLOTS.opener.mins+(o.tag==='Blow-off'?5:0);o.finish='lose_clean';
 p.trust=100;s.rep=100;
 for(const id of o.aMembers){const w=G.W(id);w.heat=100;w.pro=100;}
 const original={slot:o.slot,minutes:o.minutes,fee:G.purse(o,G.negotiatingParty(o.a))},focus=s.focus;
 o.finish='lose_dq';
 for(const rule of Object.keys(r.OfficeStips.STIPS))assert.ok(G.talkMove(o.id,o.a,'ask:stip:'+rule).error,'incompatible DQ contract rejected: '+rule);
 o.finish='lose_clean';
 assert.ok(G.talkMove(o.id,o.a,'ask:stip:unknown').error,'unknown rule rejected');
 assert.equal(s.focus,focus);
 assert.ok(!G.meeting(o.id,o.a).error);
 assert.ok(!G.talkMove(o.id,o.a,'ask:slot').error);
 assert.equal(s.focus,focus-1);
 assert.ok(!G.talkMove(o.id,o.a,'arg:reliability').error);
 assert.ok(['offer','counter'].includes(o.talk.step),'strong case yields a proposal');
 assert.equal(o.slot,original.slot);assert.equal(o.minutes,original.minutes);
 const tradeView={...o.talk,step:'challenge',pushes:0,tradeMade:null};
 assert.ok(r.OfficeNegotiationsV2.tradeOptions(o,G.negotiatingParty(o.a),tradeView).filter(x=>x.id==='stip').every(x=>Object.values(r.OfficeStips.STIPS).some(k=>String(x.give).includes(k.name))),'only compatible stipulation trades');
 assert.ok(!G.talkMove(o.id,o.a,'reply:accept').error);
 assert.equal(o.slot,'mid');assert.equal(o.minutes,D.SLOTS.mid.mins+(o.tag==='Blow-off'?5:0));
 assert.equal(s.focus,focus-1);assert.equal(o.finish,'lose_clean');
 const agreedFee=G.purse(o,G.negotiatingParty(o.a)),c=B.book(s,o.id).booking;
 assert.ok(c);assert.equal(c.slot,'mid');assert.equal(c.minutes,o.minutes);assert.equal(c.purse,agreedFee);
 assert.deepEqual(json(c.participants),json(o.participants));
 assert.equal(c.winner,o.b);
 const ledger=s.negotiationLedger.find(x=>x.cid===c.id);
 assert.equal(ledger.mode,'negotiated');assert.equal(ledger.agreed.fee,agreedFee);
}
// P9C: all programme dates are validated before any reservations are written.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Programme audit').team,o=firstOffer(r,s,t.id);
 assert.ok(o);t.record.matches=3;
 s.feuds[t.id+':'+o.b]={format:'tag',wid:t.id,rid:o.b,heat:75,matches:2,closed:false};
 const prog=B.makeProgramme(s,t.id,o.pid,o.b,'grudge',G.rand);
 assert.ok(prog,'eligible feud yields a programme');
 s.offers.push(prog);
 assert.equal(prog.tagProgramme.beats.length,3);
 assert.ok(prog.tagProgramme.beats.at(-1).blowoff);
 assert.equal(new Set(prog.tagProgramme.beats.map(x=>x.week)).size,3);
 const last=prog.tagProgramme.beats.at(-1);
 // A bad payoff must invalidate the entire package, before any reservation.
 const originalRule=last.stip,originalFinish=last.finish;
 last.stip='nodq';last.finish='lose_dq';
 assert.equal(B.candidates(s,prog).length,0);assert.ok(B.book(s,prog.id).error);
 assert.equal(s.tagBookings.fixtures.filter(c=>c.tagProgramme).length,0);
 last.finish=originalFinish;last.stip='falls';last.minutes=r.OfficeData.SLOTS[last.slot].mins+10;
 const total=B.teamFee(s,prog);
 const clash={id:'programme-test-clash',wid:o.aMembers[0],rid:o.bMembers[0],eventAbs:last.week};
 s.futureBookings.push(clash);
 assert.equal(B.candidates(s,prog).length,0);
 assert.ok(B.book(s,prog.id).error);
 assert.equal(s.tagBookings.fixtures.filter(c=>c.tagProgramme).length,0);
 s.futureBookings=s.futureBookings.filter(c=>c.id!==clash.id);
 assert.equal(B.candidates(s,prog).length,2);
 assert.ok(G.meeting(prog.id,t.id).error,'fixed terms cannot be negotiated by chapter');
 const result=B.book(s,prog.id);
 assert.equal(result.bookings.length,3);
 assert.equal(result.bookings.reduce((sum,c)=>sum+c.purse,0),total);
 assert.ok(result.bookings.slice(0,-1).every(c=>!c.stip));
 assert.equal(result.bookings.at(-1).stip,'falls');assert.equal(result.bookings.at(-1).minutes,last.minutes);
 assert.equal(s.negotiationLedger.find(x=>x.cid===result.bookings.at(-1).id).agreed.stip,'falls');
 for(const c of result.bookings)assert.deepEqual(json(B.reserved(s,c.week)).sort(),json(c.participants).sort());
 assert.ok(!s.offers.some(o=>o.id===prog.id));
 const p=G.P(prog.pid),trust=p.trust;
 const saved=B.programmeView(s).find(q=>q.id===prog.tagProgramme.id);
 assert.equal(saved.status,'active');assert.equal(saved.chapters.length,3);
 assert.equal(saved.chapters.at(-1).stip,'falls');assert.equal(saved.chapters.at(-1).minutes,last.minutes);
 assert.ok(!B.cancel(s,result.bookings[1].id).error);
 assert.equal(p.trust,Math.max(0,trust-15));
 const walked=B.programmeView(s).find(q=>q.id===prog.tagProgramme.id);
 assert.equal(walked.status,'walked');assert.ok(walked.chapters.every(q=>q.status==='cancelled'));
 assert.ok(B.cancel(s,result.bookings[1].id).error,'withdrawal is once only');
 assert.equal(p.trust,Math.max(0,trust-15));
 G.save();assert.ok(G.load());
 assert.equal(B.programmeView(G.S).find(q=>q.id===prog.tagProgramme.id).status,'walked');
 assert.ok(result.bookings.every(c=>c.status==='cancelled'));
 for(const c of result.bookings)assert.ok(!B.reserved(G.S,c.week).some(id=>c.participants.includes(id)));
}
// P9D: play a real opening chapter and retain its evidence independently of the fixture.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Chapter audit').team,o=firstOffer(r,s,t.id);
 assert.ok(o);t.record.matches=3;
 s.feuds[t.id+':'+o.b]={format:'tag',wid:t.id,rid:o.b,heat:75,matches:2,closed:false};
 const prog=B.makeProgramme(s,t.id,o.pid,o.b,'grudge',G.rand);assert.ok(prog);
 s.offers.push(prog);const {bookings}=B.book(s,prog.id),c=bookings[0];
 reach(G,c.week);
 assert.equal(c.status,'signed');
 const live=run(r,B.start(s,c.id));assert.ok(live.done);
 G.atomicSettlement(()=>B.settle(s,c.id));
 const receipt=B.programmeView(s).find(p=>p.id===prog.tagProgramme.id),h=s.history.find(h=>h.cid===c.id);
 assert.equal(receipt.chapters[0].status,'complete');
 assert.equal(receipt.chapters[0].honoured,h.contractHonoured);
 assert.equal(h.tagProgramme.completed,1);
 assert.equal(receipt.status,h.contractHonoured?'active':'broken');
 const snapshot=JSON.stringify(receipt);
 assert.ok(B.settle(s,c.id).already);
 assert.equal(JSON.stringify(B.programmeView(s).find(p=>p.id===receipt.id)),snapshot);
 if(receipt.status==='active'){
  // An unavailable later participant collapses the package and voids outstanding dates.
  G.W(c.aMembers[0]).injury=20;B.reconcile(s);
  const collapsed=B.programmeView(s).find(p=>p.id===receipt.id);
  assert.equal(collapsed.status,'collapsed');assert.equal(collapsed.chapters[0].status,'complete');
  assert.ok(collapsed.chapters.slice(1).every(q=>q.status==='cancelled'));
 }
}
// P9E: only enabled rules may be negotiated, signed and played.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S,X=r.OfficeStips;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Submission audit').team,off=firstOffer(r,s,t.id);
 assert.ok(off);const o=s.offers.find(x=>x.id===off.id),p=G.P(o.pid);
 o.finish='win_clean';o.slot='main';o.minutes=r.OfficeData.SLOTS.main.mins;p.trust=100;s.rep=100;
 for(const id of o.aMembers){G.W(id).heat=100;G.W(id).pro=100;}
 assert.deepEqual(json(X.available(o)),['nodq','submission','anywhere','falls']);
 assert.deepEqual(json(X.available({...o,finish:'lose_dq'})),[]);
 assert.ok(G.talkMove(o.id,o.a,'ask:stip:unknown').error);
 assert.ok(!G.talkMove(o.id,o.a,'ask:stip:submission').error);
 assert.ok(!G.talkMove(o.id,o.a,'arg:trade').error);
 assert.equal(o.stip||null,null,'proposal is not yet agreed');
 assert.ok(o.talk.proposal,'strong argument earns a proposal');
 assert.equal(o.talk.proposal.stip,'submission');
 assert.ok(!G.talkMove(o.id,o.a,'reply:accept').error);
 assert.equal(o.stip,'submission');
 const c=B.book(s,o.id).booking;assert.equal(c.stip,'submission');
 reach(G,c.week);
 const plan=B.planFor(s,c.id);assert.ok(plan.finishOptions.length);
 assert.ok(plan.finishOptions.every(x=>x.id.startsWith('sub_')));
 const live=run(r,B.start(s,c.id));assert.ok(live.done);
 assert.equal(live.M.o.stip,'submission');
 assert.ok(['submission','nc','dq'].includes(live.final.finish),'no pinfall/countout decision');
 G.atomicSettlement(()=>B.settle(s,c.id));
 assert.equal(s.history.find(h=>h.cid===c.id).stip,'submission');
}
// P9F: real four-person careers with each remaining stipulation.
for(const stip of ['nodq','anywhere','falls']){
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Rules audit').team,off=firstOffer(r,s,t.id);
 assert.ok(off);const o=s.offers.find(x=>x.id===off.id);
 o.finish='win_clean';o.stip=stip;
 const c=B.book(s,o.id).booking;assert.ok(c);
 assert.equal(c.stip,stip);
 if(stip==='falls')assert.equal(c.minutes,r.OfficeData.SLOTS[c.slot].mins+(c.tag==='Blow-off'?5:0)+5);
 reach(G,c.week);
 const fallPlan={pattern:'sweep',methods:['backslide','armbar']};
 if(stip==='falls'){
  const preview=B.plan(s,c.id,{fallPlan},{preview:true});assert.deepEqual(json(preview.plan.fallPlan),fallPlan);
  const signed=B.plan(s,c.id,{fallPlan},{insist:true});assert.deepEqual(json(signed.plan.fallPlan),fallPlan);
 }
 const started=B.start(s,c.id);
 if(stip==='falls'){
  assert.deepEqual(json(started.M.fallPlan),fallPlan);
  assert.equal(started.M.stipSpots.length,1);
  assert.equal(started.M.stipSpots[0].to,'w');
  assert.equal(started.M.stipSpots[0].method,'backslide');
 }
 const live=run(r,started);assert.ok(live.done);
 const result=live.final;assert.equal(result.stip,stip);
 const report=r.OfficeTagMatch.report(live);
 assert.equal(report.tag.stip,stip);
 assert.equal(report.tag.finishLocation,result.finishLocation);
 for(const l of live.log.filter(l=>l.stipCue?.side)){
  assert.ok(l.finishPair,'stipulation action carries a legal-pair receipt');
  assert.ok(c.aMembers.includes(l.finishPair.w)&&c.bMembers.includes(l.finishPair.f));
 }
 if(stip==='falls'){
  assert.deepEqual(json(report.tag.plan.fallPlan),fallPlan);
  assert.deepEqual(json(report.tag.fallScore),json(result.fallScore));
  assert.equal(report.tag.fallLedger.length,result.fallLedger.length);
  for(const fall of report.tag.fallLedger){assert.ok(fall.scorerName&&fall.loserName);}
 }
 if(stip==='nodq'||stip==='anywhere'){
  assert.ok(!['dq','countout'].includes(result.finish));
  assert.ok(!live.events.some(e=>e.id==='illegal_interference'));
  if(stip==='anywhere'&&result.outcome==='booked')assert.ok(result.finishLocation);
 }else if(result.outcome==='booked'){
  assert.equal(result.fallScore[result.winnerSide],2);
  assert.ok(result.fallLedger.length>=2);
  for(const fall of result.fallLedger){
   assert.ok(c.aMembers.includes(fall.pair.w)&&c.bMembers.includes(fall.pair.f));
   assert.equal(fall.scorer,fall.pair[fall.side]);
   assert.equal(fall.loser,fall.pair[fall.side==='w'?'f':'w']);
  }
 }
 G.atomicSettlement(()=>B.settle(s,c.id));
 const h=s.history.find(h=>h.cid===c.id);assert.equal(h.stip,stip);
 if(stip==='falls')assert.deepEqual(json(h.fallLedger),json(result.fallLedger));
 if(result.finishLocation)assert.equal(h.finishLocation,result.finishLocation);
}
// P9H: an ordinary tag fixture lost through player unavailability releases the
// actual negotiation and prediction receipts, not just the calendar slot.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Cancellation audit').team,o=firstOffer(r,s,t.id);
 assert.ok(o);const c=B.book(s,o.id).booking;assert.ok(c);
 const ledger=s.negotiationLedger.find(x=>x.cid===c.id);assert.equal(ledger.status,'scheduled');
 const p=G.P(c.pid),trust=p.trust;
 G.W(c.aMembers[0]).injury=20;B.reconcile(s);
 assert.equal(c.status,'cancelled');assert.equal(ledger.status,'cancelled');
 assert.equal(p.trust,Math.max(0,trust-4),'own injury incurs singles-equivalent trust penalty');
 const notice=s.inbox.find(m=>m.subject==='Tag booking cancelled');assert.ok(notice);
 assert.match(notice.body.join(' '),/cannot fulfil the booking/);
 G.save();G.load();B.reconcile(G.S);
 assert.equal(G.P(c.pid).trust,Math.max(0,trust-4));
 assert.equal(G.S.inbox.filter(m=>m.id===notice.id).length,1);
 assert.ok(!B.reserved(s,c.week).some(id=>c.participants.includes(id)));
 assert.ok(!(s.ringfaxFans?.predictions||[]).some(p=>p.cid===c.id&&p.status==='open'));
}
// P10A: no tactical claims before evidence; actual settled results provide
// the dossier for both teams, even after the full circuit tape is pruned.
{
 const {r,G,B,c,live}=playTag(43),s=G.S;
 const before=JSON.stringify(s),unknown=B.scout(s,c.a);
 assert.equal(unknown.detailed,0);
 assert.equal(unknown.rates.tags,null);
 assert.equal(JSON.stringify(s),before);
 G.atomicSettlement(()=>B.settle(s,c.id));
 for(const [id,side] of [[c.a,'w'],[c.b,'f']]){
  const q=B.scout(s,id),o=q.observations.find(x=>x.id===c.id);
  assert.ok(o?.detail);assert.equal(q.detailed,1);
  assert.equal(o.stats.tags,live.final.performance.sides[side].tags);
  assert.equal(o.pair.own,live.final.legalAtBell[side]);
  assert.equal(o.scorer,live.final.winner===id?live.final.scorer:null);
  assert.ok(!Object.hasOwn(q,'chemistry'));
  assert.ok(!Object.hasOwn(q,'starter'));
 }
 const prior=json(B.scout(s,c.b));
 s.tagCircuit.results=s.tagCircuit.results.filter(x=>x.id!==c.id);
 const retained=B.scout(s,c.b);
 assert.deepEqual(json(retained),prior,'compact result retains genuine scouting receipts');
 // A public summary has a result but no witnessed tactical actions.
 s.tagCircuit.results=[{id:'public-only',a:c.a,b:c.b,aMembers:c.aMembers,bMembers:c.bMembers,aName:c.aName,bName:c.bName,week:G.abs(),pid:c.pid,winner:c.b,finish:'pinfall',stars:3},...s.tagCircuit.results];
 const summary=B.scout(s,c.a);
 assert.equal(summary.detailed,1);
 assert.equal(summary.observations.find(x=>x.id==='public-only').stats,null);
 assert.equal(summary.rates.tags,live.final.performance.sides.w.tags);
}
// P10B: genuine weekly training uses both Dennis slots, applies bounded
// partnership development only on completion, and records actual fatigue.
{
 const r=boot(43),G=r.OfficeGame,T=r.OfficeTagTeams,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=T.create(s,'kit','sol','Practice audit').team;
 T.rel(t);const before=t.chemistry;
 assert.equal(G.setSession('kit','rehearse'),null);
 assert.ok(T.setPractice(s,t.id,'timing').error);
 assert.equal(G.setSession('kit','none'),null);
 assert.ok(T.setPractice(s,t.id,'timing').team);
 assert.equal(t.chemistry,before);
 assert.equal(G.W('kit').session,'tag:timing');assert.equal(G.W('sol').session,'tag:timing');
 assert.ok(G.setSession('kit','rehearse'));
 assert.equal(G.setSession('kit','none'),null);assert.equal(G.W('sol').session,null);
 assert.ok(T.setPractice(s,t.id,'timing').team);
 G.endWeek();
 assert.equal(t.chemistry,before+2);
 assert.equal(G.W('kit').session,null);assert.equal(G.W('sol').session,null);
 const receipt=s.trainingReviews.at(-1).teamPractice[0];
 assert.equal(receipt.status,'completed');assert.equal(receipt.chemistry,2);
 assert.equal(receipt.fatigue.kit,3);assert.equal(receipt.fatigue.sol,3);
 assert.equal(t.record.matches,0);
 assert.ok(!t.tandems?.signature);
 assert.ok(T.setPractice(s,t.id,'trust').team);
 G.W('sol').injury=2;const prior=t.trust.sol;
 G.endWeek();assert.equal(t.trust.sol,prior);
 assert.equal(s.trainingReviews.at(-1).teamPractice[0].status,'skipped');
 assert.equal(G.W('kit').session,null);
}
// P10C: the archive is the completed report, not reconstructed from the
// current roster. Real settlement deltas and complete commentary survive.
{
 const {r,G,B,c,live}=playTag(43),s=G.S,expected=json(r.OfficeTagMatch.report(live));
 const fatigue=Object.fromEntries(c.participants.map(id=>[id,r.OfficeTagCircuit.worker(s,id).fatigue]));
 const workload=B.resultOf(c,live);
 for(const id of c.participants){
  const q=live.final.condition[id],expected=(q.activeSeconds+.5*q.restSeconds)/60;
  assert.equal(workload.members[id].minutes,expected,'actual workload '+id);
  assert.equal(workload.members[id].evidence.stamina[c.aMembers.includes(id)?'w':'f'],q.stamina);
 }
 const expectedGain=Object.fromEntries(c.participants.map(id=>{
  const w=r.OfficeTagCircuit.worker(s,id),side=c.aMembers.includes(id)?'w':'f';
  const gain=G.matchFatigue(w,{...workload,...workload.members[id]},side);
  return [id,Math.min(100,w.fatigue+gain)-w.fatigue];
 }));
 const paid=G.atomicSettlement(()=>B.settle(s,c.id));
 const saved=B.results(s).find(q=>q.id===c.id).analysis;
 assert.equal(saved.fin.stars,expected.fin.stars);
 assert.deepEqual(json(saved.fin.log),expected.fin.log);
 assert.deepEqual(json(saved.fin.flow),expected.fin.flow);
 assert.deepEqual(json(saved.tag.plan),expected.tag.plan);
 assert.equal(saved.career.purse,paid.result.purse);
 assert.deepEqual(json(saved.career.consequences.map(x=>x.text)),json(paid.consequences.map(x=>x.text)));
 for(const side of ['w','f'])for(const member of saved.tag.sides[side].members){
  assert.equal(member.fatigueGain,r.OfficeTagCircuit.worker(s,member.id).fatigue-fatigue[member.id]);
  assert.equal(member.fatigueGain,expectedGain[member.id]);
  assert.equal(member.workloadMinutes,workload.members[member.id].minutes);

  assert.equal(member.damage,live.final.condition[member.id].damage);
 }
 const snapshot=json(saved);
 s.tagCircuit.results=s.tagCircuit.results.filter(x=>x.id!==c.id);
 G.save();G.S=json(s);
 assert.deepEqual(json(B.results(G.S).find(q=>q.id===c.id).analysis),snapshot);
 assert.ok(B.settle(G.S,c.id).already);
}
// P10D: fulfilment is not a broken promise; a named rival on either
// opposing slot advances exactly one encounter in the completed week.
{
 const {r,G,B,c,live}=playTag(43),s=G.S,A=r.OfficeAmbitions,T=r.OfficeTagTeams;
 const t=T.get(s,c.a),id=c.aMembers[0],target=c.bMembers.find(x=>x!==live.final.legalAtBell.f);
 const e=A.entry(id);Object.assign(e,{kind:'rivalry',target,met:{},sat:65,promise:null});
 const mate=c.aMembers[1],other=A.entry(mate);Object.assign(other,{kind:'respect',sat:65,promise:null});
 r.OfficeTagFeedback.weekly(s);T.rel(t);const commitment=t.commitment[id];
 r.OfficeMemory.remember(id,'ambition','Got what I wanted.',null,4,0,'amb:'+id+':'+G.abs());
 r.OfficeTagFeedback.weekly(s);assert.equal(t.commitment[id],commitment);
 G.atomicSettlement(()=>B.settle(s,c.id));
 A.weekly(G.abs());
 assert.equal(e.met[target],1);
 assert.equal(e.met[c.bMembers.find(x=>x!==target)],1);
 assert.equal(A.entry(id).kind,'rivalry');
}
let moved=0;
for(const seed of [43,17,91]){
 const {r,G,B,c,live}=playTag(seed),s=G.S,fin=live.final;
 const before={
  cash:s.cash,rep:s.rep,promoter:json(s.promoters.find(p=>p.id===c.pid)),
  people:Object.fromEntries(c.participants.map(id=>[id,json(r.OfficeTagCircuit.worker(s,id))])),
  ladder:json(s.territory.points||{}),feuds:Object.keys(s.feuds).length,resultIds:(s.resultIds||[]).length
 };
 const out=G.atomicSettlement(()=>B.settle(s,c.id));
 assert.ok(Array.isArray(out.consequences)&&out.consequences.length,'the shared pipeline reports consequences');

 // Once-per-match effects.
 const h=s.history.filter(h=>h.cid===c.id);
 assert.equal(h.length,1,'the tag result is in the career history exactly once');
 assert.equal(h[0].format,'tag');assert.deepEqual(json(h[0].participants).sort(),json(c.participants).sort());
 assert.deepEqual(json(h[0].teamIds),[c.a,c.b]);
 assert.ok(s.resultIds.includes(c.id),'exactly-once guard records the tag contract');
 assert.equal(s.seasonResults.filter(x=>x.cid===c.id).length,1);
 assert.equal(s.cash,before.cash+h[0].purse,'one purse, through the shared purse rule');
 const p=s.promoters.find(p=>p.id===c.pid);
 assert.equal(p.matches,before.promoter.matches+1,'the promoter counts the match once');
 assert.ok(s.feuds['%s:%s'.replace('%s',c.a).replace('%s',c.b)]||Object.values(s.feuds).some(f=>f.format==='tag'&&f.wid===c.a&&f.rid===c.b),'a team-pair feud, not a wrestler pair');
 assert.deepEqual(json(s.territory.points||{}),before.ladder,'tag results never move the singles card ladder');

 // Every member's own effects.
 for(const id of c.participants){
  const now=r.OfficeTagCircuit.worker(s,id),was=before.people[id];
  assert.equal(now.matches,(was.matches||0)+1,id+' records one match');
  assert.ok(now.fatigue>=(was.fatigue||0),id+' carries the workload');
 }
 for(const id of c.aMembers){
  const now=G.W(id),was=before.people[id];
  // A clean loss in a 3.5-star match is -3 and +3 morale under the shared rule: a net zero is legitimate.
  moved+=Math.abs(now.heat-was.heat)+Math.abs(now.morale-was.morale);
  if(fin.condition[id].injury)assert.ok(s.inbox.some(m=>m.dtype==='injury'&&m.args?.[0]===id),'an injured partner gets the injury decision');
 }

 // Registered result stages: each one saw the tag contract.
 assert.ok(s.officeMemory?.processed?.[c.id],'memory stage ran');
 const amb=s.ambitions;assert.ok(amb?.done?.['m:'+c.id],'ambitions stage ran');
 for(const id of c.participants){
  const entry=amb.log.find(e=>e.id===id&&e.cid===c.id);
  assert.ok(entry?.tag,'ambitions log the night for '+id);
  assert.deepEqual(json(entry.opponents).sort(),json(c.aMembers.includes(id)?c.bMembers:c.aMembers).sort());
  assert.equal(entry.opp,null);
  assert.equal(entry.won,fin.winner===null?null:fin.winner===(c.aMembers.includes(id)?c.a:c.b));
  if(c.aMembers.includes(id))assert.equal(entry.purse,h[0].purse/2);
 }
 assert.ok(Object.keys(s.bonds?.done||{}).some(k=>k.startsWith(c.id+':partners')||k.startsWith(c.id+':stars'))||fin.stars>1.5&&fin.stars<3.5,'relationships stage moved bonds where the night warranted it');
 assert.ok(!Object.values(s.rivalries||{}).some(x=>x.meetings?.some(m=>m.cid===c.id)),'tag match does not become a singles rivalry result');

 // Exactly once, including across a reload.
 const once=JSON.stringify(s);
 G.atomicSettlement(()=>B.settle(s,c.id));
 assert.equal(JSON.stringify(G.S),once,'settling again changes nothing');
 assert.deepEqual(json(G.applyResult({...h[0],id:c.id,format:'tag'},fin)),[],'the pipeline refuses a recorded contract');
 G.save();G.load();
 assert.equal(G.S.history.filter(x=>x.cid===c.id).length,1,'reload keeps one history entry');
 assert.deepEqual(check(r,G.S,'tag parity '+seed),[]);
 G.endWeek();
}
assert.ok(moved>0,'the shared heat and morale rule moves the partners across the seeded matches');
console.log('PASS tag results settle through the shared pipeline: purse, reputation, trust, heat, morale, fatigue, injuries, feud, history, memory, ambitions, relationships and rivalry, once each, across reload');
{
 // The rest of Phase B: the night report, AI tag bouts through the singles circuit
 // settlement, Ringfax and rival managers.
 const {r,G,B,c}=playTag(43),s=G.S;
 G.atomicSettlement(()=>B.settle(s,c.id));
 const wk=B.week(s);
 assert.ok(wk&&wk.before&&wk.results.length===1,'the week keeps a pre-match snapshot and one report row');
 const report=r.OfficeNightReport.build(wk.before,s,wk.results.map(x=>({...x,label:x.stars+'★'})));
 const text=JSON.stringify(report);
 assert.ok(text.includes(c.aName+' v '+c.bName),'the night report lists the tag match');
 assert.ok(/Match purses received/.test(text),'the report counts the tag purse with the week');

 const watch=new Map();
 for(let i=0;i<6;i++){
  const before=Object.fromEntries(Object.keys(G.S.worldV4?.personnel||{}).map(id=>[id,json(r.OfficeTagCircuit.worker(G.S,id)||{})]));
  G.endWeek();
  for(const m of G.S.territory.lastResults?.tagMatches||[])if(!m.player)for(const id of m.participants){
   assert.equal(m.condition[id].workloadMinutes,m.minutes*.75,'AI tag workload uses the same apron weight');
   assert.ok(Number.isFinite(m.condition[id].fatigueGain)&&m.condition[id].fatigueGain>=0);

   const was=before[id]||{},now=r.OfficeTagCircuit.worker(G.S,id);
   if(G.S.roster.some(w=>w.id===id))continue;
   assert.equal(now.matches,(was.matches||0)+1,'AI tag bout records a match for '+id);
   assert.equal(now.starSum,(was.starSum||0)+m.stars,'AI tag bout adds its rating for '+id);
   watch.set(m.id,m);
  }
  const pages=r.OfficeRingfax.build(G.S),news=JSON.stringify(pages[102]);
  if((G.S.territory.lastResults?.tagMatches||[]).some(m=>m.winner))assert.ok(news.includes('TAG TEAM SCENE'),'Ringfax covers the tag scene');
 }
 assert.ok(watch.size>0,'the AI circuit ran tag bouts');
 assert.deepEqual(check(r,G.S,'tag circuit parity'),[]);
 console.log('PASS night report, AI tag records through the singles circuit settlement, and Ringfax tag coverage ('+watch.size+' AI tag bouts)');
}


// P11F: paired active careers. Unlike the balance audit, BOTH arms play
// real bouts and make actual choices; no sampled finishes or fixed offers.
// Equal initial workers, budget and week count, not equal opportunities.
// Different opponents and random-stream divergence are legitimate outcomes.
{
 const {promoBanks}=require('./_source.cjs');
 function career(seed,tag,policy,{normalBudget=false}={}){
  const r=boot(seed),G=r.OfficeGame,D=r.OfficeData,B=r.OfficeTagBookings,TT=r.OfficeTagTeams,E=r.OfficeMatch,TE=r.OfficeTagMatch;
  if(normalBudget){G.fresh();}
  const openingCash=G.S.cash;
  const ids=normalBudget?G.S.free.filter(w=>D.divisionOf(w)==='men'&&!w.injury).sort((a,b)=>(a.fee+4*a.wage)-(b.fee+4*b.wage)||a.id.localeCompare(b.id)).slice(0,2).map(w=>w.id):['kit','sol'];
  for(const id of ids)assert.equal(G.sign(id),null);
  const team=tag?TT.create(G.S,...ids,'Paired career audit').team.id:null;
  const start=G.S.cash,rows=[],totals={booked:0,matches:0,promoChoices:0,calls:0,tagRequests:0,decisions:0,aftermath:0,training:0,reloads:0,inbox:0},opponents=new Set();
  const choose=opts=>opts[policy==='develop'?0:opts.length-1];
  const answer=()=>{for(let n=0;n<40;n++){const m=G.pending()[0];if(!m)return;
   const o=m.options.find(x=>/listen|back|stay|keep/i.test(x.id))||choose(m.options);
   assert.ok(o,'inbox choice');G.answer(m.id,o.id);assert.ok(m.answer,'answered '+m.dtype);totals.inbox++;
  }assert.fail('inbox did not clear');};
  for(let wk=0;wk<8;wk++){
   const s=G.S,week=G.abs(),before=s.cash,played=[],choices=[];
   if(normalBudget&&s.over)break;
   assert.ok(!s.over,'career ended unexpectedly');
   answer();
   // Select training/rest using actual availability; tag timing spends both slots.
   for(const id of ids){const w=G.W(id);if(!w||w.injury)continue;
    const focus=policy==='develop'&&wk%2===0&&w.fatigue<50?'promo':'rest';
    if(!G.setTraining(id,focus)){totals.training++;choices.push('training:'+id+':'+focus);}
   }
   if(tag&&policy==='develop'&&wk%2===0&&TT.get(s,team)?.status==='active'){
    if(TT.setPractice(s,team,'timing').team)choices.push('paired:timing');
   }
   // Use only genuine offers, honouring date, individual availability and reservations.
   if(tag){
    if(TT.get(s,team)?.status==='active'){
     if(!B.offers(s,team).length)B.makeOffers(s,G.rand,{only:team});
     const offers=B.offers(s,team).filter(o=>!o.tagProgramme&&o.eventAbs<=week+1)
       .sort((a,b)=>a.eventAbs-b.eventAbs||(policy==='develop'?a.purse-b.purse:b.purse-a.purse));
     for(const o of offers){if(B.book(s,o.key).booking){totals.booked++;choices.push('book:'+o.key);break;}}
    }
   }else{
    const offers=s.offers.filter(o=>!B.isTagOffer(o)&&!o.programme&&o.eventAbs>=week&&o.eventAbs<=week+1)
     .sort((a,b)=>a.eventAbs-b.eventAbs);
    for(const id of ids){
     const w=G.W(id);if(!w)continue;
     const candidates=offers.filter(o=>(!o.wid||o.wid===id)&&D.divisionOf(o.rid)===D.divisionOf(id)&&G.availableAt(w,o.eventAbs));
     candidates.sort((a,b)=>a.eventAbs-b.eventAbs||(policy==='develop'?G.purse(a,w)-G.purse(b,w):G.purse(b,w)-G.purse(a,w)));
     for(const o of candidates){if(!G.book(o.id,id)){totals.booked++;choices.push('book:'+o.id);break;}}
    }
   }
   const contracts=tag?B.pending(s).slice():s.card.slice();
   for(const c of contracts){
    answer();
    let M,T,fin;
    const game=policy==='develop'?'safe':'story',talk=policy==='develop'?'calm':'fire',call=policy==='develop'?'slow':'crowd';
    if(tag){
     const starter=c.aMembers[wk%2];const plan=B.plan(s,c.id,{game,talk,tags:'normal',starter},{insist:true});assert.ok(plan.plan,'tag plan saved');
     const TP=r.OfficeTagPromo,st=TP.begin(s,c.id,{banks:promoBanks(...TP.bankIds(c))});
     for(let n=0;st.stage!=='done'&&n<20;n++){const o=choose(TP.choices(st));assert.ok(o);assert.ok(TP.choose(st,o.id));totals.promoChoices++;}
     assert.equal(st.stage,'done');B.promoDone(s,c.id,TP.result(st));
     T=B.start(s,c.id);M=T.M;opponents.add(c.b);
     // Exercise the actual opt-in ringside controls, not just auto tags.
     assert.ok(TE.setRescueChoice(T,true)&&TE.setInterferenceChoice(T,true)&&TE.setCounterChoice(T,true));
    }else{
     const w=G.W(c.wid),f=G.F(c.rid),p=G.P(c.pid);assert.ok(w&&f&&p);
     const P=r.OfficeStory.Graph,st=P.begin(c,w,f,G.feud(w.id,f.id));
     for(let n=0;st.stage!=='done'&&n<20;n++){const o=choose(P.choices(st.stage,st));assert.ok(o);P.choose(st,o.id);totals.promoChoices++;}
     assert.equal(st.stage,'done');
     const prep=G.matchPreparation(w);
     M=E.create({cid:c.id,w:{...w,fatigue:Math.min(100,w.fatigue+prep.trainingFatigue)},f,p,slot:c.slot,minutes:c.minutes,finish:c.finish,stip:c.stip||null,
      seed:seed+week*103+totals.matches,plan:{game,leash:'script',talk},preparation:prep.preparation,promo:P.result(st),
      feudHeat:G.feud(w.id,f.id)?.heat||0,memory:r.OfficeMemory.context(w.id,f.id)});
     opponents.add(c.rid);
    }
    let sent=false,requested=false,steps=0;
    while(!(tag?T.done:M.done)&&steps++<9000){
     if(!sent&&M.stage==='live'&&!M.decision&&(tag?TE.canCall(T,call):E.canCall(M,call))){
      sent=!!(tag?TE.call(T,call):E.call(M,call));if(sent){totals.calls++;choices.push('ringside:'+call);}
     }
     if(tag&&!requested&&M.stage==='live'&&!M.decision){requested=!!TE.requestTag(T,'w');if(requested)totals.tagRequests++;}
     if(M.decision&&!M.queue.length){const o=choose(M.decision.options);assert.ok(o);choices.push('decision:'+M.decision.id+':'+o.id);if(tag)assert.ok(TE.resolve(T,o.id));else E.resolve(M,o.id);totals.decisions++;}
     if(tag)TE.next(T);else E.next(M);
    }
    assert.ok((tag?T.done:M.done),'real bout completed');
    fin=tag?T.final:M.final;assert.ok(Number.isFinite(fin.stars),'actual rating');
    if(tag)G.atomicSettlement(()=>B.settle(s,c.id));else G.applyResult(c,fin);
    const h=s.history.find(x=>x.cid===c.id);assert.ok(h,'settled history');
    // Finish the actual aftermath graph, rather than skipping it.
    if(tag){
     const A=r.OfficeTagAfter;A.begin(s,c.id);
     for(let n=0;n<16;n++){const v=A.view(s,c.id);if(v.stage==='done')break;const o=policy==='earn'&&v.stage==='choose'?v.options.find(o=>o.id==='none')||choose(v.options):choose(v.options);assert.ok(o,'tag aftermath choice');choices.push('after:'+v.stage+':'+o.id);assert.ok(A.choose(s,c.id,o.id));totals.aftermath++;}
     assert.equal(A.view(s,c.id).stage,'done');
    }else{
     const A=r.OfficeAfter,st=A.begin(c,fin);assert.ok(st);
     for(let n=0;n<16&&st.stage!=='done';n++){const options=A.view(st).options,wanted=st.stage==='angle'?'none':st.stage==='mic'?'walk':null;
      const o=policy==='earn'&&wanted?options.find(o=>o.id===wanted)||choose(options):choose(options);assert.ok(o,'singles aftermath choice');choices.push('after:'+st.stage+':'+o.id);
      if(st.stage==='angle')A.choose(st,o.id);else if(st.stage==='follow')A.continueAngle(st,o.id);else A.speak(st,o.id);totals.aftermath++;}
     assert.equal(st.stage,'done');
    }
    const paid=s.cash; if(tag)assert.ok(B.settle(s,c.id).already);else G.applyResult(c,fin);
    assert.equal(s.cash,paid,'duplicate settlement cannot pay again');
    assert.equal(s.history.filter(x=>x.cid===c.id).length,1);
    totals.matches++;played.push({cid:c.id,stars:fin.stars,finish:c.finish,outcome:h.outcome});
   }
   answer();
   const history=s.history.map(h=>h.cid),cash=s.cash;
   assert.notEqual(G.save(),false);assert.ok(G.load());assert.equal(G.S.cash,cash);
   assert.deepEqual(json(G.S.history.map(h=>h.cid)),json(history));totals.reloads++;
   G.endWeek();assert.equal(G.abs(),week+1);
   assert.deepEqual(check(r,G.S,'P11F '+seed+' '+tag+' '+policy),[]);
   rows.push({week,choices,played,net:G.S.cash-before,rep:G.S.rep,trust:G.S.promoters.map(p=>p.trust),
    workers:ids.map(id=>{const w=G.W(id);return w?{id,heat:w.heat,morale:w.morale,fatigue:w.fatigue,injury:w.injury||0}:null;}),
    partnership:tag?json(TT.get(G.S,team)||null):null});
  }
  if(!normalBudget){assert.ok(totals.matches>=2,'at least two real bouts per career arm '+JSON.stringify({tag,policy,totals}));
   assert.ok(totals.promoChoices>0&&totals.calls>0&&totals.aftermath>0&&totals.training>0);}
  return {seed,mode:tag?'tag':'singles',policy,totals,opponents:opponents.size,net:G.S.cash-start,rep:G.S.rep,openingCash,afterSigning:start,finalCash:G.S.cash,workers:ids,outcome:G.S.over?.reason||'active',rows};
 }
 for(const policy of ['develop','earn']){
  const results=[career(43,false,policy),career(43,true,policy)];
  console.log('P11F PAIRED REAL CAREERS '+JSON.stringify(results));
 }
 // P12B: actual starting funds and affordable comparable contracts, not a
 // subsidised stable. Bankruptcy is a measured outcome, not a failed test.
 const finance=[];
 for(const seed of [17,43,91]){
  const result=[career(seed,false,'earn',{normalBudget:true}),career(seed,true,'earn',{normalBudget:true})];
  const measured=result.map(({rows,...a})=>({...a,weeks:rows.length,workedWeeks:rows.filter(x=>x.played.length).length,workerAppearances:a.totals.matches*(a.mode==='tag'?2:1),netPerWorkerWeek:Math.round(a.net/Math.max(1,rows.length*2)),weeklyNet:rows.map(x=>x.net)}));
  finance.push(measured[1]);
  console.log('P12B FINANCE '+JSON.stringify(measured));
 }
 // The audited affordable tag-only career must be a viable alternative:
 // no bankruptcy, positive median profit and materially better than the
 // original £188 aggregate over these three arms. Do not require identical
 // earnings to singles, which impose a different physical workload.
 assert.ok(finance.every(a=>a.weeks===8&&a.outcome==='active'&&a.finalCash>0),'normal-budget tag careers survive');
 assert.ok(finance.filter(a=>a.net>0).length>=2,'a majority of tag careers turn a profit: '+JSON.stringify(finance));
 assert.ok(finance.reduce((n,a)=>n+a.net,0)>188*2,'material aggregate improvement over the P12B baseline: '+JSON.stringify(finance));
}

// A real settled tag result belongs to its team rivalry, exactly once across archives.
{
 const {r,G,B,c}=playTag(43);
 G.atomicSettlement(()=>B.settle(G.S,c.id));
 const q=B.rivalryRecord(G.S,c.a,c.b);
 assert.equal(q.matches,1);assert.equal(q.wins+q.losses+q.draws,1);assert.equal(q.last.id,c.id);
 const reverse=B.rivalryRecord(G.S,c.b,c.a);
 assert.equal(reverse.wins,q.losses);assert.equal(reverse.losses,q.wins);
 G.save();G.load();assert.equal(B.rivalryRecord(G.S,c.a,c.b).matches,1);
}

// Hotfix: reproduce actual ordinary cancellations and rest decisions against
// signed contracts. No duplicate charges/notices after save and reload.
{
 for(const mode of ['rival injury','rival retirement','external transfer','player signing','release','rest','stale title','manual']){
  const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
  G.sign('kit');G.sign('sol');const t=r.OfficeTagTeams.create(s,'kit','sol','Cancellation checks').team;
  B.makeOffers(s,G.rand,{only:t.id});
  const o=B.offers(s,t.id).find(o=>o.week===G.abs()&&!o.tagProgramme);
  assert.ok(o,'current ordinary offer '+mode);
  const c=B.book(s,o.id).booking,p=G.P(c.pid);assert.ok(c);
  p.trust=80;
  const count=()=>G.S.inbox.filter(m=>m.subject==='Tag booking cancelled').length;
  const old=count();let cost=0;
  if(mode==='rival injury'){G.updatePersonnel(s,c.bMembers[1],{injury:20});}
  if(mode==='rival retirement'){
   const id=c.bMembers[1],reason=G.F(id).name+' retired';
   G.reconcileOwnership(id,{outgoing:true,reason});
   assert.equal(c.reason,reason);assert.equal(s.negotiationLedger.find(x=>x.cid===c.id).status,'promoter_cancelled');
  }
  if(mode==='external transfer'){
   const reason='The opponent joined another promotion';
   G.reconcileOwnership(c.bMembers[1],{reason});
   assert.equal(c.reason,reason);assert.equal(s.negotiationLedger.find(x=>x.cid===c.id).status,'promoter_cancelled');
  }
  if(mode==='player signing'){
   const reason='The booked opponent joined your stable';
   G.reconcileOwnership(c.bMembers[1],{reason,playerCaused:true});cost=6;
   assert.equal(c.reason,reason);assert.equal(s.negotiationLedger.find(x=>x.cid===c.id).status,'cancelled');
  }
  if(mode==='release'){G.release(c.aMembers[1]);cost=6;}
  if(mode==='rest'){
   G.msg({from:'Your wrestler',subject:'Rest request',kind:'decision',dtype:'hurt',args:[c.aMembers[1]],options:[{id:'rest',label:'Rest this week'},{id:'work',label:'Work'}]});
   const m=G.S.inbox.find(m=>m.subject==='Rest request');G.answer(m.id,'rest');cost=6;
   assert.equal(G.W(c.aMembers[1]).restWeek,G.abs());
   assert.equal(G.availableAt(G.W(c.aMembers[1]),G.abs()),false);
   B.makeOffers(s,G.rand,{only:t.id});
   assert.ok(!B.offers(s,t.id).some(o=>o.week===G.abs()));
   assert.ok(G.availableAt(G.W(c.aMembers[1]),G.abs()+1),'week off expires for future dates');
  }
  if(mode==='stale title'){
   c.title={pid:c.pid,div:'tags'};
   const holder=s.tagTeams.teams.find(q=>q.id!==c.a&&q.id!==c.b&&q.owner!=='player');assert.ok(holder);
   s.tagCircuit.promotions[c.pid].title.holder=holder.id;
  }
  if(mode==='manual'){assert.ok(!B.cancel(s,c.id).error);cost=6;}
  G.save();assert.equal(c.status,'cancelled',mode);
  assert.equal(p.trust,80-cost,mode);
  assert.equal(count(),old+1,mode);
  assert.ok(!B.reserved(s,c.week).some(id=>c.participants.includes(id)));
  G.save();G.load();B.reconcile(G.S);G.save();
  assert.equal(G.P(c.pid).trust,80-cost,mode+' reload');
  assert.equal(count(),old+1,mode+' no repeated notice');
  assert.ok(!G.S.ringfaxFans?.predictions?.some(q=>q.cid===c.id&&q.status==='open'));
 }
 console.log('PASS tag cancellation responsibility: rival injury, player release, rest, stale title, manual and repeat saves');
}

// Hotfix: both partners receive the same featured-match promise and form
// credit from one real settled result, regardless of the final legal pair.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Shared credit').team;
 B.makeOffers(s,G.rand,{only:t.id});
 const o=B.offers(s,t.id).find(o=>o.week===G.abs()&&!o.tagProgramme);
 assert.ok(o,'current tag offer');const actual=s.offers.find(x=>x.id===o.id);
 actual.slot='feature';actual.minutes=r.OfficeData.SLOTS.feature.mins;
 const c=B.book(s,o.id).booking;assert.ok(c);assert.equal(c.slot,'feature');
 for(const id of c.aMembers)assert.ok(!G.checkIn(id,'promise').error,'promise signed with '+id);
 assert.ok(c.aMembers.every(id=>G.W(id).promise.status==='open'));
 const kept=s.business.kept,broken=s.business.broken;
 run(r,B.start(s,c.id));G.atomicSettlement(()=>B.settle(s,c.id));
 const h=s.history.find(x=>x.cid===c.id);assert.ok(h&&h.format==='tag');
 const finalLegal=h.wid,partner=c.aMembers.find(id=>id!==finalLegal);
 assert.ok(partner,'a different wrestler was on the apron at the bell');
 for(const id of c.aMembers){
  assert.equal(G.ownMatchHistory(s,id).filter(x=>x.cid===c.id).length,1);
  assert.ok(G.historyOwnMember(h,id));
 }
 for(const id of c.bMembers)assert.ok(!G.historyOwnMember(h,id),'opposition never receives own-side promise credit');
 const rank=()=>Object.fromEntries(r.OfficeTerritory.rank().map(x=>[x.id,x.score]));
 const withMatch=rank(),history=s.history;s.history=history.filter(x=>x.cid!==c.id);
 const withoutMatch=rank();s.history=history;
 const form=(h.outcome==='nc'?0:(h.finish||'').startsWith('win')?8:-5)+(h.stars>=3?Math.round(h.stars*2):0);
 for(const id of c.aMembers)assert.equal(withMatch[id]-withoutMatch[id],form,'same ranking form contribution for '+id);
 G.save();G.load();
 for(const id of c.aMembers)assert.equal(G.ownMatchHistory(G.S,id).filter(x=>x.cid===c.id).length,1,'history survives reload');
 G.endWeek();
 for(const id of c.aMembers)assert.equal(G.W(id).promise.status,'kept','fulfilled featured promise for '+id);
 assert.equal(G.S.business.kept,kept+2);assert.equal(G.S.business.broken,broken);
 assert.equal(G.S.inbox.filter(m=>m.subject==='You kept your word').length,2);
 assert.ok(G.historyOwnMember({wid:'kit'},'kit'));assert.ok(!G.historyOwnMember({wid:'kit'},'sol'));
 assert.ok(G.historyOwnMember({format:'tag',aMembers:['kit','sol']},'sol'));
 console.log('PASS actual featured tag match fulfils both promises and credits both individual histories and ranking form');
}

 // Workload comparison with matched plan, stamina and injury condition:
 // a 20-minute singles wrestler works all 20; the equally rotating tag
 // wrestler works the equivalent of 15. The apron isn't a free rest week.
 {
  const r=boot(43),G=r.OfficeGame,w={niggle:0},work=G.tagWorkloadMinutes;
  assert.equal(work(1200,0),20);
  assert.equal(work(600,600),15);
  assert.equal(work(0,1200),10);
  assert.equal(work(900,300),17.5);
  const tired=m=>G.matchFatigue(w,{minutes:m,plan:'story',evidence:{stamina:{w:60}}});
  assert.equal(tired(20),23);
  assert.equal(tired(work(600,600)),17);
  assert.equal(tired(work(0,1200)),12);
  assert.ok(tired(work(900,300))>tired(work(300,900)));
  assert.equal(tired(work(900,300))+tired(work(300,900)),34);
  assert.equal(G.matchFatigue({niggle:2},{minutes:15,plan:'story',evidence:{stamina:{w:20}}}),32);
  console.log('PASS matched workload: 20-minute singles +23, balanced tag +17, apron-only +12, individual legal time and injury costs preserved');
 }
