'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics;
function setup(){
 G.fresh();G.S.cash=99999;assert.equal(G.sign('rex')??null,null);assert.equal(G.sign('lyra')??null,null);
 const s=G.S,a=G.W('rex'),b=G.W('lyra');
 Object.assign(a,{age:38,psych:85,pro:90,ego:25,loyal:90,fatigue:0,training:'rest'});
 Object.assign(b,{age:23,psych:45,ceiling:85,fatigue:0,training:'psych',intensity:'light'});
 s.inbox=[];P.migrate(s);
 for(let i=0;i<4;i++)B.shift(a.id,b.id,3,'travel','Shared journey','bp5:'+i);
 s.bonds.lastScene=-99;G.endWeek();
 const m=s.inbox.find(x=>x.dtype==='bond_mentor');assert.ok(m,'joint mentoring proposal from established ties');
 return {s,a,b,m};
}
{
 const {s,a,b,m}=setup(),cash=s.cash;assert.match(G.answer(m.id,'accept'),/Both have agreed/);assert.equal(s.cash,cash);
 assert.equal(P.mentors(s).length,1);
 const saved=JSON.stringify(s.backstagePolitics),forecast=G.trainingWeekPlan(b);
 assert.equal(forecast.mentor,a.short);
 assert.ok(forecast.growth>G.trainingWeekPlan(b,{independent:true}).growth);
 assert.equal(JSON.stringify(s.backstagePolitics),saved,'training forecasts do not mutate mentoring');
 const at=G.abs();assert.equal(P.mentors(s,at+4).length,0);
 b.injury=1;assert.equal(P.mentorTraining(s,b,'psych'),null);b.injury=0;
 b.training='rest';assert.equal(P.mentorTraining(s,b,'psych'),null);b.training='psych';
 a.fatigue=80;assert.equal(P.mentorTraining(s,b,'psych'),null);a.fatigue=0;
 G.save();assert.ok(G.load());assert.equal(P.mentors(G.S).length,1);
 G.answer(m.id,'accept');assert.equal(P.mentors(G.S).length,1);
 G.release(a.id);assert.equal(P.mentors(G.S).length,0);assert.equal(Object.keys(G.S.backstagePolitics.mentors).length,0);
}
{
 const {s,a,m}=setup();G.release(a.id);assert.match(G.answer(m.id,'accept'),/no longer suitable/);assert.equal(P.mentors(s).length,0);
}
{
 const {s,m}=setup();assert.match(G.answer(m.id,'decline'),/No arrangement/);assert.equal(P.mentors(s).length,0);
}
{
 const {s,b,m}=setup();G.answer(m.id,'accept');const start=G.abs();
 for(let i=0;i<4;i++)G.endWeek();
 assert.equal(G.abs(),start+4);assert.equal(P.mentors(s).length,0);assert.equal(Object.keys(s.backstagePolitics.mentors).length,0);
 assert.ok(s.trainingReviews.some(r=>r.entries.some(e=>e.id===b.id&&e.notes.some(t=>t.includes('psychology drills with')))));
}
console.log('PASS BP5: consent, training projection, bounded duration, recovery priority, release, stale offer and save/load');
