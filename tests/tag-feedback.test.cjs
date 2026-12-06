'use strict';
// Phase F2: a member's singles life feeds back into the partnership. A title shot or main
// event on their own, an injury in a singles match, a broken promise, an unmet ambition for
// singles success, a feud between the partners, and their relationship changing off camera
// all move trust and commitment, each read once, with the reason kept.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const fin=(o={})=>({stars:2.75,crowd:61,crowdPeak:68,outcome:'booked',botches:0,script:.9,adj:{purseMul:1,rep:0,trust:0,heat:0,morale:0},minutes:12,plan:'brawl',stamina:45,injury:0,ignored:0,callsUsed:[],log:[],...o});
let n=0;
function setup(seed=43,{ego=40}={}){
 const {root:r}=engine(seed,null,{features:{tagTeams:true}});const G=r.OfficeGame,TT=r.OfficeTagTeams;G.fresh();G.S.cash=100000;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);G.W('sol').ego=ego;
 const t=TT.create(G.S,'kit','sol','Our Pair').team;TT.rel(t);
 const match=(o={})=>({id:'fb-'+(n++),wid:'kit',rid:G.S.free[0]?.id||r.OfficeData.FOES[0].id,pid:'dock',slot:'mid',minutes:15,finish:'win_clean',purse:300,feudHeat:0,blowoff:false,eventAbs:G.abs(),...o});
 return {r,G,TT,t,match,snap:()=>json({trust:TT.get(G.S,t.id).trust,commitment:TT.get(G.S,t.id).commitment})};
}
const reasons=(TT,G,t)=>TT.get(G.S,t.id).reasons.map(x=>x.text);

// A singles spotlight: a title shot or a main event on their own.
{
 const {G,TT,t,match,snap}=setup(43,{ego:72});
 let before=snap();G.applyResult(match({slot:'main'}),fin());
 let after=snap();assert.equal(after.commitment.kit,before.commitment.kit-1,'a main event alone: eyes on singles');
 assert.equal(after.trust.sol,before.trust.sol-2,'a partner with a big ego notices');
 before=snap();const c=match({slot:'main',title:{pid:'dock',div:'men'}});G.applyResult(c,fin());G.applyResult(c,fin());
 after=snap();assert.ok(after.commitment.kit<=before.commitment.kit-3,'a singles title shot pulls harder');
 assert.ok(after.trust.sol<=before.trust.sol-3,'and the partner notices more');
 assert.equal(TT.get(G.S,t.id).reasons.filter(x=>x.text.includes('title')).length,1,'the same match counts once');
 const calm=setup(44,{ego:30});const b2=calm.snap();calm.G.applyResult(calm.match({slot:'main'}),fin());
 assert.equal(calm.snap().trust.sol,b2.trust.sol,'a partner without the ego does not resent it');
 console.log('PASS singles spotlight: commitment drifts towards singles; a big-ego partner resents it, once per match');
}

// An injury in a singles match.
{
 const {G,TT,t,match,snap}=setup(45,{ego:70});
 const before=snap();G.applyResult(match(),fin({injury:12}));
 assert.ok(G.W('kit').injury>0,'the singles match caused an injury');
 assert.equal(snap().trust.sol,before.trust.sol-2,'the partner is left waiting');
 assert.ok(reasons(TT,G,t).some(x=>/got hurt in a singles match/.test(x)));
 console.log('PASS singles injury: the partner is left waiting');
}

// Every week: a broken promise, an unmet championship ambition, a feud between them, and their
// relationship changing off camera. Tag-match and after-bell bond changes are not counted twice.
{
 const {r,G,TT,t,snap}=setup(46);
 G.endWeek(); // the first look marks what was already there
 let before=snap();
 r.OfficeMemory.remember('kit','promise_broken','Kit remembers the featured opportunity you promised but did not deliver.',null,-9,0,'test-broken');
 r.OfficeBonds.shift('kit','sol',-12,'leak','Sol said something about Kit in an interview.','test-leak');
 r.OfficeBonds.shift('kit','sol',-10,'blame','A team scene the partnership already counted.','test-team');
 G.endWeek();let after=snap();
 assert.ok(after.commitment.kit<=before.commitment.kit-6,'a broken promise costs that member commitment');
 assert.ok(reasons(TT,G,t).some(x=>/You broke a promise to/.test(x)),'a broken promise is remembered');
 assert.ok(reasons(TT,G,t).some(x=>/Off camera: Sol said something/.test(x)),'an off-camera falling out moves trust');
 assert.ok(!reasons(TT,G,t).some(x=>/already counted/.test(x)),'team bond changes are not counted twice');
 const leak=TT.get(G.S,t.id).reasons.find(x=>/Off camera: Sol said/.test(x.text));
 assert.deepEqual(json(leak.moved.trust),{kit:-4,sol:-4},'a third of the drop, both ways');
 // An unmet championship ambition.
 const A=r.OfficeAmbitions.state(G.S);A.w.kit={...A.w.kit,kind:'title',sat:20};
 before=snap();G.endWeek();after=snap();
 assert.ok(after.commitment.kit<=before.commitment.kit-1,'an unmet title ambition wears commitment down');
 assert.ok(reasons(TT,G,t).some(x=>/wants a championship opportunity/.test(x)));
 // A feud between the partners.
 G.S.feuds['kit:sol']={wid:'kit',rid:'sol',heat:40,matches:1,closed:false,since:G.abs()};
 before=snap();G.endWeek();after=snap();
 assert.ok(after.trust.kit<=before.trust.kit-2&&after.trust.sol<=before.trust.sol-2,'a feud between them wears both ways');
 // Reload: nothing is counted again.
 const keep=snap();G.save();G.load();r.OfficeTagFeedback.weekly(G.S);
 assert.equal(TT.get(G.S,t.id).reasons.filter(x=>/You broke a promise/.test(x.text)).length,1,'a reload counts nothing twice');
 assert.deepEqual(check(r,G.S,'tag feedback'),[]);
 console.log('PASS weekly: broken promise, off-camera falling out (a third, both ways), unmet championship ambition and a feud between partners; team scenes not counted twice; reload-safe');
}

// A whole career: singles life keeps feeding the partnership without breaking anything.
{
 const {r,G,TT,t}=setup(47);
 for(let w=0;w<10;w++){G.endWeek();for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);}
 const team=TT.get(G.S,t.id);
 for(const k of ['trust','commitment'])for(const id of team.members)assert.ok(team[k][id]>=0&&team[k][id]<=100);
 assert.deepEqual(check(r,G.S,'ten weeks'),[]);
 console.log('PASS ten weeks of career: the partnership stays in bounds ('+team.reasons.length+' reasons recorded)');
}
