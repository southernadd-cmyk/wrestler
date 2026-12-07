'use strict';
// Phase 3: test actual week-by-week business accounting, not arbitrary negative
// buzz drift; repeatable but distinct autonomous careers; playable rookie growth.
const assert=require('node:assert/strict');
const {engine,play}=require('./_world.cjs');
const {standingSelectivity}=require('./_standing-selectivity.cjs');
const {root}=engine(3261);
const {OfficeGame:G,OfficeBusiness:Biz,OfficeBooking:Book,OfficeData:D,OfficeTerritory:T}=root;
const copy=x=>JSON.parse(JSON.stringify(x));

// Financial relationships, independent of the promoter's existing cash reserve.
{
 const small=D.PROMOS.find(p=>p.id==='dock'),big=D.PROMOS.find(p=>p.id==='union');
 for(const p of [small,big]){
  const baseline={crowd:Math.round(Biz.base(p)),buzz:34,desperate:false};
  const standard=Biz.finance(p,baseline,3,0,0);
  const cold=Biz.finance(p,{...baseline,crowd:baseline.crowd-12,buzz:10},4,0,0);
  const hot=Biz.finance(p,{...baseline,crowd:baseline.crowd+10,buzz:70},2,1,0);
  assert.ok(standard.gate>0&&standard.sponsors>0&&standard.production>0&&standard.talent>0);
  assert.ok(hot.net>standard.net&&standard.net>cold.net,'better business earns more at '+p.id);
  assert.ok(cold.net<0,'bad shows can still lose real money at '+p.id);
  assert.ok(hot.net>0,'a genuinely hot show can be profitable at '+p.id);
  const bailed=Biz.finance(p,{...baseline,desperate:true},3,0,0);
  assert.ok(bailed.savings>0&&bailed.net>standard.net,'a troubled promoter cuts operating costs');
 }
 assert.ok(Biz.finance(big,{crowd:68,buzz:34,desperate:false},3).production>
    Biz.finance(small,{crowd:41,buzz:34,desperate:false},3).production,
    'national television must cost more to produce than a warehouse event');
}
console.log('PASS ticket and sponsorship income, production and talent costs are causal');

// 48 neutral weeks in the shared circuit. Every promotion produces its own
// shows; no artificial title payoffs are injected to keep the finances afloat.
{
 G.fresh();const s=G.S,t=s.territory,b=Biz.state(t);
 const initial=Object.fromEntries(D.PROMOS.map(p=>[p.id,b[p.id].money]));
 const reports=[];
 for(let wk=1;wk<=48;wk++){
  t.lastResults={week:wk,matches:D.PROMOS.flatMap(p=>Array.from({length:3},()=>({pid:p.id,stars:2.75})))};
  b.lastRaid=wk; // Finance isolation: no raids/migration in this controlled experiment.
  Biz.week(s,t,wk,reports);
  for(const p of D.PROMOS){
   const f=b[p.id],fin=f.lastFinance;
   assert.equal(fin.week,wk);
   assert.equal(fin.net,fin.gate+fin.sponsors-fin.production-fin.talent-fin.marquee+fin.savings);
   assert.equal(f.history.at(-1).m,f.money,'the reported end balance is authoritative');
   assert.ok(Number.isFinite(f.money)&&Number.isFinite(fin.net));
  }
 }
 for(const p of D.PROMOS){
  const f=b[p.id];
  assert.ok(f.money>=initial[p.id]-2000,'a typical promotion is not structurally bankrupt: '+p.id+' '+f.money);
  assert.equal(f.history.length,16,'small rolling record');
  assert.equal(Biz.view(p.id).finance.week,48,'the last show accounts are inspectable');
 }
 assert.ok(b.union.money>b.dock.money+10000,'national broadcasting retains a materially larger operation');
 assert.ok(!b.union.desperate,'Grand Union must not inevitably collapse under neutral conditions');
 assert.ok(!b.pulse.desperate,'Pulse must not inevitably collapse under neutral conditions');
 assert.ok(JSON.stringify(b).length<6500,'even with last-show accounts the save stays bounded');
 const before=JSON.stringify(b);Biz.week(s,t,48,reports);assert.equal(JSON.stringify(b),before,'a show is never settled twice');
 console.log('PASS 48 neutral weeks, real profit/loss: '+D.PROMOS.map(p=>p.id+' £'+b[p.id].money).join('; '));
}

