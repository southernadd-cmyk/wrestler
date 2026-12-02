'use strict';
// Phase 3: test actual week-by-week business accounting, not arbitrary negative
// buzz drift; repeatable but distinct autonomous careers; playable rookie growth.
const assert=require('node:assert/strict');
const {engine,play}=require('./_world.cjs');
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

// Two multi-season full-system careers, with identical seed replay invariants;
// supplement the dedicated world-soak suite rather than duplicating its 4 careers.
{
 const results=[play(13,48),play(27,48)];
 for(const [i,r] of results.entries()){
  assert.deepEqual(r.problems,[],'world seed '+[13,27][i]+': '+r.problems.join('\n'));
  assert.ok(r.stats.weeks>=40,'multiple seasons completed');
  assert.ok(r.stats.programmes>0&&r.stats.matches>0&&r.stats.predicted>=(r.stats.weeks-r.stats.breaks)*.75,'circuit prediction checked on most non-break weeks: '+r.stats.predicted+' of '+(r.stats.weeks-r.stats.breaks));
 }
}
console.log('PASS two additional 48-week complete-world careers with consistent finances and bookings');
