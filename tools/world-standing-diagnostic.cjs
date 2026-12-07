'use strict';
// One-off H1D-1 diagnostic. Reuse the real world simulation and observe
// weekly standing without changing gameplay, RNG or any acceptance limit.
const assert=require('node:assert/strict'),path=require('node:path');
const seed=Number(process.argv[2]||13),weeks=Number(process.argv[3]||320);
const dir=path.resolve(process.argv[4]||path.join(__dirname,'..'));
const {play}=require(path.join(dir,'tests/_world.cjs'));
let peak=null,firstCrossing=null,overLimit=0,longest=0,streak=0,observations=0;
const annual=[];
const hook=root=>{
 const G=root.OfficeGame,original=G.endWeek;
 function inspect(s,week){
  const active=Object.entries(s.worldV4.contracts).filter(([,c])=>c.owner!=='retired');
  const stars=[],owners={},missing=[];
  for(const [id,c] of active){
   const w=s.roster.find(x=>x.id===id)||G.personnel(s,id);
   const owner=owners[c.owner]??={active:0,stars:0};
   owner.active++;
   if(!w?.careerStatus||!w.standing){missing.push(id);continue;}
   if(w.standing!=='Star')continue;
   owner.stars++;
   stars.push({id,owner:c.owner,stage:w.careerStage,heat:w.heat,age:w.age,
    idle:w.careerStatus.idleWeeks,promotions:Object.entries(s.territory.cards||{}).filter(([,card])=>card[id]).map(([pid])=>pid)});
  }
  assert.deepEqual(missing,[],'missing classification at week '+week);
  const ratio=stars.length/Math.max(1,active.length);
  const row={week,active:active.length,stars:stars.length,ratio,owners};
  observations++;
  if(!peak||ratio>peak.ratio)peak={...row,workers:stars};
  if(ratio>=.4){
   overLimit++;streak++;longest=Math.max(longest,streak);
   if(!firstCrossing){
    firstCrossing={...row,workers:stars};
    console.log('FIRST CROSSING '+JSON.stringify({seed,...firstCrossing}));
   }
  }else streak=0;
  if(week%16===0){annual.push(row);console.log('ANNUAL '+JSON.stringify({seed,...row}));}
 }
 G.endWeek=function(...args){
  const week=G.abs();
  if(!observations)inspect(G.S,0);
  const result=original.apply(this,args);
  if(week<=weeks)inspect(G.S,week);
  return result;
 };
};
const result=play(seed,weeks,hook);
console.log('STANDING DIAGNOSTIC '+JSON.stringify({seed,weeks:result.stats.weeks,observations,peak,firstCrossing,overLimit,longest,final:annual.at(-1),problems:result.problems}));
assert.deepEqual(result.problems,[],'world integrity');
assert.equal(result.stats.weeks,weeks,'complete comparable career');
