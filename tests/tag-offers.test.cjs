'use strict';
// Phase D1: tag offers are made in the same weekly round as singles offers, with the
// same kinds of choice, dates, expiry and fee rule.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
function boot(seed){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
function team(r){const G=r.OfficeGame;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);return r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;}
function run(r,T){let n=0;while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}return T;}

// The weekly round, dates, expiry and fees.
{
 const dates=new Set();let seen=0;
 for(const seed of [3,11,17,36,43,91]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,C=r.OfficeTagCircuit,t=team(r);
  for(let week=0;week<4;week++){
   G.endWeek();const now=G.abs(),offers=B.offers(G.S,t.id);
   const before=JSON.stringify(G.S);B.offers(G.S,t.id);assert.equal(JSON.stringify(G.S),before,'listing offers is read-only');
   for(const o of offers){
    seen++;dates.add(o.eventAbs-now);
    assert.ok(o.eventAbs>=now&&o.eventAbs<=now+3,'a date this week or up to three weeks out');
    assert.ok(o.eventAbs===now?o.expiresAbs===now:[now,now+1].includes(o.expiresAbs),'expires like a singles offer: today’s today, others within a week');
    assert.equal(o.a,t.id);assert.equal(o.participants.length,4);
    assert.ok(C.PROMOTIONS.includes(o.pid),'from a promotion with a tag division');
    assert.ok(G.S.offers.some(x=>x.id===o.id&&x.format==='tag'&&x.wid===null&&x.rid===x.b),'the tag offer sits in the shared offer list');
    const fee=Math.round(o.aMembers.reduce((n,id)=>n+G.purse({pid:o.pid,slot:o.slot,finish:o.finish,boost:o.boost},C.worker(G.S,id)),0)/10)*10;
    assert.equal(o.purse,fee,'the team fee is the full comparable fee of both members');
   }
   // Unbooked offers never outlive their reply date.
   const kept=json(offers);G.endWeek();
   for(const o of kept)if(o.expiresAbs<G.abs())assert.ok(!B.offers(G.S,t.id).some(x=>x.id===o.id),'an expired offer is withdrawn');
  }
 }
 assert.ok(seen>=12,'the weekly round makes tag offers ('+seen+')');
 assert.ok(dates.has(0)&&[...dates].some(d=>d>=2),'offers for this week and for future dates ('+[...dates].sort()+')');
 console.log('PASS weekly tag offers: '+seen+' offers, this-week and future dates, singles expiry, shared fee rule, read-only listing');
}

// A future-dated booking reserves all four people on that date and is played then.
{
 let played=0;
 for(const seed of [3,11,17,36,43,91,101,202]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,t=team(r);
  let o=null;for(let i=0;i<8&&!o;i++){G.endWeek();o=B.offers(G.S,t.id).find(x=>x.eventAbs>G.abs());}
  if(!o)continue;
  const c=B.book(G.S,o.key).booking;assert.ok(c,'the future offer books');
  assert.equal(c.winner,r.OfficeData.FINISHES[c.finish].win?c.a:c.b,'the winner follows the booked finish');
  assert.equal(c.week,o.eventAbs);assert.ok(!B.offers(G.S).some(x=>x.id===o.id),'a booked offer leaves the list');
  for(const id of c.aMembers)assert.ok(!G.availableAt(G.W(id),c.week),'both partners reserved on the date');
  assert.ok(G.availableAt(G.W('kit'),G.abs())||G.S.card.length||B.pending(G.S).length,'free this week if nothing else is booked');
  while(G.abs()<c.week)G.endWeek();
  if(B.pending(G.S).length!==1)continue;
  const live=run(r,B.start(G.S,c.id));G.atomicSettlement(()=>B.settle(G.S,c.id));
  assert.equal(G.S.history.filter(h=>h.cid===c.id).length,1);played++;
  assert.deepEqual(check(r,G.S,'future tag booking'),[]);
 }
 assert.ok(played>0,'a future-dated tag booking is played on its date');
 console.log('PASS future-dated tag bookings reserve all four on the date and settle when played ('+played+')');
}

