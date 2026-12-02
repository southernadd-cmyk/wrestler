'use strict';
// Phase G3: Ringfax covers the tag scene on page 303, in builds that run tag teams only.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const text=p=>(p.subpages?p.subpages.flat():p.lines).map(l=>l.text).join('\n');
const answer=G=>{for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);};

// Without tag teams, Ringfax is exactly as it was.
{
 const {root:r}=engine(43);r.OfficeGame.fresh();
 const pages=r.OfficeRingfax.build(r.OfficeGame.S);
 assert.equal(pages[303],undefined,'no tag page in the live game');
 assert.ok(!text(pages[100]).includes('303'),'and no index link to one');
 console.log('PASS live Ringfax unchanged: no tag page, no index link');
}

// With tag teams: champions, the launch tournament, results, formations and splits.
{
 const {root:r}=engine(43,null,{features:{tagTeams:true}});const G=r.OfficeGame,TT=r.OfficeTagTeams;G.fresh();
 let pages=r.OfficeRingfax.build(G.S);
 assert.ok(text(pages[100]).includes('303 TAG TEAMS'),'the index links the tag page');
 let page=text(pages[303]);
 assert.ok(/THE CHAMPIONS/.test(page)&&/DOCKSIDE/.test(page)&&/GRAND UNION/.test(page),'every promotion is listed');
 assert.ok(/Tournament semi-finals/.test(page),'a launch tournament under way is shown');
 for(let w=0;w<6;w++){answer(G);G.endWeek();}
 // A rival team splits, so the page has something on the move.
 const rival=G.S.tagTeams.teams.find(t=>t.owner!=='player'&&t.status==='active');TT.split(G.S,rival.id,rival.owner);
 pages=r.OfficeRingfax.build(G.S);page=text(pages[303]);
 const crown=r.OfficeTagCircuit.title(G.S,'crown');assert.ok(crown,'North Crown has champions');
 const champs=G.S.tagTeams.teams.find(t=>t.id===crown.holder).name;
 assert.ok(page.includes(champs),'the new North Crown champions are named');
 assert.ok(/LATEST TAG RESULTS/.test(page)&&/ bt /.test(page),'tag results are reported');
 assert.ok(page.includes(rival.name+': split'),'a split is reported');
 for(const l of (pages[303].subpages||[pages[303].lines]).flat())assert.ok(l.text.length<=40,'teletext width: '+l.text);
 assert.ok(pages[303].subpages.every(p=>p.length<=17),'each subpage fits the screen');
 console.log('PASS Ringfax 303: champions at all four promotions, the launch tournament, results and splits, within the teletext grid');
}

// Ringfax readers follow your tag matches: picks for a signed tag match, scored on the
// result; their favourite wrestlers gain or lose support in tag bouts; the letters page
// can take your tag match as its topic. A withdrawn tag match voids its picks.
{
 const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};
 let settled=0,moved=0,letters=0;
 for(const seed of [43,17,91]){
  const {root:r}=engine(seed,null,{features:{tagTeams:true}});const G=r.OfficeGame,B=r.OfficeTagBookings,RF=r.OfficeRingfax;G.fresh();
  const s=G.S;s.cash=100000;G.sign('kit');G.sign('sol');
  const t=r.OfficeTagTeams.create(s,'kit','sol','Our Pair').team;
  let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(s,G.rand,{only:t.id});o=B.offers(s,t.id)[0];}
  const c=B.book(s,o.key).booking;
  const p=s.ringfaxFans.predictions.find(p=>p.cid===c.id);
  assert.ok(p&&p.format==='tag'&&p.status==='open'&&p.aName==='Our Pair','your tag match gets reader picks');
  assert.ok(p.picks.length===8&&p.picks.every(v=>[c.a,c.b].includes(v.pick)),'every reader picks a team');
  const pages=r.OfficeRingfax.build(s);assert.ok(text(pages[504]).includes('Our Pair'),'the reader poll shows it');
  // A reader at that promotion follows Kit.
  const fan=Object.values(s.ringfaxFans.readers).find(f=>f.home===c.pid)||Object.values(s.ringfaxFans.readers)[0];
  fan.home=c.pid;fan.favourite='kit';fan.support=5;
  while(G.abs()<c.week){answer(G);G.endWeek();fan.home=c.pid;fan.favourite='kit';fan.support=5;}
  if(!B.pending(s).some(x=>x.id===c.id))continue;answer(G);
  B.plan(s,c.id,{...PLAN,starter:c.aMembers[0]});B.promoDone(s,c.id,null);
  const T=B.start(s,c.id);let k=0;while(!T.done&&k++<3000){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
  G.atomicSettlement(()=>B.settle(s,c.id));
  const h=s.history.find(h=>h.cid===c.id);
  if(p.status==='settled'){settled++;assert.equal(p.winner,T.final.winner,'the picks are scored on the result');}
  else assert.equal(p.status,'void','a result with no winner voids the picks');
  const support=s.ringfaxFans.readers[fan.id].support;
  answer(G);G.endWeek();
  const after=s.ringfaxFans.readers[fan.id];
  const won=T.final.winner===t.id;
  assert.equal(after.support,won?7:4,'Kit’s fan '+(won?'gains':'loses')+' support with the tag result');moved++;
  if(s.ringfaxFans.threads.some(th=>th.sourceId==='player:'+c.id&&th.topic.includes('Our Pair')))letters++;
  assert.deepEqual(check(r,s,'ringfax tag '+seed),[]);
  // A withdrawn tag booking voids its picks.
  let o2=null;for(let i=0;i<10&&!o2;i++){B.makeOffers(s,G.rand,{only:t.id});o2=B.offers(s,t.id).find(x=>x.eventAbs>G.abs());}
  if(o2){const c2=B.book(s,o2.key).booking;B.cancel(s,c2.id);assert.equal(s.ringfaxFans.predictions.find(p=>p.cid===c2.id).status,'void','a withdrawn match voids its picks');}
 }
 assert.ok(moved>=2,'fan support checked ('+moved+')');assert.ok(letters>=1,'a tag match made the letters page');
 console.log('PASS Ringfax readers and tags: picks on '+settled+' settled tag matches, fan support moved in '+moved+', '+letters+' letters about your tag match');
}
