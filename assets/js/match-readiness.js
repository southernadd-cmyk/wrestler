/* FB05c MATCH READINESS. A read-only checklist of what a booked singles
   wrestler brings to the bell: injury, fatigue and a rehearsal with Dennis.
   It reads the same values the career and match engine already use and
   reports them with a plain-language reason and the screen that can change
   them. There is deliberately no combined score, no RNG draw and no write
   to the career state. The booked finish and the finish route are agreed
   backstage on the night and are reported there, not here. */
(function(root){
 'use strict';
 const TIRED=45,VERY_TIRED=70;
 const STATE={ok:'Ready',check:'Check',problem:'Problem',none:'Not done'};
 const plural=(n,word)=>n+' '+word+(n===1?'':'s');
 const clamp=x=>Math.max(0,Math.min(100,x));
 function rehearsalWeeks(G){return Number.isInteger(G.REHEARSAL_WEEKS)?G.REHEARSAL_WEEKS:2;}
 // Singles bookings only: tag matches do not use the rehearsal.
 function singlesBookedBetween(S,wid,from,to,now){
  for(let t=from;t<to;t++){
   if(t===now?(S.card||[]).some(c=>c.wid===wid):(S.futureBookings||[]).some(c=>c.wid===wid&&c.eventAbs===t))return t;
  }
  return null;
 }
 function injuryItem(w,when,now){
  const left=w.injury||0,gap=when-now;
  if(!left)return {id:'injury',state:'ok',label:'Injury',reason:'Not injured.'};
  if(gap>0&&left<=gap)return {id:'injury',state:'check',label:'Injury',reason:'Injured for '+plural(left,'more week')+'. Due back before this date if nothing else happens.',fix:'profile'};
  return {id:'injury',state:'problem',label:'Injury',reason:gap>0
   ?'Injured for '+plural(left,'more week')+'. If still injured that week, the booking is lost and the promoter’s trust falls by 4.'
   :'Injured for '+plural(left,'more week')+'.',fix:'profile'};
 }
 function fatigueItem(G,w,when,now){
  const base=Math.round(w.fatigue||0);
  if(when!==now){
   const state=base>=TIRED?'check':'ok';
   return {id:'fatigue',state,label:'Fatigue',reason:'Fatigue '+base+' now. It changes with each week of training and matches before this date.'+(state==='check'?' Rest weeks bring it down.':''),fix:state==='check'?'training':null};
  }
  const extra=G.matchPreparation?.(w)?.trainingFatigue||0,bell=Math.round(clamp(base+extra));
  const word=bell>=VERY_TIRED?'Very tired':bell>=TIRED?'Tired':null;
  const lead='Fatigue '+(extra?base+' now, '+bell+' at the bell after this week’s training':bell+' at the bell')+'.';
  if(!word)return {id:'fatigue',state:'ok',label:'Fatigue',reason:lead,bell,extra};
  const fix=w.program?' The development programme locks this week’s training.':extra?' Setting rest this week removes the '+extra+' from training.':'';
  return {id:'fatigue',state:'check',label:'Fatigue',reason:word+'. '+lead+' Tired wrestlers start the match with less stamina.'+fix,bell,extra,fix:extra&&!w.program?'training':null};
 }
 function rehearsalItem(G,S,w,when,now){
  const weeks=rehearsalWeeks(G),label='Rehearsal';
  const valid=at=>w.rehearsedAt!=null&&at-w.rehearsedAt<=weeks;
  if(valid(when)){
   const used=singlesBookedBetween(S,w.id,now,when,now);
   if(used==null)return {id:'rehearsal',state:'ok',label,reason:'Rehearsed with Dennis. Goes in keener and better at sticking to the match layout.'};
   return {id:'rehearsal',state:'none',label,reason:'The current rehearsal will be used by the earlier booking'+(used===now?' this week':'')+'.'};
  }
  if(w.session==='rehearse'){
   if(when===now)return {id:'rehearsal',state:'none',label,reason:'Rehearsal booked, but it takes place after this week’s show. It will count for the next match instead.'};
   if(when-now<=weeks)return {id:'rehearsal',state:'ok',label,reason:'Rehearsal booked with Dennis this week. It counts for this match.'};
   return {id:'rehearsal',state:'none',label,reason:'Rehearsal booked this week, but it only counts for '+plural(weeks,'week')+', so it runs out before this date.'};
  }
  if(when===now)return {id:'rehearsal',state:'none',label,reason:'Not rehearsed. A session booked now happens after this week’s show, so it cannot help this match.'};
  if(when-now>weeks)return {id:'rehearsal',state:'none',label,reason:'Not rehearsed. A rehearsal counts for '+plural(weeks,'week')+', so book it closer to the date.'};
  const option=(G.sessionOptions?.(w)||[]).find(o=>o.value==='rehearse');
  if(!option||option.disabled)return {id:'rehearsal',state:'none',label,reason:'Not rehearsed. '+(w.injury?'Injured wrestlers cannot rehearse.':'Away at camp, so Dennis cannot rehearse them.')};
  if(w.session)return {id:'rehearsal',state:'none',label,reason:'Not rehearsed. Dennis already has another session with '+w.short+' this week.',fix:'training'};
  const taken=(S.roster||[]).filter(x=>x.id!==w.id&&x.session).length,cap=G.SESSION_CAP||2;
  if(taken>=cap)return {id:'rehearsal',state:'none',label,reason:'Not rehearsed. Both of Dennis’s sessions this week are taken; free one to rehearse.',fix:'training'};
  return {id:'rehearsal',state:'none',label,reason:'Not rehearsed. A session with Dennis this week would count for this match.',fix:'training'};
 }
 // c: a singles booking with wid. when: its absolute week. Returns null for unknown wrestlers.
 function check(G,S,c,when){
  const w=G.W?.(c?.wid);if(!w)return null;
  const now=G.abs();when=Number.isInteger(when)?when:(c.eventAbs??now);
  return {wid:w.id,short:w.short||w.name,when,thisWeek:when===now,items:[injuryItem(w,when,now),fatigueItem(G,w,when,now),rehearsalItem(G,S,w,when,now)]};
 }
 // A short spoken line for one wrestler, listing only what needs attention.
 function spoken(r){
  if(!r)return '';
  const out=[];
  for(const x of r.items){
   if(x.id==='injury'&&x.state!=='ok')out.push('injured');
   if(x.id==='fatigue'&&x.state==='check')out.push((x.bell>=VERY_TIRED?'very tired':'tired')+', fatigue '+x.bell+' at the bell'+(x.fix==='training'?' (rest removes '+x.extra+')':''));
   if(x.id==='rehearsal'&&x.state!=='ok')out.push('not rehearsed');
  }
  return r.short+': '+(out.length?out.join('; '):'fit, fresh and rehearsed')+'.';
 }
 root.OfficeMatchReadiness={check,spoken,STATE,TIRED,VERY_TIRED};
})(typeof window!=='undefined'?window:globalThis);