// Team feuds bring rematches and blow-offs; a champion team is offered defences.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,C=r.OfficeTagCircuit,s=G.S,t=team(r);
 G.endWeek();
 const pid=C.PROMOTIONS[0],rival=C.rank(s,pid).find(x=>!x.owned&&!x.champion);
 s.feuds[t.id+':'+rival.id]={wid:t.id,rid:rival.id,format:'tag',heat:60,matches:1,closed:false,since:G.abs()};
 let rematch=null;for(let i=0;i<12&&!rematch;i++){s.offers=s.offers.filter(o=>o.format!=='tag');B.makeOffers(s,G.rand);rematch=B.offers(s,t.id).find(o=>o.tag==='Rematch');}
 assert.ok(rematch&&rematch.b===rival.id,'a hot team feud brings a rematch against that team');
 s.feuds[t.id+':'+rival.id].heat=75;s.feuds[t.id+':'+rival.id].matches=2;s.offers=s.offers.filter(o=>o.format!=='tag');B.makeOffers(s,G.rand);
 const blowoff=B.offers(s,t.id).find(o=>o.tag==='Blow-off');
 assert.ok(blowoff&&blowoff.slot==='main'&&blowoff.blowoff,'a red-hot team feud brings a main-event blow-off');
 // Hand our team the belts: the promoter now offers title defences.
 const p=s.tagCircuit.promotions[pid];p.title={holder:t.id,since:G.abs(),defences:0,lastDefended:G.abs()};
 s.offers=s.offers.filter(o=>o.format!=='tag');B.makeOffers(s,G.rand);
 const defence=B.offers(s,t.id).find(o=>o.tag==='Title defence');
 assert.ok(defence&&defence.title&&defence.slot==='main'&&defence.pid===pid,'champions are offered title defences');
 console.log('PASS team feuds bring rematches and blow-offs; champions get title-defence offers');
}

// D2a: one offer list. Tag offers use the shared helpers and survive the singles sweeps.
{
 const r=boot(17),G=r.OfficeGame,B=r.OfficeTagBookings,C=r.OfficeTagCircuit,s=G.S,t=team(r);
 let o=null;for(let i=0;i<8&&!o;i++){G.endWeek();o=B.offers(s,t.id)[0];}
 assert.ok(o,'a tag offer arrives');
 const singles=s.offers.filter(x=>x.format!=='tag'),tags=s.offers.filter(x=>x.format==='tag');
 assert.ok(singles.length<=11&&tags.length<=6,'singles keep their cap of 11; tag offers have their own cap of 6');
 const listed=s.offers.find(x=>x.id===o.id);
 assert.deepEqual(json(G.offerCandidates(listed).map(w=>w.id)).sort(),json(t.members).sort(),'the team’s two members can take the offer');
 assert.equal(G.purse(listed,null),o.purse,'the shared fee rule gives the team fee');
 // The singles title sweep leaves tag title offers alone.
 const titled={...json(listed),id:'tag-title-check',title:{pid:o.pid,div:'tags'},tag:'Title match'};s.offers.push(titled);
 r.OfficeTerritory.reconcileOrdinaryTitles?.();
 assert.ok(s.offers.some(x=>x.id==='tag-title-check'),'singles title validity never removes a tag title offer');
 s.offers=s.offers.filter(x=>x.id!=='tag-title-check');
 // Signing through the shared book() creates the tag fixture.
 const err=G.book(listed.id,null);assert.equal(err,null,'the shared book() signs a tag offer');
 assert.ok(!s.offers.some(x=>x.id===listed.id),'the signed offer leaves the list');
 const c=s.tagBookings.fixtures.at(-1);assert.equal(c.a,t.id);assert.equal(c.status,'signed');
 // Releasing a member withdraws that team's tag offers.
 let next=null;for(let i=0;i<30&&!next;i++){B.makeOffers(s,G.rand,{only:t.id});next=s.offers.find(x=>x.format==='tag'&&x.participants.includes('sol'));}
 assert.ok(next,'the team has another tag offer before the release');
 G.release('sol');assert.ok(!s.offers.some(x=>x.format==='tag'&&x.participants.includes('sol')),'a released wrestler’s tag offers are withdrawn');
 assert.deepEqual(check(r,G.S,'one offer list'),[]);
 console.log('PASS one offer list: shared cap untouched, candidates, team fee, title sweep, shared booking, release withdraws');
}

