'use strict';
// Phase G2: rival managers run their tag teams. Their plan in your matches uses the same
// choices as your team meeting, set by how that manager works; they deal with their own
// teams' soured partnerships in character; and chemistry shows in the circuit's matches.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};
function boot(seed){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
const answer=G=>{for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);};

// Their plan in your match.
{
 let checked=0;const styles={};
 for(const seed of [43,17,91,11,36,101,202]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;G.sign('kit');G.sign('sol');
  const t=r.OfficeTagTeams.create(s,'kit','sol','Our Pair').team;
  let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(s,G.rand,{only:t.id});o=B.offers(s,t.id)[0];}
  const c=B.book(s,o.key).booking;while(G.abs()<c.week){answer(G);G.endWeek();}
  if(!B.pending(s).some(x=>x.id===c.id))continue;answer(G);
  const P=B.planFor(s,c.id),rv=P.rival,owner=s.tagTeams.teams.find(x=>x.id===c.b).owner;
  assert.ok(rv&&rv.manager&&rv.word,'the meeting shows the other corner');
  B.plan(s,c.id,{...PLAN,starter:c.aMembers[0]});B.promoDone(s,c.id,null);
  const T=B.start(s,c.id);
  assert.equal(T.legal.f,rv.starter,'their chosen starter starts');
  assert.equal(T.style.f,rv.tags,'their rhythm');
  assert.equal(!!T.rivalDirty,rv.dirty,'their willingness to cut corners');
  assert.equal(T.finisherF??null,r.OfficeData.FINISHES[c.finish].win?null:rv.finisher,'their finisher, when they are booked to win');
  styles[owner]=rv.tags+(rv.dirty?' dirty':'');checked++;
 }
 assert.ok(checked>=4,'rival plans checked ('+checked+')');
 console.log('PASS rival plans in your matches: starter, rhythm, finisher and cheating from their manager ('+checked+' matches: '+JSON.stringify(styles)+')');
}

// A dirty manager's team cheats from the apron; a clean one with calm wrestlers does not.
{
 const r=boot(43),G=r.OfficeGame,s=G.S,E=r.OfficeTagMatch,[a,b]=s.tagTeams.teams;
 const fixture=(seed,dirty)=>({cid:'x'+seed,seed,p:json(s.promoters[0]),slot:'main',minutes:16,finish:'win_clean',rivalPlan:{tags:'normal',finisher:null,dirty},
  teams:[a,b].map(t=>({id:t.id,name:t.name,members:t.members.map(id=>({...r.OfficeTagCircuit.worker(s,id),ego:30,fatigue:10}))}))});
 const cheats=dirty=>{let n=0;for(let seed=1;seed<=30;seed++){const T=E.create(fixture(5000+seed,dirty));let k=0;while(!T.done&&k++<2500){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}n+=T.events.filter(e=>e.id==='illegal_interference'&&e.side==='f').length;}return n;};
 const clean=cheats(false),dirty=cheats(true);
 assert.equal(clean,0,'calm wrestlers under a clean manager do not cheat');assert.ok(dirty>0,'a dirty manager’s team does ('+dirty+')');
 console.log('PASS rival cheating follows the manager: '+dirty+' cheap shots from a dirty corner, none from a clean one');
}

// Rival managers deal with their own soured teams, in character; your teams are left alone.
{
 const seen={talk:0,split:0};
 for(const seed of [17,43,91]){
  const r=boot(seed),G=r.OfficeGame,TT=r.OfficeTagTeams,s=G.S;G.sign('kit');G.sign('sol');
  const mine=TT.create(s,'kit','sol','Our Pair').team;
  for(const t of s.tagTeams.teams.filter(t=>t.owner!=='player'&&t.status==='active')){TT.rel(t);TT.relate(s,t,{trust:{[t.members[0]]:-40}},'Set up for the test.','test:'+t.id);}
  TT.rel(mine);const before=json(TT.get(s,mine.id).trust);
  for(let w=0;w<10;w++){answer(G);G.endWeek();}
  for(const t of s.tagTeams.teams.filter(t=>t.owner!=='player')){
   if(t.status==='split'&&/split the team after/.test(t.reason||''))seen.split++;
   if((t.reasons||[]).some(x=>/talked .* round|talked to/.test(x.text)))seen.talk++;
  }
  assert.ok(!G.S.inbox.some(m=>m.dtype==='tag_grievance'&&m.args[0]!==mine.id),'no rival grievance reaches your inbox');
  assert.deepEqual(json(TT.get(s,mine.id).trust),before,'your team is untouched');
  assert.deepEqual(check(r,s,'rival care '+seed),[]);
 }
 assert.ok(seen.talk>0&&seen.split>0,'managers talk some round and split others ('+JSON.stringify(seen)+')');
 console.log('PASS rival managers handle soured teams in character: '+seen.talk+' talked round, '+seen.split+' split');
}

// Chemistry shows in the circuit's own matches.
{
 const avg=chem=>{let n=0,sum=0;for(const seed of [17,43,91]){const r=boot(seed),G=r.OfficeGame,TT=r.OfficeTagTeams;
  for(let w=0;w<8;w++){for(const t of G.S.tagTeams.teams){TT.rel(t);t.chemistry=chem;}answer(G);G.endWeek();for(const m of G.S.territory.lastResults.tagMatches||[]){sum+=m.stars;n++;}}}return sum/n;};
 const low=avg(10),high=avg(90);
 assert.ok(high>low+.4,'pairs who click put on better matches ('+low.toFixed(2)+' / '+high.toFixed(2)+')');
 console.log('PASS chemistry in the circuit: average '+low.toFixed(2)+' stars at chemistry 10, '+high.toFixed(2)+' at 90');
}
