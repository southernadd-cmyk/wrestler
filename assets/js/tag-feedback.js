/* Tag teams, Phase F2: singles life feeds back into the partnership.
   A singles push or title shot for one member, an injury in a singles match, a broken
   promise to one member, an ambition for singles gold left unmet, a feud between the
   partners, and their relationship souring (or mending) for any other reason all move the
   team's trust and commitment (tag-teams.js, Phase F1). Each change is read from what the
   career has already recorded, applied once per cause, with its reason kept. */
(function(root){'use strict';
 if(!root.OfficeFeatures?.tagTeams)return;
 const G=root.OfficeGame,TT=root.OfficeTagTeams;
 if(!G||!TT)return;
 const abs=()=>G.abs();
 const short=id=>G.W(id)?.short||G.F(id)?.short||id;
 const active=s=>(s?.tagTeams?.teams||[]).filter(t=>t.status==='active'||t.status==='paused');
 const partnerOf=(t,id)=>t.members.find(m=>m!==id);
 // Bond changes the partnership already counts for itself (tag matches, after-bell scenes,
 // turns): reading them again here would count them twice.
 const TEAM_KINDS=new Set(['team','match','respect','loyalty','blame','walkout','betrayal','angle']);
 const AMBITION_TEXT={title:'wants a championship opportunity',push:'wants a push up the card',stage:'wants a bigger stage'};

 // ---- After a singles match --------------------------------------------------------------
 // One member gets the spotlight on their own: they start to look at singles, and a partner
 // with a big ego resents it. An injury in a singles match costs the partner's patience.
 // The settlement stages are a fixed list the singles game needs complete, so this wraps
 // the public entry point instead; with tag teams off this module never loads.
 const originalApply=G.applyResult;
 G.applyResult=function(c,fin){
  const s=G.S,before=G.isTag?.(c)?null:Object.fromEntries([c?.wid].filter(Boolean).map(id=>[id,G.W(id)?.injury||0]));
  const out=originalApply.call(this,c,fin);
  if(!before||!s?.tagTeams)return out;
  try{singles(s,c,before,out);}catch(error){G.reportError?.('tag-feedback/singles',error);}
  return out;
 };
 function singles(s,c,before,out){
  const id=c.wid,t=TT.teamOf(s,id);if(!t)return;
  const mate=partnerOf(t,id),m=G.W(mate),w=G.W(id),src=c.id+':singles';
  const ego=m?.ego||0,title=!!c.title,main=c.slot==='main';
  const won=title&&s.territory?.titles?.[c.title.pid]?.[c.title.div]?.holder===id;
  if(title||main){
   const commitment={[id]:won?-5:title?-3:-1},trust=ego>=60?{[mate]:won?-5:title?-3:ego>=70?-2:0}:{};
   const text=short(id)+(won?' won a singles title':title?' got a singles title shot':' main-evented on their own')+(trust[mate]?'; '+short(mate)+' noticed':'')+'.';
   TT.relate(s,t,{commitment,trust},text,src+':spotlight');
  }
  if((w?.injury||0)>(before[id]||0)&&ego>=65)
   TT.relate(s,t,{trust:{[mate]:-2}},short(id)+' got hurt in a singles match; '+short(mate)+' is left waiting.',src+':injury');
 }

 // ---- Every week -----------------------------------------------------------------------
 const originalEnd=G.endWeek;
 G.endWeek=function(...args){
  const r=originalEnd.apply(this,args);
  try{weekly(G.S);}catch(error){G.reportError?.('tag-feedback/weekly',error);}
  return r;
 };
 function weekly(s){
  if(!s?.tagTeams)return;
  const wk=abs();
  for(const t of active(s)){
   TT.rel(t);bonds(s,t);promises(s,t);
   ambitions(s,t,wk);feud(s,t,wk);
  }
 }
 // Their relationship, from any other source (backstage scenes, leaks, grudges): trust
 // follows it, a third of a drop and a quarter of a gain, each change read once.
 function bonds(s,t){
  // The first look marks what was already there, even before they have any history.
  const first=!Array.isArray(t.bondSeen);t.bondSeen??=[];
  const [a,b]=t.members,p=root.OfficeBonds?.get?.(a,b);if(!p)return;
  const sig=h=>h.week+'|'+h.kind+'|'+h.d+'|'+h.text;
  for(const h of (p.history||[]).slice().reverse()){
   const k=sig(h);if(t.bondSeen.includes(k))continue;t.bondSeen.push(k);
   if(first||TEAM_KINDS.has(h.kind)||!h.d)continue;
   const d=h.d<0?Math.min(-1,Math.round(h.d/3)):Math.max(1,Math.round(h.d/4));
   TT.relate(s,t,{trust:{[a]:d,[b]:d}},(d<0?'Off camera: ':'Off camera, things improved: ')+h.text,'bond:'+k);
  }
  t.bondSeen=t.bondSeen.slice(-30);
 }
 // A promise broken to one member: that member's commitment to anything you ask of them.
 function promises(s,t){
  const entries=s.officeMemory?.entries||{};
  const first=!Array.isArray(t.memSeen);t.memSeen??=[];
  for(const id of t.members)for(const e of entries[id]||[]){
   if(e.kind!=='promise_broken'&&!(e.kind==='ambition'&&String(e.id).startsWith('ambbroken:')))continue;
   const k=id+'|'+e.id;if(t.memSeen.includes(k))continue;t.memSeen.push(k);
   if(first)continue;
   TT.relate(s,t,{commitment:{[id]:-6}},'You broke a promise to '+short(id)+'.','promise:'+k);
  }
  t.memSeen=t.memSeen.slice(-30);
 }
 // An ambition for singles success, left unmet, wears commitment down a little each week.
 function ambitions(s,t,wk){
  const A=root.OfficeAmbitions;if(!A?.state)return;const a=A.state(s);
  for(const id of t.members){
   const e=a?.w?.[id];if(!e||!AMBITION_TEXT[e.kind]||!(e.sat<40))continue;
   TT.relate(s,t,{commitment:{[id]:-1}},short(id)+' '+AMBITION_TEXT[e.kind]+' and is not getting it.','ambition:'+id+':'+wk);
  }
 }
 // A feud between the two partners, however it started, wears both ways each week.
 function feud(s,t,wk){
  const [a,b]=t.members,fd=s.feuds?.[a+':'+b]||s.feuds?.[b+':'+a];
  if(!fd||fd.closed||fd.format==='tag')return;
  TT.relate(s,t,{trust:{[a]:-2,[b]:-2}},short(a)+' and '+short(b)+' are feuding with each other.','feud:'+wk);
 }
 root.OfficeTagFeedback={weekly};
})(typeof window!=='undefined'?window:globalThis);
