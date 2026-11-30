/* Player tag contracts live beside singles contracts. Every availability check
   reserves all four people; results/checkpoints use the same career save. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const G=root.OfficeGame,D=root.OfficeData,C=root.OfficeTagCircuit,T=root.OfficeTagTeams,E=root.OfficeTagMatch;
 const abs=s=>(s.season-1)*16+s.week;
 const copy=x=>JSON.parse(JSON.stringify(x));
 const clamp=(n,a=0,b=100)=>Math.max(a,Math.min(b,n));
 const team=(s,id)=>s.tagTeams?.teams.find(t=>t.id===id);
 const hash=x=>{let n=2166136261;for(const c of String(x))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
 function state(s){
  s.tagBookings??={version:1,nextId:1,fixtures:[],active:null};
  const b=s.tagBookings;
  if(b.version!==1||!Array.isArray(b.fixtures))throw Error('Unsupported tag booking save.');
  b.results??=(s.tagCircuit?.results||[]).filter(r=>r.player).map(compact).slice(0,40);
  for(const r of b.results)ledger(s,r);
  return b;
 }
 const results=s=>s.tagBookings?.results||(s.tagCircuit?.results||[]).filter(r=>r.player);
 const played=s=>(s.tagTeams?.teams||[]).filter(t=>t.owner==='player').reduce((n,t)=>n+(t.record.matches||0),0);
 function compact(r){const {events,...rest}=copy(r);rest.log=(rest.log||[]).slice(-90);return rest;}
 function ledger(s,r){
  s.seasonResults??=[];
  if(!s.seasonResults.some(h=>h.cid===r.id))s.seasonResults.push({cid:r.id,format:'tag',teamId:r.a,participants:r.participants.slice(),
   season:Math.floor((r.week-1)/16)+1,week:(r.week-1)%16+1,name:r.aName,foe:r.bName,stars:r.stars,slot:r.slot});
  s.seasonResults.sort((a,b)=>a.season-b.season||a.week-b.week);s.seasonResults=s.seasonResults.slice(-120);
 }
 const pending=(s,when=abs(s))=>(s.tagBookings?.fixtures||[]).filter(c=>c.status==='signed'&&c.week===when);
 function reserved(s,when){
  return [...pending(s,when).flatMap(c=>c.participants),...(s.tagCircuit?.results||[]).filter(r=>r.player&&r.week===when).flatMap(r=>r.participants)];
 }
 function busy(s,when,exclude=null){
  const ids=new Set();
  for(const c of [...s.card,...s.futureBookings])if(c.eventAbs===when)for(const id of [c.wid,c.rid])ids.add(id);
  for(const c of pending(s,when))if(c.id!==exclude)for(const id of c.participants)ids.add(id);
  for(const h of s.history||[])if((h.season-1)*16+h.week===when){ids.add(h.wid);ids.add(h.rid);}
  for(const h of s.tagCircuit?.results||[])if(h.week===when)for(const id of h.participants)ids.add(id);
  // Honour existing announced singles programmes before accepting a tag date.
  for(const p of Object.values(s.territory.booking?.promos||{}))for(const story of p.live||[])for(const beat of story.beats||[])
   if(!beat.done&&beat.at===when)for(const id of [story.a,story.b,beat.opp])if(id)ids.add(id);
  for(const c of s.territory.agents?.claimed||[])if(c.at===when){ids.add(c.a);ids.add(c.b);}
  for(const id of root.OfficeProgrammes?.claims(s,s.territory,when)?.cast||[])ids.add(id);
  return ids;
 }
 function ready(s,t,when,taken){
  return t?.status==='active'&&t.members.every(id=>T.stableOf(s,id)===t.owner&&G.opponentReady(s,id,when)&&(!(C.worker(s,id)?.injury)||C.worker(s,id).injury<=when-abs(s))&&!taken.has(id)&&
   !(s.roster.find(w=>w.id===id)?.program?.type==='camp'&&when<abs(s)+s.roster.find(w=>w.id===id).program.left));
 }
 function offers(s,id){
  const own=team(s,id);if(own?.owner!=='player'||own.status!=='active')return [];
  const when=abs(s)+1,taken=busy(s,when),out=[];
  if(!ready(s,own,when,taken))return out;
  for(const pid of C.PROMOTIONS){
   const p=s.promoters.find(p=>p.id===pid);if(p.blacklist>0)continue;
   const rows=C.rank(s,pid),row=rows.find(r=>r.id===id);if(!row)continue;
   const rivals=rows.filter(r=>!r.owned&&ready(s,team(s,r.id),when,taken));
   rivals.sort((a,b)=>Math.abs(a.score-row.score)-Math.abs(b.score-row.score)||a.id.localeCompare(b.id));
   const titleReady=row.position<=3&&own.record.matches>=3;
   const rival=titleReady?rivals.find(r=>r.champion)||rivals[0]:rivals.find(r=>!r.champion)||rivals[0];if(!rival)continue;
   const held=C.title(s,pid),title=!!held&&(held.holder===id||rival.champion&&titleReady);
   const roll=hash([s.careerSeed,'tag-offer',when,pid,id,rival.id].join('|'));
   const win=row.score>=rival.score||roll%100>=48;
   // The same booked finishes and proportions as a singles offer, from the offer's own seed:
   // a win is clean or dirty (55:45), a loss protected or clean (50:50).
   const style=Math.floor(roll/100)%100,finish=win?(style<55?'win_clean':'win_dirty'):(style<50?'lose_protected':'lose_clean');
   const purse=Math.round((150+p.reach*3+Math.min(220,own.record.matches*20)+(title?180:0))/10)*10;
   out.push({key:[when,pid,id,rival.id].join(':'),pid,week:when,a:id,b:rival.id,aName:own.name,bName:rival.name,
    aMembers:own.members.slice(),bMembers:rival.members.slice(),participants:[...own.members,...rival.members],
    winner:win?id:rival.id,finish,title,minutes:title?14:10,slot:title?'main':row.slot,purse,seed:roll});
  }
  return out;
 }
 function book(s,key){
  let offer;
  for(const t of s.tagTeams?.teams||[])if(t.owner==='player')offer??=offers(s,t.id).find(o=>o.key===key);
  if(!offer)return {error:'This tag date is no longer available. Check all four wrestlers’ commitments.'};
  const b=state(s),c={...offer,id:'player-tag-'+b.nextId++,status:'signed',format:'tag'};
  b.fixtures.push(c);G.save();return {booking:c};
 }
 function cancel(s,id){
  const b=state(s),c=b.fixtures.find(c=>c.id===id&&c.status==='signed');
  if(!c)return {error:'That tag booking is no longer active.'};
  if(b.active?.cid===id)return {error:'The match has started. Resume it to complete the booking.'};
  c.status='cancelled';c.reason='Withdrawn by the manager';
  const p=s.promoters.find(p=>p.id===c.pid);p.trust=clamp(p.trust-6);G.save();return {booking:c};
 }
 function reconcile(s){
  if(!s?.tagBookings)return;
  const b=state(s);
  for(const c of b.fixtures.filter(c=>c.status==='signed')){
   const a=team(s,c.a),z=team(s,c.b);
   const partnership=a&&z&&a.owner==='player'&&z.owner!=='player'&&a.status==='active'&&z.status==='active'&&c.aMembers.every(id=>T.stableOf(s,id)==='player')&&c.bMembers.every(id=>T.stableOf(s,id)===z.owner);
   if(b.active?.cid===c.id&&partnership)continue;
   if(c.week<abs(s)||!a||!z||a.owner!=='player'||z.owner==='player'||
      a.members.join('|')!==c.aMembers.join('|')||z.members.join('|')!==c.bMembers.join('|')||
      !ready(s,a,c.week,busy(s,c.week,c.id))||!ready(s,z,c.week,busy(s,c.week,c.id))){
    c.status='cancelled';c.reason='A participant or partnership became unavailable';
    if(b.active?.cid===c.id)b.active=null;
   }
  }
  b.fixtures=b.fixtures.filter(c=>c.status==='signed'||c.week>=abs(s)-16);
 }
 function start(s,id){
  reconcile(s);const b=state(s),c=b.fixtures.find(c=>c.id===id&&c.status==='signed'&&c.week===abs(s));
  if(!c)throw Error('That tag booking is not due or its wrestlers are unavailable.');
  if(b.active){if(b.active.cid!==id)throw Error('Complete the other tag match first.');b.active.engine=E.restore(b.active.engine);return b.active.engine;}
  const teams=[['a','aMembers'],['b','bMembers']].map(([key,members])=>({id:c[key],name:c[key+'Name'],members:c[members].map(id=>copy(C.worker(s,id)))}));
  const engine=E.create({cid:c.id,seed:c.seed,p:copy(s.promoters.find(p=>p.id===c.pid)),teams,finish:c.finish,minutes:c.minutes,slot:c.slot,
   // The same unagreed plan as a singles match: the starter's style, a free leash only if both partners have earned it.
   identity:copy(s.identity),plan:G.defaultPlan(teams[0].members)});
  b.active={cid:id,engine};weekOf(s,b);G.save();return engine;
 }
 function settle(s,id){
  const b=state(s),c=b.fixtures.find(c=>c.id===id);
  if(c?.status==='complete')return {result:s.tagCircuit.results.find(r=>r.id===id),already:true};
  const e=b.active?.cid===id?b.active.engine:null,r=e?.final;
  if(!c||c.status!=='signed'||c.week!==abs(s)||!e?.done||!r||r.cid!==id||e.cid!==id||
     e.M.o.seed!==c.seed||e.M.o.finish!==c.finish||
     [...e.sides.w.members,...e.sides.f.members].join('|')!==c.participants.join('|')||
     new Set(Object.keys(r.condition)).size!==4||c.participants.some(id=>!r.condition[id]||!Number.isFinite(r.condition[id].stamina))||
     r.scorer&&![r.legalAtBell.w,r.legalAtBell.f].includes(r.scorer))throw Error('The complete four-wrestler result is not available.');
  // This function runs inside the career's atomic settlement in the UI. Money,
  // reputation, promoter trust, heat, morale, fatigue, injuries, feud, history and
  // every registered result stage come from the same pipeline as a singles match.
  const out=G.applyResult(contractOf(c,r),resultOf(c,e));
  const h=s.history.find(h=>h.cid===c.id),condition={};
  for(const id of c.participants)condition[id]={...r.condition[id],fatigue:C.worker(s,id)?.fatigue??null};
  // The tag ladder, tag belts and team records are this division's own.
  const result=C.record(s,{...c,winner:r.winner,finish:r.finish,minutes:r.minutes,player:true},
   {status:'complete',stars:r.stars,crowd:r.crowd,condition,purse:h?.purse??0,route:r.route,scorer:r.scorer,loser:r.loser,legalAtBell:r.legalAtBell,log:copy(e.log),events:copy(e.events)});
  b.results.unshift(compact(result));b.results=b.results.slice(0,40);
  for(const tid of [c.a,c.b]){const t=team(s,tid);t.history.push({at:abs(s),kind:'match',text:c.aName+' v '+c.bName+': '+(r.winner?(r.winner===tid?'won':'lost')+' by '+r.finish:'no contest')+'.'});}
  const hist=s.history.find(x=>x.cid===c.id);
  // A championship result is told the same way as a singles one: in the match report and the inbox.
  const belt=C.belt(c.pid);
  if(c.title&&belt){
   const won=r.winner===c.a,ours=won?c.aName:c.bName,theirs=won?c.bName:c.aName;
   const line=result.titleChanged?ours+' won the '+belt.name+'.':result.title?(C.title(s,c.pid)?.holder===c.a?c.aName:c.bName)+' kept the '+belt.name+'.':null;
   if(line){out.push({text:line,tone:result.titleChanged?(won?1:-1):0});if(hist)hist.notes=[...(hist.notes||[]),line];}
   if(hist)hist.title={pid:c.pid,div:'tags',changed:!!result.titleChanged};
   if(result.titleChanged)G.msg({from:'The Office',subject:'New '+belt.short+' holders',kind:'info',body:[ours+' beat '+theirs+' for the '+belt.name+'.',
    won?'The belts come home with your team. Expect promoters to want them defended.':'Your team leaves without the belts.']});
  }
  weekOf(s,b).results.push({name:c.aName,foe:c.bName,stars:r.stars,cid:c.id,wid:hist?.wid||null,rid:hist?.rid||null,pid:c.pid,
   season:s.season,week:s.week,actualOutcome:r.outcome,bookedFinish:c.finish,format:'tag',consequences:(out||[]).map(o=>o.text)});
  c.status='complete';b.active=null;G.save();return {result,consequences:out};
 }
 // The week's tag matches join the same night report as singles. The snapshot is
 // taken before the first tag match, so bank and reputation changes include it.
 function weekOf(s,b=state(s)){
  if(b.week?.abs!==abs(s))b.week={abs:abs(s),before:root.OfficeNightReport?.capture(s)||null,results:[]};
  return b.week;
 }
 const week=(s,when=abs(s))=>s.tagBookings?.week?.abs===when?s.tagBookings.week:null;
 // A signed tag fixture as a career contract. wid/rid are the two wrestlers legal at
 // the bell, so modules that only understand one wrestler per side read real people.
 function contractOf(c,r){
  return {...copy(c),format:'tag',wid:r.legalAtBell.w,rid:r.legalAtBell.f,eventAbs:c.week,
   sides:{w:{teamId:c.a,name:c.aName,members:c.aMembers.slice()},f:{teamId:c.b,name:c.bName,members:c.bMembers.slice()}},
   title:c.title?{pid:c.pid,div:'tags'}:null,tag:c.title?'Tag title':'Tag team'};
 }
 // The engine's final result for the last legal pair, plus each member's own share
 // of the match: their time in the ring, stamina and any injury.
 function resultOf(c,e){
  const r=e.final,base=copy(e.M.final||{}),legal=r.legalAtBell,members={};
  for(const id of c.participants){
   const q=r.condition[id],minutes=(q.activeSeconds+q.restSeconds*.18)/60,ownSide=c.aMembers.includes(id);
   members[id]=ownSide?
    {minutes,evidence:{...(base.evidence||{}),stamina:{w:q.stamina}},injury:q.injury||0,injuryPart:q.injuryPart||null,
     workingHurt:id===legal.w&&!!base.workingHurt,resent:id===legal.w&&!!base.resent,refused:id===legal.w&&!!base.refused}:
    {minutes,evidence:{...(base.evidence||{}),stamina:{f:q.stamina},injured:{...(base.evidence?.injured||{}),f:q.injury?(q.injuryPart||'body'):false}},
     foeHurt:!!q.injury,foeInjuryPart:q.injuryPart||null};
  }
  // Cheating from the apron is the team's dirty work, read by promises like a singles cheap shot.
  const cheated=side=>(r.events||e.events||[]).some(x=>x.id==='illegal_interference'&&x.side===side);
  if(cheated('w')||cheated('f'))base.evidence={...(base.evidence||{}),dirty:{...(base.evidence?.dirty||{}),w:!!(base.evidence?.dirty?.w||cheated('w')),f:!!(base.evidence?.dirty?.f||cheated('f'))}};
  return {...base,stars:r.stars,crowd:r.crowd,minutes:r.minutes,outcome:r.outcome,botches:base.botches??r.botches??0,
   adj:{purseMul:1,rep:0,heat:0,trust:0,morale:0,...(base.adj||{}),purseMul:r.purseMul??base.adj?.purseMul??1},
   log:copy(e.log),scorer:r.scorer,loser:r.loser,finishRoute:r.route,members};
 }
 const mutationError=(s,id)=>(s.tagBookings?.fixtures||[]).some(c=>c.status==='signed'&&[c.a,c.b].includes(id))?'Cancel or complete this team’s signed tag booking first.':null;
 root.OfficeTagBookings={state,pending,reserved,offers,book,cancel,reconcile,start,settle,mutationError,results,played,week,resultOf};
})(typeof window!=='undefined'?window:globalThis);
