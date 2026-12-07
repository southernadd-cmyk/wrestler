'use strict';
const assert=require('node:assert/strict');
const {standingSelectivity}=require('./_standing-selectivity.cjs');
function check(rows){const s=standingSelectivity();for(const [stars,active,weeks] of rows)for(let w=0;w<weeks;w++)s.observe(stars,active);return s;}
const brief=check([[33,84,16],[34,84,4],[33,84,16]]);
assert.doesNotThrow(()=>brief.assertSelective());
assert.equal(brief.summary().peak,34/84);
assert.equal(brief.summary().longest,4);
assert.throws(()=>check([[34,84,5]]).assertSelective(),/persists/);
assert.throws(()=>check([[35,84,1]]).assertSelective(),/rounding band/);
assert.throws(()=>check([[32,80,5]]).assertSelective(),/persists/);
assert.throws(()=>check([[33,80,1]]).assertSelective(),/rounding band/);
assert.doesNotThrow(()=>check([[32,80,4],[31,80,1],[32,80,4]]).assertSelective());
assert.throws(()=>check([[0,0,1]]),/valid standing population/);
console.log('PASS standing selectivity: one review interval, exact roster rounding, larger and sustained breaches rejected');
// The full economy audit already exercises the policy over 320 weeks.
// Targeted CI replays the observed crossing at weeks 108–111, instead of
// duplicating the full twenty-season run in every PR and nightly.
if(process.env.OFFICE_STANDING_REPLAY==='1'){
 const {play}=require('./_world.cjs');
 const s=standingSelectivity();
 let observations=0;
 const hook=root=>{
  const G=root.OfficeGame,original=G.endWeek;
  function inspect(state){
   const active=Object.entries(state.worldV4.contracts).filter(([,c])=>c.owner!=='retired');
   const stars=active.filter(([id])=>{
    const w=state.roster.find(x=>x.id===id)||G.personnel(state,id);
    assert.ok(w?.careerStatus&&w.standing,'missing standing: '+id);
    return w.standing==='Star';
   }).length;
   s.observe(stars,active.length);observations++;
  }
  G.endWeek=function(...args){
   const week=G.abs();
   if(!observations)inspect(G.S);
   const result=original.apply(this,args);
   if(week<=116)inspect(G.S);
   return result;
  };
 };
 const result=play(13,116,hook);
 assert.deepEqual(result.problems,[]);
 assert.equal(result.stats.weeks,116);
 assert.equal(observations,117);
 console.log('STANDING REPLAY '+JSON.stringify(s.summary()));
 s.assertSelective();
}
