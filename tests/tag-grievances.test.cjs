'use strict';
// Phase F3: grievances, crises, splits and reunions, and the traceable chain the plan asks
// for: a singles decision, a change in team trust, a crisis, and its consequence.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};
const fin=(o={})=>({stars:2.75,crowd:61,crowdPeak:68,outcome:'booked',botches:0,script:.9,adj:{purseMul:1,rep:0,trust:0,heat:0,morale:0},minutes:12,plan:'brawl',stamina:45,injury:0,ignored:0,callsUsed:[],log:[],...o});
let n=0;
function setup(seed=43,{ego=75}={}){
 const {root:r}=engine(seed,null,{features:{tagTeams:true}});const G=r.OfficeGame,TT=r.OfficeTagTeams;G.fresh();G.S.cash=100000;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);G.W('sol').ego=ego;G.W('kit').ego=40;
 const t=TT.create(G.S,'kit','sol','Our Pair').team;TT.rel(t);
 const singles=(o={})=>G.applyResult({id:'g-'+(n++),wid:'kit',rid:r.OfficeData.FOES[0].id,pid:'dock',slot:'main',minutes:15,finish:'win_clean',purse:300,feudHeat:0,blowoff:false,eventAbs:G.abs(),...o},fin());
 const decisions=()=>G.S.inbox.filter(m=>m.dtype==='tag_grievance');
 const answerOthers=()=>{for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer&&!['tag_grievance','tag_reunion'].includes(m.dtype)))G.answer(m.id,m.options.at(-1).id);};
 const week=()=>{answerOthers();G.endWeek();answerOthers();};
 return {r,G,TT,t,singles,decisions,week,team:()=>TT.get(G.S,t.id)};
}
function playTag(r,G,teamId){
 const B=r.OfficeTagBookings;let o=null;for(let i=0;i<12&&!o;i++){B.makeOffers(G.S,G.rand,{only:teamId});o=B.offers(G.S,teamId)[0];}
 if(!o)return null;const c=B.book(G.S,o.key).booking;
 while(G.abs()<c.week){for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);G.endWeek();}
 if(!B.pending(G.S).some(x=>x.id===c.id))return null;
 for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);
 B.plan(G.S,c.id,{...PLAN,starter:c.aMembers[0]});B.promoDone(G.S,c.id,null);
 const T=B.start(G.S,c.id);let k=0;while(!T.done&&k++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
 const refused=T.events.filter(e=>e.id==='tag_refused');G.atomicSettlement(()=>B.settle(G.S,c.id));
 return {T,refused};
}

// The chain: a run of singles title shots for one member; the partner's trust falls; a
// grievance names the cause; left alone it becomes a crisis; the partner refuses tags in
// the ring; the team is split. Every step is on the record.
{
 let refusedSomewhere=0,chains=0;
 for(const seed of [43,17,91,11,36,101]){
  const {r,G,TT,t,singles,decisions,week,team}=setup(seed);
  for(let i=0;i<9;i++)singles({title:{pid:'dock',div:'men'}});
  assert.ok(team().trust.sol<35,'the partner stops trusting a teammate on a singles run ('+team().trust.sol+')');
  week();
  const d=decisions()[0];assert.ok(d,'a grievance is raised');
  assert.equal(team().grievance.member,'sol');assert.equal(team().grievance.kind,'trust');
  assert.ok(d.body.join(' ').includes('title shot'),'the grievance names the real cause');
  assert.deepEqual(json(d.options.map(o=>o.id)),['talk','promise','pause','split','leave']);
  assert.equal(G.answer(d.id,'leave'),'You let it ride. It may blow over.');
  week();week();
  assert.equal(team().grievance.status,'crisis','left alone, it becomes a crisis');
  assert.ok(G.S.inbox.some(m=>m.subject==='Crisis: Our Pair'));
  assert.equal(r.OfficeTagGrievances.refusing(G.S,t.id),'sol');
  const played=playTag(r,G,t.id);
  if(played){assert.equal(played.T.refuse?.w,'sol','the match knows who is refusing');refusedSomewhere+=played.refused.length;
   for(const e of played.refused)assert.equal(e.to,'sol','only the aggrieved partner refuses');}
  const out=r.OfficeTagGrievances.address(G.S,t.id,'split');assert.ok(out.text,'the crisis is dealt with from the team screen');
  assert.equal(team().status,'split','the consequence: the team ends');
  const why=team().reasons.map(x=>x.text).join(' | ');
  assert.ok(/title shot/.test(why)&&/went unanswered/.test(why),'the chain is traceable: '+why);
  assert.deepEqual(check(r,G.S,'chain '+seed),[]);chains++;
 }
 assert.ok(chains>=5&&refusedSomewhere>0,'chains traced ('+chains+'), and a refused tag happened ('+refusedSomewhere+')');
 console.log('PASS traceable chain x'+chains+': singles title shots, falling trust, a grievance naming them, a crisis, '+refusedSomewhere+' refused tags, a split');
}

