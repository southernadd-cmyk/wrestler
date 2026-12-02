'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics;
const copy=x=>JSON.parse(JSON.stringify(x));
const a='rex',b='silas',c='lyra',d='malik';
const fixture={roster:[{id:a,short:'Titan'},{id:b,short:'Rush'},{id:c,short:'Knox'},{id:d,short:'Malik'}]};
P.migrate(fixture);
function directed(from,to,overrides={}){
 fixture.backstagePolitics.relations[P.key(from,to)]={affinity:28,trust:65,resentment:0,jealousy:0,evidence:['first','second'],...overrides};
}
function connect(x,y){directed(x,y);directed(y,x);}
const groups=()=>copy(P.circles(fixture)).map(g=>g.members.join('|')).sort();
const pair=(...ids)=>ids.sort().join('|');
assert.deepEqual(groups(),[]);
directed(a,b);assert.deepEqual(groups(),[],'one-sided affection is not a circle');
directed(b,a,{affinity:0,respect:100,trust:95});assert.deepEqual(groups(),[],'professional respect alone is not friendship');
directed(b,a,{evidence:['only']});assert.deepEqual(groups(),[],'one observation does not create a circle');
connect(a,b);connect(b,c);
assert.deepEqual(groups(),[pair(a,b),pair(b,c)].sort(),'overlapping pairs rather than a fabricated triangle');
assert.match(P.circleAdvice(fixture,a,c),/both get on with Rush/);
connect(a,c);assert.deepEqual(groups(),[pair(a,b,c)]);
connect(c,d);assert.deepEqual(groups(),[pair(a,b,c),pair(c,d)].sort());
assert.match(P.circleAdvice(fixture,a,d),/both get on with Knox/);
const before=JSON.stringify(fixture);
fixture.roster.reverse();assert.deepEqual(groups(),[pair(a,b,c),pair(c,d)].sort());
fixture.roster.reverse();assert.equal(JSON.stringify(fixture),before,'queries are pure');
directed(a,c,{resentment:30});assert.deepEqual(groups(),[pair(a,b),pair(b,c),pair(c,d)].sort());
directed(c,d,{jealousy:40});assert.deepEqual(groups(),[pair(a,b),pair(b,c)].sort());
fixture.roster=fixture.roster.filter(w=>w.id!==b);
assert.deepEqual(groups(),[],'departed wrestlers disappear from active circles');
assert.ok(P.read(fixture,a,b).evidence.length,'old relationship history survives departure');
fixture.roster.push({id:b,short:'Rush'});assert.deepEqual(groups(),[pair(a,b),pair(b,c)].sort());
const imported=copy(fixture);assert.deepEqual(copy(P.circles(imported)),copy(P.circles(fixture)));
assert.deepEqual(copy(P.circles({roster:fixture.roster,backstagePolitics:{version:99}})),[]);
assert.deepEqual(copy(P.circles({roster:Array.from({length:13},(_,i)=>({id:'w'+i})),backstagePolitics:{version:1,relations:{}}})),[]);
// Real legacy settlement builds mutual friendship over time, without a
// new random roll, saved membership or separate relationship ledger.
G.fresh();G.S.cash=99999;
assert.equal(G.sign('lyra')??null,null);
const peer=G.S.free.find(w=>w.id!=='lyra'&&(w.ego||0)<65);assert.ok(peer);
assert.equal(G.sign(peer.id)??null,null);
const third=G.S.free.find(w=>w.id!==peer.id&&w.id!=='lyra');assert.ok(third);
assert.equal(G.sign(third.id)??null,null);
G.S.inbox=[];const s=G.S;
for(let i=0;i<10;i++){
 B.shift('lyra',third.id,3,'travel','Shared journey','bp3:a'+i);
 B.shift(peer.id,third.id,3,'travel','Shared journey','bp3:b'+i);
}
assert.equal(P.circles(s).length,2);
B.shift('lyra',peer.id,-60,'test','A real disagreement','bp3:grudge');s.bonds.lastScene=-99;
G.endWeek();const msg=G.S.inbox.find(m=>m.dtype==='bond_grudge');assert.ok(msg);
assert.ok(msg.body.some(line=>line.includes('both get on with '+third.short)),'existing grievance reports evidenced mutual friends');
assert.equal(msg.options.map(o=>o.id).join(','),'sit,bonus,leave');
console.log('PASS BP3: evidenced mutual circles, overlap, formation/split, roster lifecycle, pure reads, grievance context');
