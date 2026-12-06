'use strict';
// Phase G5: multi-season balance. The tag ladder ranks results rather than how often a team
// works, ordinary offers vary the opponent, either partner can start and the match still
// settles, and a two-season career keeps teams, belts and opponents healthy.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const {run}=require('../tools/tag-balance-audit.cjs');
const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};
function boot(seed){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
const answer=G=>{for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);};

// The ladder: a win earns what the loss costs, and more when beating a team above you.
{
 const r=boot(43),G=r.OfficeGame,C=r.OfficeTagCircuit,s=G.S;
 const [a,b]=s.tagTeams.teams.filter(t=>t.owner!=='player'&&t.status==='active');
 const st=t=>s.tagCircuit.promotions.dock.standings[t.id]??=({score:50,matches:0,wins:0,losses:0,draws:0});
 const bout=(n,winner,stars=3)=>C.record(s,{id:'g5-'+n,pid:'dock',week:G.abs(),a:a.id,b:b.id,aName:a.name,bName:b.name,aMembers:a.members.slice(),bMembers:b.members.slice(),
  participants:[...a.members,...b.members],winner:winner.id,finish:'pinfall',minutes:12},{stars,condition:{}});
 st(a).score=50;st(b).score=50;bout(1,a);
 assert.equal(st(a).score-50,50-st(b).score,'an even bout moves both teams the same distance');
 assert.equal(st(a).score,54,'an even win is worth four');
 st(a).score=20;st(b).score=70;bout(2,a);
 const upset=st(a).score-20;assert.ok(upset>=9,'an upset win is worth more ('+upset+')');
 st(a).score=70;st(b).score=20;bout(3,a);
 assert.equal(st(a).score-70,1,'beating a team far below you is worth little');
 console.log('PASS tag ladder: even bouts move both teams equally, upsets are worth '+upset+', mismatches 1');
}

// Either partner can start, for your team or theirs, and the match settles.
{
 let settled=0;
 for(const seed of [43,17,91]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;G.sign('kit');G.sign('sol');
  const t=r.OfficeTagTeams.create(s,'kit','sol','Our Pair').team;
  let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(s,G.rand,{only:t.id});o=B.offers(s,t.id)[0];}
  const c=B.book(s,o.key).booking;while(G.abs()<c.week){answer(G);G.endWeek();}
  if(!B.pending(s).some(x=>x.id===c.id))continue;answer(G);
  B.plan(s,c.id,{...PLAN,starter:c.aMembers[1]});B.promoDone(s,c.id,null);
  const T=B.start(s,c.id);assert.equal(T.legal.w,c.aMembers[1],'your second wrestler starts');
  let k=0;while(!T.done&&k++<3000){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
  G.atomicSettlement(()=>B.settle(s,c.id));
  assert.equal(s.history.filter(h=>h.cid===c.id).length,1,'the match is on the record');
  assert.deepEqual(check(r,s,'starter '+seed),[]);settled++;
 }
 assert.ok(settled>=2,'matches settled ('+settled+')');
 console.log('PASS either partner can start: '+settled+' matches settled with your second wrestler starting');
}

// Two seasons of a tag career: integrity, team survival, belts, and opponent variety.
{
 const a=run(27,{seasons:2});
 assert.deepEqual(a.errors,[],'the career stays valid');
 assert.ok(a.survival.activeBySeason.every(n=>n>=8),'the circuit keeps enough teams ('+a.survival.activeBySeason+')');
 for(const [pid,n] of Object.entries(a.titles.vacantWeeks))assert.ok(n<=6,pid+' belts are not left vacant for long ('+n+' weeks)');
 assert.ok(a.variety.playerMatches>=10,'your team works regularly ('+a.variety.playerMatches+')');
 assert.ok(a.variety.playerOpponents>=5,'against several teams ('+a.variety.playerOpponents+')');
 assert.ok(a.variety.playerMaxRepeat<=Math.ceil(a.variety.playerMatches/3),'no team takes more than a third of your matches ('+a.variety.playerMaxRepeat+' of '+a.variety.playerMatches+')');
 assert.ok(a.earnings.singlesMatches>0&&a.earnings.singlesPerSlotWeek>0,'singles work continues beside the tag team');
 console.log('PASS two seasons: '+a.variety.playerMatches+' tag matches against '+a.variety.playerOpponents+' teams (most '+a.variety.playerMaxRepeat+'), '+
  a.survival.activeBySeason.join('/')+' active teams, belts vacant '+JSON.stringify(a.titles.vacantWeeks)+' weeks');
}


// TP9: compare the same fixtures with and without objective-driven advice.
// Keep the audit within the existing tag balance suite, rather than adding
// another workflow. Distribution measures are diagnostic, not cherry-picked
// release gates. Every completed bout must satisfy the real outcome contract.
{
 const a=require('../tools/tag-layout-audit.cjs').run();
 assert.equal(a.matches,216);
 console.log('TP9 PAIRED LAYOUT AUDIT '+JSON.stringify({matches:a.matches,baseline:a.baseline,tp10:a.tp10,adaptive:a.adaptive,comparison:a.comparison,tuning:a.tuning}));
}

// TP13A: paired named-spot matches, using the real engine and identical calls.
{
 const a=require('../tools/tag-layout-audit.cjs').runNamed();
 assert.equal(a.matches,72);
 console.log('TP13A NAMED SPOT AUDIT '+JSON.stringify(a));
}

// TP13B: compare quick-fire pace and actual objective delivery, with and without calls.
{
 const a=require('../tools/tag-layout-audit.cjs').runSprint();
 assert.equal(a.matches,60);
 console.log('TP13B QUICK FIRE AUDIT '+JSON.stringify(a));
}

// TP13C: shared experience and chemistry factorial comparison.
{
 const a=require('../tools/tag-layout-audit.cjs').runTeamwork();
 assert.equal(a.matches,96);
 console.log('TP13C TEAMWORK AUDIT '+JSON.stringify(a));
}

// TP13D: whole-bout offensive variety, with identical seeds and named plans.
{
 const a=require('../tools/tag-layout-audit.cjs').runVariety();
 assert.equal(a.matches,72);
 console.log('TP13D VARIETY AUDIT '+JSON.stringify(a));
}
