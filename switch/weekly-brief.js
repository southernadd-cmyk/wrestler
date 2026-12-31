/* Read-only weekly briefing. Takes the real career's existing public
   contracts, inbox, budget and bookable-offer summary. Never calls an
   engine mutator, advances the week, or predicts a match result. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.OfficeWeeklyBrief=factory();
})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const plural=(n,one)=>n===1?one:one+'s';
 const period=n=>'season '+(Math.floor((n-1)/16)+1)+' week '+((n-1)%16+1);
 const money=n=>'£'+Math.round(n).toLocaleString('en-GB');
 const name=w=>w.short||w.name;
 const due=(by,now)=>by===now?'due this week':by<now?'deadline passed; still open':'due '+period(by);
 function promises(state,now,ambitionKinds={}){
  const rows=[];
  const add=(id,person,what,by,who,kind)=>{
   if(!Number.isInteger(by)||by<1||!person||!what)return;
   rows.push({id,person,what,by,who,kind,deadline:due(by,now)});
  };
  const roster=state.roster||[];
  for(const w of roster){
   if(w.promise?.status==='open')add('feature:'+w.id,name(w),'featured match',w.promise.deadline,w.id,'worker');
   // Only inspect ambitions already recorded. The ambitions view accessor
   // can initialise missing entries, so do not call it during a briefing.
   const ambition=state.ambitions?.w?.[w.id];
   const want=ambition&&ambitionKinds[ambition.kind]?.name;
   if(ambition?.promise&&want)add('ambition:'+w.id,name(w),want.toLowerCase(),ambition.promise.by,w.id,'worker');
  }
  for(const t of state.tagTeams?.teams||[]){
   const grievance=t.grievance,p=grievance?.promise;
   if(t.owner!=='player'||t.status==='split'||grievance?.status!=='promised'||!p)continue;
   const member=roster.find(w=>w.id===grievance.member);
   if(p.kind==='singles'&&member)add('tag:'+t.id,name(member),'main-event singles booking',p.by,t.id,'team');
   else if(p.kind==='team'||p.kind==='title'||p.kind==='tag')add('tag:'+t.id,t.name,'tag title match',p.by,t.id,'team');
  }
  return rows.sort((a,b)=>a.by-b.by||a.id.localeCompare(b.id));
 }
 function build({state,now,office,budget,pending,ambitionKinds}){
  const rows=[],open=promises(state,now,ambitionKinds),roster=state.roster||[];
  if(pending.length){
   const stale=pending.filter(m=>m.staleWage).length,newReplies=pending.length-stale;
   const followups=pending.filter(m=>m.wageRequest&&!m.staleWage&&/^Still waiting:/i.test(m.subject||'')).length;
   const details=[newReplies?newReplies+' '+plural(newReplies,'decision')+' to answer.':'',stale?stale+' outdated wage '+plural(stale,'request')+' to review. Not new pay demands.':'',followups?followups+' wage '+plural(followups,'follow-up')+' included.':''].filter(Boolean).join(' ');
   rows.push({id:'inbox',label:'Review inbox',detail:details});
  }
  if(open.length){
   const first=open[0];rows.push({id:'promises',label:'Review '+plural(open.length,'promise'),detail:open.length+' open. Earliest: '+first.person+' — '+first.what+', '+first.deadline+'.'});
  }
  if(Number.isFinite(office.after)&&office.after<0)rows.push({id:'finances',label:'Review finances',detail:'Projected shortfall '+money(-office.after)+' after signed purses and costs.'});
  else if(Number.isFinite(budget.runway)&&budget.runway<1)rows.push({id:'finances',label:'Review finances',detail:'Without match income, cash does not cover a full week of costs.'});
  if(!roster.length)rows.push({id:'stable',label:'Review free agents',detail:'No wrestlers under contract. Review affordable signings before booking.'});
  const urgent=(office.today?.length||0)+(office.deadline?.length||0);
  if(urgent)rows.push({id:'bookings',label:'Review booking offers',detail:urgent+' '+plural(urgent,'viable invitation')+' for this week or expiring now. Offers may compete for the same wrestler.'});
  const recovery=roster.filter(w=>w.injury>0||(w.fatigue>=45&&w.training!=='rest'&&!w.program)).sort((a,b)=>Number(b.injury>0)-Number(a.injury>0)||b.fatigue-a.fatigue||a.id.localeCompare(b.id));
  if(recovery.length){const w=recovery[0];rows.push({id:'recovery',label:'Review wrestler condition',wid:w.id,detail:name(w)+(w.injury>0?' is injured for '+w.injury+' '+plural(w.injury,'week'): ' has '+w.fatigue+' fatigue')+'. Review recovery and future bookings.'});}
  if(!rows.length)rows.push({id:'ready',label:'Return to the office',detail:'No urgent decisions, open promises or immediate shortfalls flagged. Review your current plans.'});
  return {priorities:rows.slice(0,3),promises:open};
 }
 return {build,promises};
});
