'use strict';
const assert=require('node:assert/strict');

// No locator.click(), focus(), or scrollIntoViewIfNeeded() here: measure the
// viewport reached by the genuine keyboard/scan input, not Playwright scrolling.
module.exports=async function assertChoiceVisible(frame,id){
 const result=await frame.evaluate(id=>{
  const b=[...document.querySelectorAll('#choices button')].find(e=>e.dataset.choice===id);
  if(!b)return null;
  const r=b.getBoundingClientRect(),label=b.querySelector('.choiceLabel').getBoundingClientRect();
  return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,
   labelTop:label.top,labelBottom:label.bottom,w:document.documentElement.clientWidth,h:document.documentElement.clientHeight};
 },id);
 assert.ok(result,'choice exists: '+id);
 const {top,bottom,left,right,height,labelTop,labelBottom,w,h}=result;
 assert.ok(left>=-1&&right<=w+1,'choice fits width: '+id+' '+JSON.stringify(result));
 if(height<=h+1)assert.ok(top>=-1&&bottom<=h+1,'choice is onscreen: '+id+' '+JSON.stringify(result));
 else assert.ok(top>=-1&&labelTop>=-1&&labelBottom<=h+1,'oversized choice starts with readable label: '+id+' '+JSON.stringify(result));
};