// A secondary low-tier listing never makes a nationally established worker
// available to a smaller promoter's exclusive-buyout raid.
{
 G.fresh();const t=G.S.territory,id='silas';
 const dock=D.PROMOS.find(p=>p.id==='dock'),pulse=D.PROMOS.find(p=>p.id==='pulse'),union=D.PROMOS.find(p=>p.id==='union');
 for(const p of D.PROMOS)if(!['dock','union'].includes(p.id))delete t.cards[p.id]?.[id];
 t.cards.dock[id]??={score:45,matches:0,wins:0};
 t.cards.union[id]??={score:60,matches:0,wins:0};
 assert.equal(Biz.topPromotion(t,id).id,union.id,'highest-prestige association is authoritative');
 assert.equal(Biz.mayRaid(t,pulse,id),false,'secondary indie card cannot bypass national association');
 delete t.cards.union[id];
 assert.equal(Biz.mayRaid(t,pulse,id),true,'an indie-to-indie step up remains possible');
 assert.equal(Biz.mayRaid(t,dock,id),false,'same-tier transfers are not exclusivity buyouts');
}
console.log('PASS rival promotions respect highest-prestige booking when raiding talent');

// New careers keep their own world seed across saves; different seeds actually
// lead to different title chases, match results and opportunities.
{
 G.fresh();const s=G.S,t=s.territory;
 assert.ok(Number.isFinite(s.careerSeed));
 const locked=s.careerSeed;G.save();G.load();assert.equal(G.S.careerSeed,locked);
 const before=JSON.stringify(t);
 const one=()=>{
  const r=Book.decide(s,t,7);
  return JSON.stringify({story:r.state.promos,bill:r.bill.map(m=>[m.pid,m.a.id,m.b.id,m.winner])});
 };
 const versions=new Set();
 for(const key of [1,23,51,97,131,196]){
  s.careerSeed=key;
  const a=one(),b=one();assert.equal(a,b,'same career seed gives the same circuit');
  versions.add(a);
 }
 assert.ok(versions.size>=2,'autonomous bookers must not play identically in every new career');
 assert.equal(JSON.stringify(t),before,'predictions do not mutate the world');
 s.careerSeed=locked;
}
console.log('PASS different careers play different seeded worlds, and a save keeps its seed');

// A low-ring rookie develops meaningfully in a season without buying intensive
// training; a developed star does not get the same catch-up multiplier.
{
 G.fresh();const s=G.S;s.cash=100000;
 assert.equal(G.sign('dee'),null);
 assert.equal(G.sign('mara'),null);
 const young=G.W('dee'),senior=G.W('mara');
 assert.ok(young.tier==='Rookie'&&young.ring<68,'rookie test setup');
 for(const w of [young,senior]){w.training='ring';w.intensity='light';w.fatigue=0;}
 const y0=young.ring,v0=senior.ring;
 for(let i=0;i<16;i++){s.card=[];G.endWeek();}
 const growYoung=young.ring-y0,growSenior=senior.ring-v0;
 assert.ok(growYoung>=5,'steady novice work improves over one season: '+growYoung);
 assert.ok(growYoung>growSenior,'rookie catch-up does not inflate veteran training: '+growYoung+' vs '+growSenior);
 assert.ok(young.ring<=99&&senior.ring<=99);
 console.log('PASS rookie season: ring '+y0+' → '+young.ring+' (veteran +'+growSenior+')');
}