// D2b: tag offers are negotiated through the same layers as singles offers, as a team.
{
 function talkThrough(G,o,wid,topic,args){
  for(const arg of args){
   let r=G.talkMove(o.id,wid,'ask:'+topic);if(r.error)return {error:r.error};
   r=G.talkMove(o.id,wid,'arg:'+arg);if(r.error)return {error:r.error};
   if(r.talk?.proposal&&r.talk.step!=='done')r=G.talkMove(o.id,wid,'reply:accept');
   if(r.talk?.step==='done')return r;
  }
  return {error:'no verdict'};
 }
 let feeRaised=0,protectedLoss=0,opened=0;
 for(const seed of [3,11,17,36,43,91,101,202,303,404]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S,t=team(r);
  for(const id of ['kit','sol']){G.W(id).heat=75;G.W(id).pro=85;}
  let o=null;for(let i=0;i<8&&!o;i++){G.endWeek();o=s.offers.find(x=>x.format==='tag'&&B.offers(s,t.id).some(y=>y.id===x.id));}
  if(!o)continue;
  s.focus=2;
  assert.ok(G.meeting(o.id,'kit').error,'one partner cannot negotiate the team’s offer');
  const m=G.meeting(o.id,t.id);assert.ok(!m.error,'the team opens the meeting: '+(m.error||''));opened++;
  assert.ok(m.talk.log[0].text.includes(o.aName)&&m.talk.log[0].text.includes(o.bName),'the booker names both teams');
  assert.ok(G.talkMove(o.id,t.id,'ask:stip:ladder').error,'no stipulation asks for tag matches yet');
  const before=G.purse(o,null),focus=s.focus;
  const res=talkThrough(G,o,t.id,'fee',['crowd']);
  if(!res.error){
   assert.equal(s.focus,focus-1,'the haggle uses one management meeting');
   if(['agreed','counter'].includes(res.talk.verdict)&&G.purse(o,null)>before)feeRaised++;
  }
  // A clean loss can be negotiated into a protected one, and the signed winner follows it.
  // Dockside or Pulse: the television promotions' bookers are harder to move, which is fine.
  // With offers spread across more promotions, look over a few weeks for one.
  const pick=()=>s.offers.find(x=>x.format==='tag'&&x.id!==o.id&&['dock','pulse'].includes(x.pid)&&B.offers(s,t.id).some(y=>y.id===x.id))||null;
  let lose=pick();for(let i=0;i<4&&!lose;i++){G.endWeek();s.focus=2;lose=pick();}
  if(lose&&s.focus>0){
   lose.finish='lose_clean';
   const pr=talkThrough(G,lose,t.id,'protect',['reliability']);
   if(!pr.error&&lose.finish==='lose_protected'){
    assert.equal(G.book(lose.id,t.id),null,'the negotiated offer signs');
    const c=s.tagBookings.fixtures.at(-1);
    assert.equal(c.finish,'lose_protected');assert.equal(c.winner,c.b,'the protected loss still goes to the opponents');
    protectedLoss++;
   }
  }
  assert.deepEqual(check(r,G.S,'tag negotiation '+seed),[]);
 }
 assert.ok(opened>=5,'tag meetings open ('+opened+')');
 assert.ok(feeRaised>0,'a fee haggle can raise the team fee ('+feeRaised+')');
 assert.ok(protectedLoss>0,'a protected loss can be negotiated and signed ('+protectedLoss+')');
 // A team feud counts for stipulation odds exactly as a singles feud does.
 {
  const r=boot(43),G=r.OfficeGame,s=G.S,t=team(r);G.endWeek();
  const rival=s.tagTeams.teams.find(x=>x.owner!=='player');
  s.feuds[t.id+':'+rival.id]={wid:t.id,rid:rival.id,format:'tag',heat:60,matches:2,closed:false,since:G.abs()};
  assert.equal(G.feud(t.id,rival.id).heat,60,'the team feud is found by the two team ids the negotiation uses');
  assert.equal(G.W(t.id),undefined,'own team is not a wrestler');
  assert.equal(G.W(rival.id),undefined,'rival team is not an owned wrestler');
  assert.equal(G.negotiatingParty(t.id).name,t.name,'owned team has a negotiation profile');
  assert.equal(G.negotiatingParty(rival.id),undefined,'rival cannot negotiate as an owned party');
  const before=JSON.stringify(s);
  for(const id of [t.id,rival.id]){
   assert.ok(G.checkIn(id,'bonus').error,'team cannot receive an individual bonus');
   assert.ok(G.setTraining(id,'rest'),'team cannot receive individual training');
   G.release(id);
  }
  assert.equal(JSON.stringify(s),before,'invalid team management cannot change cash, focus, roster or market');
  assert.equal(G.F(rival.id).name,rival.name,'the opposing team resolves too');
 }
 console.log('PASS tag negotiation: team opens the meeting, booker names both teams, fee haggles ('+feeRaised+') and protected losses ('+protectedLoss+') through the shared layers, no tag stipulations yet');
}

