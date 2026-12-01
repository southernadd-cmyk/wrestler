/* Tag teams, Phase F3: grievances, crises, splits and reunions.
   When a member's trust in their partner or commitment to the team runs low, they raise a
   grievance: an inbox decision that names what actually caused it (the partnership's own
   reasons, Phases F1 and F2). The manager can talk it through, make a promise with a
   deadline, put the team on hold, or split them. Left unanswered, it becomes a crisis: the
   aggrieved partner may refuse tags, and a genuine betrayal becomes possible. A split pair
   who have patched things up can ask for another run together.
   Deterministic: every outcome is read from the save and hashed from the grievance id. */
(function(root){'use strict';
 if(!root.OfficeFeatures?.tagTeams)return;
 const G=root.OfficeGame,TT=root.OfficeTagTeams;
 if(!G||!TT)return;
 const abs=()=>G.abs();
 const clamp=n=>Math.max(0,Math.min(100,Math.round(n)));
 function hash(text){let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return ((h>>>0)%10007)/10007;}
 const short=id=>G.W(id)?.short||G.F?.(id)?.short||root.OfficeData?.findWrestler?.(id)?.short||id;
 const LOW=35,ANSWER_WEEKS=2,COOL_WEEKS=4,PROMISE_WEEKS=4;

 // The member with the most cause for complaint, and what caused it.
 function aggrieved(t){
  TT.rel(t);const score=id=>Math.min(t.trust[id],t.commitment[id]);
  const id=t.members.slice().sort((a,b)=>score(a)-score(b)||a.localeCompare(b))[0];
  if(score(id)>=LOW)return null;
  const kind=t.trust[id]<=t.commitment[id]?'trust':'commitment';
  // The recent causes, the same one counted rather than repeated.
  const seen=new Map();for(const r of t.reasons.filter(r=>(r.moved?.[kind]?.[id]||0)<0))seen.set(r.text,(seen.get(r.text)||0)+1);
  const causes=[...seen].slice(0,3).map(([text,n])=>n>1?text.replace(/\.$/,'')+' ('+n+' times).':text);
  return {id,kind,causes};
 }
 // A grievance about singles ambition can be answered with a singles promise; anything
 // else is answered with a promise for the team.
 const singlesCause=g=>g.kind==='commitment'&&g.causes.some(c=>/singles|title shot|main-evented|push|bigger stage/.test(c));

 function raise(s,t,wk){
  const g=aggrieved(t);if(!g)return;
  const mate=t.members.find(m=>m!==g.id),w=G.W(g.id);if(!w)return;
  const id='tg-'+t.id+'-'+wk;
  const promise=singlesCause(g)?{kind:'singles',label:'Promise '+w.short+' a main event of their own',hint:'Commitment up now. A main-event singles booking within '+PROMISE_WEEKS+' weeks mends it; missing it makes things worse.'}
   :{kind:'title',label:'Promise the team a title match',hint:'Commitment up now. A tag title match within '+PROMISE_WEEKS+' weeks mends it; missing it makes things worse.'};
  t.grievance={id,member:g.id,kind:g.kind,causes:g.causes,raisedAt:wk,by:wk+ANSWER_WEEKS,status:'open',promise:null};
  G.msg({from:w.name,subject:'About '+t.name,kind:'decision',dtype:'tag_grievance',args:[t.id,id],
   body:[g.kind==='trust'?'“I don’t trust '+short(mate)+' to have my back any more. Something has to change.”':'“I’m not sure this team is going anywhere for me. Tell me why I should stay in it.”',
    'What is behind it: '+(g.causes.length?g.causes.join(' '):'A long run of small things.'),
    w.short+'’s trust in '+short(mate)+': '+t.trust[g.id]+'. Commitment to the team: '+t.commitment[g.id]+'.',
    'Leave it, and if it has not settled within '+ANSWER_WEEKS+' weeks it becomes a crisis: '+w.short+' may refuse tags in the ring.'],
   options:[{id:'talk',label:'Talk it through',hint:'Uses one management meeting this week. Works best when the problem is between the two of them.'},
    {id:'promise',label:promise.label,hint:promise.hint},
    {id:'pause',label:'Put the team on hold',hint:'Time apart. Trust and commitment recover a little each week while they are on hold.'},
    {id:'split',label:'Split them',hint:'The team ends. If it has gone bitter, they will not forget it.'},
    {id:'leave',label:'Leave it for now',hint:'It may blow over. If it has not within '+ANSWER_WEEKS+' weeks, it becomes a crisis until you deal with it from the tag teams screen.'}]});
  t.grievance.promiseKind=promise.kind;
 }

 // ---- The manager's answer ----
 const originalAnswer=G.answer;
 G.answer=function(mid,opt){
  const s=G.S,m=s?.inbox.find(x=>x.id===mid);
  if(!m||!['tag_grievance','tag_reunion'].includes(m.dtype))return originalAnswer(mid,opt);
  if(m.answer)return null;
  if(!m.options.some(o=>o.id===opt))return 'Choose one of the available responses.';
  const text=m.dtype==='tag_grievance'?respond(s,m,opt):reunite(s,m,opt);
  if(typeof text==='object'&&text?.error)return text.error;
  m.answer=opt;m.outcome=text;m.read=true;G.save();return text;
 };
 function respond(s,m,opt){
  const t=TT.get(s,m.args[0]),g=t?.grievance;
  if(!t||!g||g.id!==m.args[1]||!['open','crisis'].includes(g.status)||t.status==='split')return 'That has sorted itself out.';
  if(opt==='leave'){g.left=true;return 'You let it ride. It may blow over.';}
  return act(s,t,g,opt);
 }
 // A crisis is dealt with from the tag teams screen, with the same four answers.
 function address(s,teamId,opt){
  const t=TT.get(s,teamId),g=t?.grievance;
  if(!t||g?.status!=='crisis'||t.status==='split')return {error:'There is no crisis to deal with.'};
  if(!['talk','promise','pause','split'].includes(opt))return {error:'Choose one of the available responses.'};
  const text=act(s,t,g,opt);if(typeof text==='object')return text;G.save();return {text};
 }
 function act(s,t,g,opt){
  const id=g.member,mate=t.members.find(x=>x!==id),w=G.W(id),src=g.id+':'+opt;
  if(opt==='talk'){
   if((s.focus||0)<=0)return {error:'No management meetings left this week. Choose another response.'};
   s.focus--;
   // Talking works on a problem between the two of them; it cannot talk away an ambition.
   const between=g.kind==='trust',pro=(w?.pro||60)/100,ego=(G.W(mate)?.ego||50)/100;
   const ok=hash(g.id+'|talk')<(between?.45+pro*.4-ego*.25:.25+pro*.2);
   g.status='resolved';g.response='talk';g.closedAt=abs();
   TT.relate(s,t,ok?{trust:{[id]:between?14:6},commitment:{[id]:6}}:{trust:{[id]:3},commitment:{[id]:2}},
    ok?'You talked it through with '+short(id)+'. It helped.':'You talked with '+short(id)+'. It cleared the air a little.',src);
   return ok?w.short+' hears you out. “Alright. Let’s see if it’s different from here.”':w.short+' listens, but you can tell it has not really landed.';
  }
  if(opt==='promise'){
   g.status='promised';g.response='promise';g.promise={kind:g.promiseKind,made:abs(),by:abs()+PROMISE_WEEKS};
   TT.relate(s,t,{commitment:{[id]:8}},'You made '+short(id)+' a promise about '+(g.promiseKind==='singles'?'a main event of their own':'a title match')+'.',src);
   return 'You promised '+(g.promiseKind==='singles'?w.short+' a main-event singles booking':'the team a tag title match')+' within '+PROMISE_WEEKS+' weeks.';
  }
  if(opt==='pause'){
   const r=TT.pause(s,t.id);if(r.error)return {error:r.error+' Choose another response.'};
   g.status='cooling';g.response='pause';
   return t.name+' are on hold. Time apart should cool things down.';
  }
  // Split: bitter if trust has collapsed; otherwise they part as professionals.
  const r=TT.split(s,t.id);if(r.error)return {error:r.error+' Choose another response.'};
  r.team.reason='Split after '+short(id)+'’s grievance.';const last=r.team.history.at(-1);if(last?.kind==='split')last.text=r.team.reason;
  g.status='resolved';g.response='split';g.closedAt=abs();
  const bitter=t.trust[id]<20||t.trust[mate]<20;
  if(bitter){root.OfficeBonds?.shift?.(id,mate,-10,'breakup','The team ended badly.',g.id+':split');
   root.OfficeMemory?.remember?.(id,'grievance',short(id)+' remembers how the team with '+short(mate)+' ended.',mate,-2,0,g.id+':split');}
  return bitter?t.name+' are finished, and it ended badly.':t.name+' are finished. They part as professionals.';
 }

 // ---- Every week: new grievances, crises, promises, time apart and reunions ----
 const originalEnd=G.endWeek;
 G.endWeek=function(...args){
  const r=originalEnd.apply(this,args);
  try{weekly(G.S);}catch(error){G.reportError?.('tag-grievances/weekly',error);}
  return r;
 };
 function weekly(s){
  if(!s?.tagTeams)return;const wk=abs();
  for(const t of s.tagTeams.teams.filter(t=>t.owner==='player')){
   const g=t.grievance;
   if(t.status==='active'&&(!g||['resolved'].includes(g.status)&&wk-(g.closedAt||g.raisedAt)>=COOL_WEEKS))raise(s,t,wk);
   else if(g?.status==='open'&&g.left&&wk>=g.by){if(aggrieved(t)?.id===g.member)crisis(s,t,g);else{g.status='resolved';g.closedAt=wk;}}
   else if(g?.status==='promised')promiseCheck(s,t,g,wk);
   else if(g?.status==='cooling')cooling(s,t,g);
  }
  reunions(s,wk);
  rivals(s,wk);
 }
 // ---- Rival managers' teams ----
 // A rival manager deals with a soured partnership in character: most try to talk the
 // unhappy partner round; the careful ones cut the team loose. A second failure ends it
 // either way, and their formation reviews pair the wrestlers again.
 const MANAGER_WAY={iron:'talk',coastal:'talk',northern:'split',eastbank:'talk',meridian:'talk',redwood:'split'};
 function rivals(s,wk){
  for(const t of s.tagTeams.teams.filter(t=>t.owner!=='player'&&t.status==='active')){
   const g=aggrieved(t);if(!g)continue;
   t.rivalCare??={};if(wk-(t.rivalCare.at??-99)<COOL_WEEKS)continue;
   t.rivalCare.at=wk;t.rivalCare.tries=(t.rivalCare.tries||0)+1;
   const manager=s.territory?.teams.find(x=>x.id===t.owner)?.manager||'Their manager';
   const way=t.rivalCare.tries>=2?'split':MANAGER_WAY[t.owner]||'talk';
   if(way==='talk'){
    const ok=hash(t.id+'|'+wk+'|rival')<.6;
    TT.relate(s,t,ok?{trust:{[g.id]:12},commitment:{[g.id]:6}}:{trust:{[g.id]:3}},manager+(ok?' talked '+short(g.id)+' round.':' talked to '+short(g.id)+'; it did not really land.'),'rival:'+t.id+':'+wk);
    if(ok)t.rivalCare.tries=0;
   }else{
    const r=TT.split(s,t.id,t.owner);if(r.error){t.rivalCare.tries--;continue;}
    r.team.reason=manager+' split the team after '+short(g.id)+' fell out with it.';
    const last=r.team.history.at(-1);if(last?.kind==='split')last.text=r.team.reason;
   }
  }
 }
 function crisis(s,t,g){
  g.status='crisis';g.crisisAt=abs();const id=g.member;
  TT.relate(s,t,{trust:{[id]:-4},commitment:{[id]:-4}},short(id)+'’s grievance went unanswered.',g.id+':crisis');
  G.msg({from:'The Office',subject:'Crisis: '+t.name,kind:'info',body:[short(id)+' has stopped listening. Until you deal with it from the tag teams screen, they may refuse to take tags in the ring, and a team this sour can end on its own.']});
 }
 function promiseCheck(s,t,g,wk){
  const p=g.promise,id=g.member;
  const kept=p.kind==='singles'?(s.history||[]).some(h=>h.wid===id&&h.slot==='main'&&!h.format&&(h.week+(h.season-1)*16)>=p.made)
   :(s.tagCircuit?.results||[]).some(r=>r.player&&r.title&&[r.a,r.b].includes(t.id)&&r.week>=p.made);
  if(kept){g.status='resolved';g.closedAt=wk;TT.relate(s,t,{trust:{[id]:6},commitment:{[id]:8}},'You kept your promise to '+short(id)+'.',g.id+':kept');
   G.msg({from:G.W(id)?.name||id,subject:'You kept your word',kind:'info',body:['“You said you would, and you did. I’m in.”']});}
  else if(wk>p.by){g.status='resolved';g.closedAt=wk;TT.relate(s,t,{trust:{[id]:-6},commitment:{[id]:-12}},'You broke your promise to '+short(id)+'.',g.id+':broken');
   G.msg({from:G.W(id)?.name||id,subject:'You promised',kind:'info',body:['“You promised. I should have known better.”']});}
 }
 // Time apart: trust and commitment drift back towards steady, a little each week.
 function cooling(s,t,g){
  if(t.status!=='paused'){g.status='resolved';g.closedAt=abs();return;}
  const change={trust:{},commitment:{}};
  for(const id of t.members){if(t.trust[id]<60)change.trust[id]=Math.min(3,60-t.trust[id]);if(t.commitment[id]<65)change.commitment[id]=Math.min(3,65-t.commitment[id]);}
  TT.relate(s,t,change,'Time apart is cooling things down.',g.id+':cool:'+abs());
  if(t.members.every(id=>t.trust[id]>=45&&t.commitment[id]>=45)){g.status='resolved';g.closedAt=abs();
   G.msg({from:'The Office',subject:t.name+' are ready',kind:'info',body:['Time apart has done its job. Resume the partnership from the tag teams screen when you want them back together.']});}
 }
 // A split pair who have patched things up can ask for another run together.
 function reunions(s,wk){
  const TS=s.tagTeams;TS.reunionAsked??={};
  for(const t of TS.teams.filter(t=>t.owner==='player'&&t.status==='split')){
   const [a,b]=t.members,key=[a,b].sort().join('|');
   if(wk-(t.endedAt||0)<6||wk-(TS.reunionAsked[key]??-99)<8)continue;
   if(!G.W(a)||!G.W(b)||TT.teamOf(s,a)||TT.teamOf(s,b))continue;
   if((root.OfficeBonds?.score?.(a,b)||0)<20)continue;
   TS.reunionAsked[key]=wk;
   G.msg({from:G.W(a).name,subject:'Another run?',kind:'decision',dtype:'tag_reunion',args:[t.id],
    body:['“'+short(b)+' and I have been talking. We think there is more in '+t.name+'. One more run?”'],
    options:[{id:'reunite',label:'Put '+t.name+' back together',hint:'Their old history comes with them. They start from a steadier place than they ended.'},{id:'decline',label:'Not now',hint:'They will keep it in mind.'}]});
  }
 }
 function reunite(s,m,opt){
  const old=TT.get(s,m.args[0]);if(!old)return 'That has sorted itself out.';
  if(opt!=='reunite')return 'Not now. They understand.';
  const r=TT.create(s,old.members[0],old.members[1],old.name);if(r.error)return {error:r.error};
  const t=r.team;TT.rel(t);t.grievance=null;
  TT.relate(s,t,{trust:Object.fromEntries(t.members.map(id=>[id,Math.max(0,50-t.trust[id])])),commitment:Object.fromEntries(t.members.map(id=>[id,Math.max(0,60-t.commitment[id])]))},'Reunited for another run.','reunion:'+m.id);
  return t.name+' are back together.';
 }

 // ---- For the match and the scene after it ----
 // The aggrieved partner in a crisis may refuse to take tags.
 function refusing(s,teamId){const t=TT.get(s,teamId);return t?.status==='active'&&t.grievance?.status==='crisis'?t.grievance.member:null;}
 root.OfficeTagGrievances={weekly,refusing,aggrieved,address};
})(typeof window!=='undefined'?window:globalThis);