// Career experience and standing remain separate, across ownership and saves.
{
 G.fresh();const s=G.S;s.cash=100000;
 assert.equal(G.sign('dee'),null);assert.equal(G.sign('mara'),null);
 const rookie=G.W('dee'),star=G.W('mara');
 assert.equal(rookie.careerStage,'Rookie');assert.equal(star.standing,'Star');
 const start=JSON.stringify(rookie.careerStatus),seed=s.seed;
 G.prepareCareerStatuses(s);assert.equal(JSON.stringify(rookie.careerStatus),start);
 // Four-week reviews require repeated evidence; one bad month is not enough.
 G.reviewCareerStatuses(s,4);assert.equal(star.standing,'Star');
 G.reviewCareerStatuses(s,8);assert.notEqual(star.standing,'Star');
 assert.equal(s.seed,seed,'career reviews consume no career RNG');
 // An experienced performer can climb back to star standing without being a prospect.
 star.age=42;star.heat=90;
 const card=s.territory.cards.dock;
 card[star.id]={score:100,matches:10,wins:10};
 for(const week of [12,16,20,24,28,32]){
  star.matches+=4;star.starSum+=16;
  G.reviewCareerStatuses(s,week);
 }
 assert.ok(['Veteran','Legend'].includes(star.careerStage));assert.equal(star.standing,'Star');
 // A rookie must graduate; a bad or inactive performer does not need to become a star.
 rookie.age+=2;G.prepareCareerStatuses(s);assert.equal(rookie.careerStage,'Prospect');
 rookie.age+=3;G.prepareCareerStatuses(s);assert.equal(rookie.careerStage,'Established');
 rookie.age+=15;G.prepareCareerStatuses(s);assert.equal(rookie.careerStage,'Veteran');
 assert.notEqual(rookie.tier,'Rookie');assert.notEqual(rookie.tier,'Prospect');
 const before=JSON.stringify(rookie.careerStatus);G.save();G.load();
 assert.equal(JSON.stringify(G.W('dee').careerStatus),before);
 const old=copy(G.S);for(const w of [...old.roster,...old.free,...Object.values(old.worldV4.personnel||{})]){
  delete w.careerStatus;delete w.careerStage;delete w.standing;
 }
 G.S=old;assert.equal(G.W('dee').careerStage,'Veteran','legacy older rookies migrate from their actual age');
 // Off-roster personnel have the same graduation rules.
 const outsider=D.ALL.find(w=>w.tier==='Prospect'&&['ai','independent'].includes(G.S.worldV4.contracts[w.id]?.owner));
 assert.ok(outsider);
 G.updatePersonnel(G.S,outsider.id,{age:outsider.age+15});G.prepareCareerStatuses(G.S);
 assert.equal(G.personnel(G.S,outsider.id).careerStage,'Veteran');
 console.log('PASS career statuses: graduation, demotion, resurgence, save migration and AI progression');
}

