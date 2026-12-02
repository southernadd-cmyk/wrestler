'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,D=root.OfficeData,P=root.OfficeBackstagePolitics;
G.fresh();const s=G.S,t=s.territory,world=s.worldV4;
const team=t.teams.find(t=>t.roster.filter(id=>D.divisionOf(id)==='men').length>=2)||t.teams.find(t=>t.roster.length>=2);
assert.ok(team);
const a=team.roster[0],b=team.roster.find(id=>id!==a&&D.divisionOf(id)===D.divisionOf(a));
assert.ok(b);
const foreign=t.teams.find(x=>x.id!==team.id),c=foreign.roster[0],d=foreign.roster[1];assert.ok(c&&d);
for(const id of [a,b])G.updatePersonnel(s,id,{ring:70,psych:70,heat:70,ego:80});
const receipts=(week,feature=false)=>({week,matches:[{a,b:c,pid:'dock',slotA:feature?'feature':'opener',slotB:'mid',stars:4},{a:b,b:d,pid:'dock',slotA:'main',slotB:'mid',stars:3}]});
const inbox=s.inbox.length,seed=s.seed;
for(let wk=2;wk<=6;wk++){
 t.lastResults=receipts(wk);P.circuitPolitics(s,t,wk);
 const snap=JSON.stringify(s.backstagePolitics);P.circuitPolitics(s,t,wk);assert.equal(JSON.stringify(s.backstagePolitics),snap);
}
assert.equal(P.aiPressure(s,team.id,a,6),3);
assert.ok(P.read(s,a,b).jealousy>0);
assert.ok(P.read(s,a,c).respect>0,'cross-stable professional evidence');
assert.equal(s.inbox.length,inbox,'AI private grievance is not player mail');assert.equal(s.seed,seed);
const clone=JSON.parse(JSON.stringify(s));clone.territory.lastResults=receipts(7,true);P.circuitPolitics(clone,clone.territory,7);
assert.equal(P.aiPressure(clone,team.id,a,7),0);assert.equal(P.aiPressure(s,team.id,a,6),3,'explicit save isolation');
t.lastResults=receipts(7,true);P.circuitPolitics(s,t,7);assert.equal(P.aiPressure(s,team.id,a,7),0);
assert.equal(JSON.stringify(clone.backstagePolitics),JSON.stringify(s.backstagePolitics));
assert.equal(world.agencies[team.id].politics.weeks.length,4);
console.log('PASS BP12: real circuit billing, private grievances, cross-stable work, bounded history, idempotency and save isolation');
