(function(root){
 'use strict';
 function events(h,careerSeed){
  if(!h||typeof h.cid!=='string'||!h.cid||!Number.isFinite(h.stars))return [];
  const occurrenceId=JSON.stringify([careerSeed,h.season,h.week,h.cid]);
  if(occurrenceId.length>120)return [];
  const out=[{type:'hub-achievement-progress',eventId:'match-complete',occurrenceId}];
  const unlock=achievementId=>out.push({type:'hub-achievement-unlocked',achievementId});
  if(h.stars>=4)unlock('crowd-pleaser');
  if(h.stars>=5)unlock('showstopper');
  if(h.contractHonoured===true)unlock('master-booker');
  return out;
 }
 function completed(h,careerSeed){
  if(!root.parent||root.parent===root)return;
  for(const message of events(h,careerSeed))try{root.parent.postMessage(message,root.location.origin)}catch(_){}
 }
 const api={events,completed};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.OfficeHubAchievements=api;
})(typeof window==='object'?window:globalThis);