// D6: approaching a wrestler in a rival tag team warns first, and breaking the team up
// archives it, vacates its belts and is remembered by their manager.
{
 const r=boot(43),G=r.OfficeGame,A=r.OfficeApproaches,C=r.OfficeTagCircuit,s=G.S;s.cash=1e6;
 const champs=C.PROMOTIONS.map(pid=>C.title(s,pid)).find(Boolean),team=s.tagTeams.teams.find(t=>t.id===champs?.holder&&t.owner!=='player');
 assert.ok(team,'a rival team holds tag belts');
 const target=team.members[0],v=A.view(target);
 assert.ok(v.tagTeam&&v.tagTeam.name===team.name&&v.tagTeam.partner===team.members[1],'the approach screen names the team and the partner');
 assert.ok(v.tagTeam.belts.length>0,'and the belts they would lose');
 // Make them want out, so the approach is accepted.
 r.OfficeAmbitions?.state(s);for(const id of team.members){s.ambitions.w??={};s.ambitions.w[id]={...(s.ambitions.w[id]||{}),sat:0};}
 const grudgeBefore=A.state(s.territory).grudge[team.owner]||0;
 let res=null;for(let i=0;i<6&&!res?.ok;i++){s.focus=2;A.state(s.territory).approached[target]=null;res=A.approach(target);if(!res.ok)G.endWeek();}
 if(res?.ok){
  G.save();
  assert.ok(!r.OfficeTagTeams.teamOf(s,target),'the team is broken up');
  assert.ok(!C.PROMOTIONS.some(pid=>C.title(s,pid)?.holder===team.id),'its belts are vacated');
  assert.ok((A.state(s.territory).grudge[team.owner]||0)>=grudgeBefore+3,'the manager remembers the signing and the break-up');
  const mail=s.inbox.find(m=>m.subject?.startsWith('You took'));
  assert.ok(mail&&mail.body.some(l=>l.includes(team.name)&&l.includes('finished')),'the inbox explains the break-up');
  console.log('PASS poaching a tag team member: warned first, team archived, belts vacated, grudge and inbox note');
 }else console.log('PASS poaching warning shown (the approach was refused on these seeds: '+(res?.error||res?.text)+')');
}