// Extend one existing integration seed, rather than adding another full
// regression suite. Observe the real weekly settlement and annual intake.
// Targeted CI runs the preceding business/status checks and the separate
// 116-week standing replay; scheduled/manual/release runs keep all 320 weeks.
if(process.env.OFFICE_ECONOMY_FAST!=='1'){
 const standing=['Lower card','Mid-card','Rising star','Star'];
 const stages=['Rookie','Prospect','Established','Veteran','Legend'];
 const seen=new Map(),everStar=new Set(),initialStars=new Set(),newStars=new Set(),academyStars=new Set(),academyGraduates=new Set();
 const annual=[],counts={up:0,down:0,starEntries:0,starExits:0,retiredStars:0,recoveries:0,graduates:0,legends:0,transfers:0};
 const failures=[];
 const selectivity=standingSelectivity();
 let observations=0;
 const hook=root=>{
  const g=root.OfficeGame,original=g.endWeek;
  function inspect(s,now,initial=false){
   const active=Object.entries(s.worldV4.contracts).filter(([,c])=>c.owner!=='retired');
   const tally={season:Math.floor(now/16),active:active.length,academy:s.academy?.arrived.length||0,
    stages:Object.fromEntries(stages.map(x=>[x,0])),standing:Object.fromEntries(standing.map(x=>[x,0]))};
   const ids=new Set(active.map(([id])=>id));
   for(const [id,prev] of seen)if(!ids.has(id)&&prev.active){
    prev.active=false;
    if(prev.standing==='Star')counts.retiredStars++;
   }
   for(const [id,contract] of active){
    const w=s.roster.find(x=>x.id===id)||g.personnel(s,id),record=w?.careerStatus;
    if(!record||!stages.includes(w.careerStage)||!standing.includes(w.standing)){
     failures.push('week '+now+': missing classification '+id);continue;
    }
    const years=w.age-record.debutAge;
    if((w.careerStage==='Rookie'&&years>=2)||(w.careerStage==='Prospect'&&years>=5))
     failures.push('week '+now+': overdue graduation '+id);
    if(w.standing==='Star'&&record.idleWeeks>=12)
     failures.push('week '+now+': inactive star '+id);
    if(record.history.length>12||!Number.isFinite(record.starWeeks)||record.starWeeks<0||!Number.isFinite(record.titleWins))
     failures.push('week '+now+': invalid status record '+id);
    const prev=seen.get(id);
    if(prev){
     if(prev.owner!==contract.owner||prev.agencyId!==contract.agencyId)counts.transfers++;
     if(prev.debutAge!==record.debutAge||w.age<prev.age||record.starWeeks<prev.starWeeks||record.titleWins<prev.titleWins)
      failures.push('week '+now+': career history reset '+id);
     const delta=standing.indexOf(w.standing)-standing.indexOf(prev.standing);
     if(delta>0)counts.up++;
     if(delta<0)counts.down++;
     if(w.standing==='Star'&&prev.standing!=='Star'){
      counts.starEntries++;
      if(everStar.has(id))counts.recoveries++;
     }
     if(prev.standing==='Star'&&w.standing!=='Star')counts.starExits++;
     if(['Rookie','Prospect'].includes(prev.stage)&&!['Rookie','Prospect'].includes(w.careerStage))counts.graduates++;
     if(w.careerStage==='Legend'&&prev.stage!=='Legend')counts.legends++;
    }
    if(w.standing==='Star'){
     everStar.add(id);
     if(initial)initialStars.add(id);
     else if(!initialStars.has(id))newStars.add(id);
     if(id.startsWith('academy-'))academyStars.add(id);
    }
    if(id.startsWith('academy-')&&!['Rookie','Prospect'].includes(w.careerStage))academyGraduates.add(id);
    tally.stages[w.careerStage]++;tally.standing[w.standing]++;
    seen.set(id,{active:true,owner:contract.owner,agencyId:contract.agencyId,age:w.age,debutAge:record.debutAge,
     stage:w.careerStage,standing:w.standing,starWeeks:record.starWeeks,titleWins:record.titleWins});
   }
   selectivity.observe(tally.standing.Star,tally.active);
   observations++;
   if(initial||now%16===0)annual.push(tally);
  }
  g.endWeek=function(...args){
   const now=g.abs();
   if(now===1&&!observations)inspect(g.S,0,true);
   const result=original.apply(this,args);
   inspect(g.S,now);
   return result;
  };
 };
 const long=play(13,320,hook);
 for(const row of annual)console.log('CS2 YEAR '+JSON.stringify(row));
 const final=annual.at(-1);
 const summary={weeks:long.stats.weeks,matches:long.stats.matches,observations,uniqueWorkers:seen.size,initialStars:initialStars.size,
  newStars:newStars.size,academyStars:academyStars.size,academyGraduates:academyGraduates.size,
  maxStarShare:Math.round(selectivity.summary().peak*100),selectivity:selectivity.summary(),...counts,final};
 console.log('CS2 SUMMARY '+JSON.stringify(summary));
 assert.deepEqual(failures.slice(0,20),[],'career progression integrity');
 assert.deepEqual(long.problems,[],'20-season world seed 13: '+long.problems.join('\\n'));
 assert.equal(long.stats.weeks,320,'complete twenty seasons');
 assert.ok(counts.graduates>0&&academyGraduates.size>0,'new generations graduate');
 assert.ok(counts.up>0&&counts.down>0&&counts.starEntries>0&&counts.starExits>0,'standing moves both ways');
 assert.ok(newStars.size>0,'new stars replace the initial main-event generation');
 selectivity.assertSelective();
 const short=play(27,48);
 assert.deepEqual(short.problems,[],'world seed 27: '+short.problems.join('\\n'));
 for(const r of [long,short]){
  assert.ok(r.stats.weeks>=40,'multiple seasons completed');
  assert.ok(r.stats.programmes>0&&r.stats.matches>0&&r.stats.predicted>=(r.stats.weeks-r.stats.breaks)*.75,'circuit prediction checked on most non-break weeks');
 }
}
console.log(process.env.OFFICE_ECONOMY_FAST==='1'?'PASS economy and status fixtures (full career audit reserved for full CI)':'PASS CS2: twenty-season career status audit and second three-season career');
