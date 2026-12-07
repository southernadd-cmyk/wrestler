'use strict';
const assert=require('node:assert/strict');
// Standing is reviewed every four weeks. Permit at most the single-worker
// rounding band at the 40% boundary, for one review interval. Larger peaks
// and persistent inflation still fail, independently of roster size.
function standingSelectivity(){
 let peak=0,streak=0,longest=0,overLimit=0,largestExcess=0;
 return {
  observe(stars,active){
   assert.ok(Number.isInteger(active)&&active>0&&Number.isInteger(stars)&&stars>=0&&stars<=active,'valid standing population');
   peak=Math.max(peak,stars/active);
   if(5*stars>=2*active){
    overLimit++;streak++;longest=Math.max(longest,streak);
   }else streak=0;
   largestExcess=Math.max(largestExcess,stars-Math.ceil(2*active/5));
  },
  summary(){return {peak,overLimit,longest,largestExcess};},
  assertSelective(){
   assert.equal(largestExcess,0,'star share exceeds the one-worker rounding band above 40%');
   assert.ok(longest<=4,'star share at or above 40% persists beyond one four-week review interval: '+longest);
  }
 };
}
module.exports={standingSelectivity};