// Tag deals go on the promoter's record of kept and broken deals, as singles deals do,
// against the team that negotiated them.
{
 let played=0,negotiated=0,cancelled=0;
 for(const seed of [43,17,91,11,36,101]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,NC=r.OfficeNegotiationCareer,s=G.S,t=team(r);
  for(const id of ['kit','sol']){G.W(id).heat=75;G.W(id).pro=85;}
  let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(s,G.rand,{only:t.id});o=B.offers(s,t.id).find(x=>x.eventAbs===G.abs()+1)||B.offers(s,t.id)[0];}
  if(!o)continue;
  // Haggle the fee when there is time, so some deals are negotiated.
  s.focus=2;let talked=false;
  if(!G.meeting(o.id,t.id).error){let m=G.talkMove(o.id,t.id,'ask:fee');if(!m.error){m=G.talkMove(o.id,t.id,'arg:crowd');if(m.talk?.proposal&&m.talk.step!=='done')m=G.talkMove(o.id,t.id,'reply:accept');talked=['agreed','counter'].includes(m.talk?.verdict);}}
  assert.equal(G.book(o.id,t.id),null,'the tag offer signs');
  const c=s.tagBookings.fixtures.at(-1),rows=NC.ledger().filter(x=>x.cid===c.id);
  assert.equal(rows.length,1,'one ledger row for the signed tag deal');
  const row=rows[0];
  assert.equal(row.format,'tag');assert.equal(row.wid,t.id,'recorded against the team');assert.equal(row.rid,c.b);
  assert.equal(row.status,'scheduled');assert.equal(row.agreed.fee,c.purse);
  if(talked){assert.equal(row.mode,'negotiated');assert.ok(c.negotiation,'the agreement is kept on the fixture');negotiated++;}
  if(seed%3===0){
   assert.ok(!B.cancel(s,c.id).error);
   assert.equal(NC.ledger().find(x=>x.cid===c.id).status,'cancelled','a withdrawn tag deal is a cancelled deal');
   assert.equal(NC.memory(c.pid,t.id).status,'cancelled','and the promoter remembers it at the next meeting');
   cancelled++;continue;
  }
  while(G.abs()<c.week)G.endWeek();
  if(!B.pending(s).some(x=>x.id===c.id))continue;
  run(r,B.start(s,c.id));G.atomicSettlement(()=>B.settle(s,c.id));
  const done=NC.ledger().find(x=>x.cid===c.id),h=s.history.find(h=>h.cid===c.id);
  assert.equal(done.status,h.contractHonoured?'fulfilled':'broken','the result decides kept or broken');
  assert.equal(done.stars,Number(h.stars)||0);
  assert.equal(NC.memory(c.pid,t.id).status,done.status,'the promoter remembers the team’s last deal');
  G.endWeek();assert.equal(NC.ledger().find(x=>x.cid===c.id).status,done.status,'the week end leaves a settled deal alone');
  assert.deepEqual(check(r,G.S,'tag ledger '+seed),[]);played++;
 }
 assert.ok(played>=2&&cancelled>=1,'tag deals reach the record ('+played+' played, '+cancelled+' cancelled, '+negotiated+' negotiated)');
 console.log('PASS tag deals on the record: '+played+' played, '+cancelled+' cancelled, '+negotiated+' negotiated; remembered against the team');
}

