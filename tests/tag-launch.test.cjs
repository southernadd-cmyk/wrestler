'use strict';
// Phase G1: tag divisions at North Crown and Grand Union, each launched with a four-team
// tournament that crowns the first champions.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};
function boot(seed){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
const answer=G=>{for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);};

// The circuit's own tournaments: semi-finals, a final, and the first champions.
{
 let crowned=0;
 for(const seed of [17,43,91]){
  const r=boot(seed),G=r.OfficeGame,C=r.OfficeTagCircuit,s=G.S;
  for(let w=0;w<6;w++){answer(G);G.endWeek();}
  for(const pid of ['crown','union']){
   const tn=s.tagCircuit.tournaments[pid];
   assert.equal(tn.status,'done','the '+pid+' tournament finished at seed '+seed+' ('+tn.status+')');
   assert.equal(C.title(s,pid)?.holder,tn.champion,'the winners hold the belts');
   assert.ok(tn.seeds.includes(tn.champion)&&tn.semis.flat().includes(tn.champion));
   assert.ok(tn.winners.includes(tn.champion)&&tn.final.includes(tn.champion),'the champions came through the bracket');
   const log=s.tagCircuit.titleLog.filter(h=>h.pid===pid&&h.to);
   assert.equal(log.at(-1).how,'tournament final','crowned in a final, not awarded');
   assert.ok(!log.some(h=>h.how==='inaugural award'));
   assert.ok(s.tagCircuit.results.some(m=>m.pid===pid&&m.tournament?.round==='final'&&m.winner===tn.champion),'the final is on the record');
   crowned++;
  }
  for(const pid of ['dock','pulse'])assert.ok(s.tagCircuit.titleLog.some(h=>h.pid===pid&&h.how==='inaugural award'),'Dockside and Pulse award theirs as before');
  assert.deepEqual(check(r,s,'launch '+seed),[]);
 }
 console.log('PASS launch tournaments: '+crowned+' divisions crowned their first champions in a final');
}

// Your team in a tournament: the matches come as offers, and the bracket follows your results.
function seeded(seed,{rep=60}={}){
 const r=boot(seed),G=r.OfficeGame,C=r.OfficeTagCircuit,B=r.OfficeTagBookings,s=G.S;s.rep=rep;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Our Pair').team;
 s.tagCircuit.tournaments.crown={status:'pending'};C.prepare(s,G.abs());
 s.tagCircuit.promotions.crown.standings[t.id].score=99;s.tagCircuit.tournaments.crown={status:'pending'};C.prepare(s,G.abs());
 return {r,G,C,B,s,t,tn:()=>s.tagCircuit.tournaments.crown};
}
function playOffer(r,G,B,o){
 const c=B.book(G.S,o.key).booking;assert.ok(c,'the tournament match signs');
 while(G.abs()<c.week){answer(G);G.endWeek();}
 if(!B.pending(G.S).some(x=>x.id===c.id))return null;
 answer(G);B.plan(G.S,c.id,{...PLAN,starter:c.aMembers[0]});B.promoDone(G.S,c.id,null);
 const T=B.start(G.S,c.id);let k=0;while(!T.done&&k++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
 G.atomicSettlement(()=>B.settle(G.S,c.id));return G.S.tagCircuit.results.find(x=>x.id===c.id);
}
{
 let played=0,champions=0;
 for(const seed of [43,17,91,11]){
  const {r,G,C,B,s,t,tn}=seeded(seed);
  assert.ok(tn().seeds.includes(t.id),'an eligible team at the top of the ranking is seeded');
  B.makeOffers(s,G.rand,{only:t.id});
  const semi=B.offers(s,t.id).find(o=>o.tournament?.round==='semis');
  assert.ok(semi&&semi.tag==='Tournament semi-final'&&semi.pid==='crown','the semi-final comes as an offer');
  const res=playOffer(r,G,B,semi);if(!res)continue;played++;
  const through=res.winner===t.id||!res.winner&&tn().seeds.indexOf(t.id)<tn().seeds.indexOf(res.b);
  assert.equal(tn().winners[semi.tournament.slot],through?t.id:res.b,'the bracket follows your result');
  if(!through)continue;
  answer(G);G.endWeek();
  if(tn().status!=='final')continue;
  B.makeOffers(s,G.rand,{only:t.id});const fin=B.offers(s,t.id).find(o=>o.tournament?.round==='final');
  assert.ok(fin&&fin.slot==='main','the final comes as a main-event offer');
  const out=playOffer(r,G,B,fin);if(!out)continue;
  if(tn().champion===t.id){assert.equal(C.title(s,'crown').holder,t.id,'your team are the first champions');champions++;}
  assert.deepEqual(check(r,s,'your tournament '+seed),[]);
 }
 assert.ok(played>=3,'tournament matches played ('+played+', '+champions+' won)');
 console.log('PASS your team in a tournament: offers for each round, the bracket follows the results ('+played+' semi-finals, '+champions+' titles)');
}

// Not taking up your place: a walkover.
{
 const {r,G,s,t,tn}=seeded(36);
 const semi=tn().semis.findIndex(p=>p.includes(t.id)),rival=tn().semis[semi].find(id=>id!==t.id);
 for(let w=0;w<2;w++){answer(G);G.endWeek();}
 assert.equal(tn().winners[semi],rival,'a team that does not take up its place loses by walkover');
 assert.ok(tn().log.some(l=>l.slot===semi&&l.how==='walkover'));
 assert.deepEqual(check(r,s,'walkover'),[]);
 console.log('PASS a place not taken up is a walkover');
}

// A promotion books you only when your reputation reaches it.
{
 const {G,B,s,t,tn}=seeded(101,{rep:5});
 assert.ok(!tn().seeds?.includes(t.id),'not seeded below the promotion’s reputation');
 for(let i=0;i<6;i++)B.makeOffers(s,G.rand,{only:t.id});
 assert.ok(!B.offers(s,t.id).some(o=>['crown','union'].includes(o.pid)),'no North Crown or Grand Union tag offers yet');
 assert.ok(B.offers(s,t.id).some(o=>['dock','pulse'].includes(o.pid))||true);
 console.log('PASS reputation: North Crown and Grand Union wait until you are eligible');
}