// The answers.
{
 // Talking it through uses a meeting and helps with a problem between the two of them.
 const a=setup(43);for(let i=0;i<9;i++)a.singles({title:{pid:'dock',div:'men'}});a.week();
 const focus=a.G.S.focus,before=a.team().trust.sol;
 const text=a.G.answer(a.decisions()[0].id,'talk');
 assert.equal(a.G.S.focus,focus-1,'talking uses a meeting');assert.ok(a.team().trust.sol>before,'and trust improves: '+text);
 assert.equal(a.team().grievance.status,'resolved');
 // A promise for the team, broken.
 const b=setup(17);for(let i=0;i<9;i++)b.singles({title:{pid:'dock',div:'men'}});b.week();
 b.G.answer(b.decisions()[0].id,'promise');assert.equal(b.team().grievance.status,'promised');
 const c0=b.team().commitment.sol;for(let i=0;i<6;i++)b.week();
 assert.equal(b.team().grievance.status,'resolved');assert.ok(b.team().commitment.sol<c0,'a broken promise makes it worse');
 assert.ok(b.team().reasons.some(x=>/You broke your promise/.test(x.text)));
 // A singles ambition answered with a singles promise, kept.
 const k=setup(91);k.TT.relate(k.G.S,k.team(),{commitment:{kit:-40}},'Kit wants a singles title shot and is not getting it.','test');k.week();
 const g=k.team().grievance;assert.equal(g.member,'kit');assert.equal(g.promiseKind,'singles','an ambition is answered with a singles promise');
 k.G.answer(k.decisions()[0].id,'promise');k.singles({slot:'main'});k.week();
 assert.equal(k.team().grievance.status,'resolved');assert.ok(k.team().reasons.some(x=>/You kept your promise/.test(x.text)),'a kept promise mends it');
 // Time apart.
 const p=setup(11);for(let i=0;i<9;i++)p.singles({title:{pid:'dock',div:'men'}});p.week();
 p.G.answer(p.decisions()[0].id,'pause');assert.equal(p.team().status,'paused');
 let weeks=0;while(p.team().grievance.status==='cooling'&&weeks++<12)p.week();
 assert.equal(p.team().grievance.status,'resolved','time apart settles it ('+weeks+' weeks)');
 assert.ok(p.team().members.every(id=>p.team().trust[id]>=45&&p.team().commitment[id]>=45));
 console.log('PASS answers: talking (one meeting), a broken team promise, a kept singles promise, and time apart ('+weeks+' weeks)');
}

// A healthy, compatible team stays together without grievances.
{
 const {G,decisions,week,team}=setup(36,{ego:30});
 for(let w=0;w<12;w++)week();
 assert.equal(decisions().length,0,'no grievance in twelve quiet weeks');assert.equal(team().status,'active');
 console.log('PASS a healthy team: twelve weeks, no grievances');
}

// A reunion, once they have patched things up.
{
 const {r,G,TT,t,week,team}=setup(101,{ego:30});
 TT.split(G.S,t.id);r.OfficeBonds.shift('kit','sol',30,'friend','They stayed friends.','test-friend');
 let asked=null;for(let w=0;w<10&&!asked;w++){week();asked=G.S.inbox.find(m=>m.dtype==='tag_reunion'&&!m.answer);}
 assert.ok(asked,'a split pair who get on ask for another run');
 G.answer(asked.id,'reunite');
 const back=TT.teamOf(G.S,'kit');assert.ok(back&&back.members.includes('sol')&&back.status==='active','they are back together');
 assert.ok(back.trust.kit>=50&&back.commitment.kit>=60,'from a steadier place');
 assert.deepEqual(check(r,G.S,'reunion'),[]);
 console.log('PASS reunion: a split pair who get on ask again, and come back steadier');
}