// Offers follow the circuit's weekly booking: a rival the circuit books that week (a launch
// tournament semi-final, say) is never offered for the same date, so every offer can be signed.
{
 let seen=0,thisWeek=0;
 for(const seed of [3,7,11,17,36,43,91,101]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings;team(r);
  for(let week=0;week<6;week++){
   G.endWeek();const now=G.abs();
   const circuit=new Set((G.S.tagCircuit.results||[]).filter(x=>x.week===now).flatMap(x=>x.participants));
   for(const o of G.S.offers.filter(x=>x.format==='tag')){
    seen++;if(o.eventAbs===now)thisWeek++;
    assert.ok(B.candidates(G.S,o).length,'offer '+o.id+' (seed '+seed+', week '+now+') can be signed');
    if(o.eventAbs===now)assert.ok(!o.bMembers.some(id=>circuit.has(id)),'the rival is not working a circuit match that week');
   }
  }
 }
 assert.ok(seen>=40&&thisWeek>=10,'offers checked ('+seen+', '+thisWeek+' this week)');
 console.log('PASS every tag offer can be signed: '+seen+' offers ('+thisWeek+' for this week) after the circuit books its week');
}


// P12B: ordinary offer rolls can all fail; the immediate-work fallback
// must still use a real available rival, at normal terms, without taking
// signed dates or making an injured team bookable.
{
 let checked=0,unavailable=0,withFuture=0;
 for(const seed of [3,11,17,36,43,91,101,202]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S,t=team(r);
  // Find actual eligible rivals through the regular generator. Keep a
  // valid future offer if present, then force all ordinary rolls to miss.
  const now=G.abs();
  B.makeOffers(s,()=>.1,{only:t.id});
  const future=B.offers(s,t.id).find(o=>o.eventAbs>now&&!o.tagProgramme);
  s.offers=s.offers.filter(o=>!B.isTagOffer(o)||o.id===future?.id);
  if(future)withFuture++;
  const singles=json(s.offers.filter(o=>!B.isTagOffer(o)));
  B.makeOffers(s,()=>.999,{only:t.id});
  const offers=B.offers(s,t.id),today=offers.find(o=>o.eventAbs===now);
  assert.deepEqual(json(s.offers.filter(o=>!B.isTagOffer(o))),singles,'fallback does not change singles offers');
  assert.ok(s.offers.filter(B.isTagOffer).length<=6);
  if(!today){unavailable++;continue;}
  checked++;
  assert.equal(today.expiresAbs,now);
  assert.equal(today.purse,B.teamFee(s,today),'no fee subsidy');
  assert.equal(new Set(today.participants).size,4);
  assert.ok(B.offerAvailability(s,today).every(x=>x.ready));
  if(future)assert.ok(offers.some(x=>x.id===future.id),'future work remains an option');
  const keys=offers.filter(o=>o.eventAbs===now).map(o=>o.id);
  B.makeOffers(s,()=>.999,{only:t.id});
  assert.deepEqual(json(B.offers(s,t.id).filter(o=>o.eventAbs===now).map(o=>o.id)),json(keys),'no repeated fallback when current work exists');
  // An injury cannot be bypassed by the fallback.
  G.W('kit').injury=2;B.makeOffers(s,()=>.999,{only:t.id});
  assert.ok(!B.offers(s,t.id).some(o=>o.eventAbs===now),'injured partner prevents current work');
  G.W('kit').injury=0;B.makeOffers(s,()=>.999,{only:t.id});
  const restored=B.offers(s,t.id).find(o=>o.eventAbs===now);
  assert.ok(restored,'work offered again when available');
  const c=B.book(s,restored.key).booking;assert.ok(c);
  B.makeOffers(s,()=>.999,{only:t.id});
  assert.ok(!B.offers(s,t.id).some(o=>o.eventAbs===now),'signed date cannot be double booked');
  assert.equal(B.pending(s).filter(x=>x.a===t.id).length,1);
  assert.deepEqual(check(r,s,'P12B fallback '+seed),[]);
 }
 assert.ok(checked>=3,'available current-week alternatives exercised: '+checked);
 assert.ok(withFuture>0,'future offer coexistence exercised');
 console.log('P12B FALLBACK '+JSON.stringify({checked,unavailable,withFuture}));
}
