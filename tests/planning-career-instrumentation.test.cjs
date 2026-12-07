'use strict';
// Fast PR gate for the actual source-instrumentation repair. Long career
// comparisons remain separate scheduled/manual/release checks.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const {routineSource}=require('./planning-career-audit.cjs');
const plain=x=>JSON.parse(JSON.stringify(x));
function fixture(transform,alreadyHurt=false,existingPart=null,alreadyOpponentHurt=false){
 const {root}=engine(27,transform);
 const D=root.OfficeData,E=root.OfficeMatch,events=[];
 const ratings={safe:50,ring:50,pro:50,fatigue:50};
 const m=E.create({w:{...D.TALENT[12],...ratings,flags:{}},f:{...D.FOES[12],...ratings},p:D.PROMOS[12%D.PROMOS.length],
  slot:'mid',minutes:D.SLOTS.mid.mins,finish:'win_clean',plan:{game:'story',leash:'script',talk:'calm'},preparation:{},flags:{},seed:470588379});
 m.stage='live';m.t=120;m.wSt=50;m.fSt=50;
 m.injury=alreadyHurt?1:0;m.foeHurt=alreadyOpponentHurt;
 m.foeInjuryPart=existingPart;
 m.decision={id:'stiff',options:['protect','fire','ref'].map(id=>({id,label:id}))};
 // .1 is below both the original historical and current moderate-risk
 // thresholds. With a pre-existing player injury the opponent is hit.
 let rolls=0;m.r=()=>{rolls++;return .1;};
 if(transform)root.__mp13Risk=(match,event)=>{assert.equal(match,m);events.push(plain(event));};
 E.resolve(m,'fire');
 return {state:plain(m),events,rolls};
}
for(const [playerHurt,part,opponentHurt,side] of [
 [false,null,false,'w'],[true,null,false,'f'],[true,'knee',false,'f'],[true,'knee',true,null]
]){
 const live=fixture(null,playerHurt,part,opponentHurt);
 const traced=fixture(routineSource,playerHurt,part,opponentHurt);
 assert.deepEqual(traced.state,live.state,'instrumentation must not change actual match state');
 assert.equal(traced.rolls,live.rolls,'instrumentation must not consume RNG');
 assert.equal(traced.events.length,side===null?0:1,'only newly incurred injuries are recorded');
 if(side!==null){
  assert.equal(traced.events[0].kind,'injury');
  assert.equal(traced.events[0].source,'stiff_fire');
  assert.equal(traced.events[0].side,side);
  assert.equal(traced.events[0].at,120);
 }
 if(playerHurt){
  assert.equal(traced.state.foeHurt,true);
  assert.equal(traced.state.foeInjuryPart,part??'nose','preserve real injury body-part assignment');
 }else assert.equal(traced.state.injuryPart,'jaw');
}
console.log('PASS planning career audit instrumentation: current anchors compile, both injury paths traced, existing injury preserved, no extra RNG or state changes.');
