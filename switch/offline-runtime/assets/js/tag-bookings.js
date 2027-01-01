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
 function state(s){
  s.tagBookings??={version:1,nextId:1,fixtures:[],active:null};
  const b=s.tagBookings;
  if(b.version!==1||!Array.isArray(b.fixtures))throw Error('Unsupported tag booking save.');
  b.results??=(s.tagCircuit?.results||[]).filter(r=>r.player).map(compact).slice(0,40);
  for(const r of b.results){ledger(s,r);commentaryOnce(s,r);}
  if(Array.isArray(b.offers)){
   for(const o of b.offers)if(!s.offers.some(x=>x.id===o.id))s.offers.push(asListed(o));
   delete b.offers;
  }
  return b;
 }
 const isTagOffer=o=>o?.format==='tag';
 // A team as the negotiation layers see one wrestler: both partners' average
 // drawing power and professionalism, the lead's style, the better tier, the
 // bigger ego and the longer injury. Rebuilt on every read; nothing is stored.
 const TIER=['Rookie','Lower card','Prospect','Mid-card','Veteran','Rising star','Star'];
 function profile(s,id){
  if(typeof id!=='string'||!id.startsWith('tt-'))return null;
  const t=s?.tagTeams?.teams.find(t=>t.id===id);if(!t)return null;
  const ws=t.members.map(m=>C.worker(s,m)).filter(Boolean);if(!ws.length)return null;
  const avg=k=>Math.round(ws.reduce((n,w)=>n+(Number(w[k])||0),0)/ws.length),max=k=>Math.max(...ws.map(w=>Number(w[k])||0));
  return {id:t.id,name:t.name,short:t.name,team:true,members:t.members.slice(),owner:t.owner,
   heat:avg('heat'),pro:avg('pro'),psych:avg('psych'),ring:avg('ring'),safe:avg('safe'),mic:avg('mic'),morale:avg('morale'),fatigue:avg('fatigue'),
   ego:max('ego'),injury:max('injury'),style:ws[0].style,tactics:ws.length===2?E.teamIdentity(ws,t.tandems):null,tier:ws.map(w=>w.tier).sort((a,b)=>TIER.indexOf(b)-TIER.indexOf(a))[0]};
 }
 // The shape a tag offer has in the shared offer list. Singles fields that name one
 // wrestler are empty; the team, its opponents and the dates carry the offer.
 const asListed=o=>({...o,format:'tag',wid:null,rid:o.b,key:o.id,title:o.title===true?{pid:o.pid,div:'tags'}:o.title||null});
 const results=s=>s.tagBookings?.results||(s.tagCircuit?.results||[]).filter(r=>r.player);
 // Public results are not a play-by-play tape. Keep the two evidence
 // levels separate, dedupe by real match ID, and never inspect a rival's
 // private chemistry, future instructions or attributes for a scouting claim.
 function scout(s,id){
  const t=team(s,id);if(!t)return null;
  const seen=new Map();
  for(const r of [...(s.tagBookings?.results||[]),...(s.tagCircuit?.results||[])])
   if(r.id&&[r.a,r.b].includes(id)&&r.week<=abs(s))seen.set(r.id,r);
  const matches=[...seen.values()].sort((a,b)=>b.week-a.week).slice(0,8);
  const name=wid=>C.worker(s,wid)?.name||wid;
  const observations=matches.map(r=>{
   const side=r.a===id?'w':'f',own=side==='w'?r.aMembers:r.bMembers,other=side==='w'?r.bMembers:r.aMembers;
   const p=r.performance?.sides?.[side],tape=Array.isArray(r.events)?r.events:Array.isArray(r.scoutTape)?r.scoutTape:null;
   const contacts=tape?.filter(e=>e.id==='tag_contact'&&e.side===side&&e.refereeSaw&&own.includes(e.from)&&own.includes(e.to))||[];
   const signature=tape?.filter(e=>e.id==='double_team'&&e.side===side&&e.signature&&e.by?.every(w=>own.includes(w))).map(e=>e.move)||[];
   return {id:r.id,week:r.week,pid:r.pid,opponent:side==='w'?r.bName:r.aName,opponentId:side==='w'?r.b:r.a,result:r.winner==null?'D':r.winner===id?'W':'L',finish:r.finish,stars:Number.isFinite(r.stars)?r.stars:null,detail:!!p,
    pair:r.legalAtBell?{own:r.legalAtBell[side],opponent:r.legalAtBell[side==='w'?'f':'w']}:null,
    scorer:own.includes(r.scorer)?r.scorer:null,fall:own.includes(r.loser)?r.loser:null,stats:p?Object.fromEntries(['tags','hotTags','cutoffsMade','isolations','tandems','saves','refusals','interference','legalInterference'].filter(k=>Number.isFinite(p[k])).map(k=>[k,p[k]])):null,
    contacts:contacts.map(e=>({from:e.from,to:e.to})),signature:[...new Set(signature)],injuries:own.filter(w=>r.condition?.[w]?.injury>0).map(w=>({id:w,name:name(w)}))};
  });
  const detailed=observations.filter(o=>o.detail),total=k=>detailed.reduce((n,o)=>n+(o.stats[k]||0),0);
  const rates=Object.fromEntries(['tags','hotTags','cutoffsMade','isolations','tandems','saves','refusals','interference','legalInterference'].map(k=>{const measured=detailed.filter(o=>Number.isFinite(o.stats[k]));return [k,measured.length?Math.round(total(k)/measured.length*10)/10:null];}));
  const marks=[],note=(kind,text)=>marks.push({kind,text});
  if(detailed.length){
   if(total('tandems'))note('strength',total('tandems')+' witnessed double-team moves across '+detailed.length+' detailed bouts. Keep the legal opponent away from their corner.');
   if(total('hotTags'))note('strength',total('hotTags')+' witnessed hot tags. Maintain isolation rather than chasing the waiting partner.');
   if(total('isolations'))note('opportunity',total('isolations')+' isolation sequences endured. Cutting off their escape has worked before.');
   if(total('refusals'))note('opportunity',total('refusals')+' refused tags recorded. Partnership coordination has broken down under pressure.');
   if(total('interference'))note('risk',total('interference')+' illegal interventions recorded. Watch the apron.');
  }
  const signatures=[...new Set(observations.flatMap(o=>o.signature))];
  const scored=Object.fromEntries(t.members.map(w=>[w,{name:name(w),scored:observations.filter(o=>o.scorer===w).length,took:observations.filter(o=>o.fall===w).length}]));
  const known=observations.filter(o=>o.stars!==null);
  return {id,name:t.name,record:{matches:t.record.matches,wins:t.record.wins,losses:t.record.losses||0,draws:t.record.draws||0},sample:observations.length,detailed:detailed.length,confidence:detailed.length>=4?'Established tape':detailed.length>=2?'Developing tape':detailed.length?'Limited tape':observations.length?'Results only':'Unscouted',average:known.length?Math.round(known.reduce((n,o)=>n+o.stars,0)/known.length*100)/100:null,form:observations.map(o=>o.result).join(' '),rates,marks,signatures,scored,observations};
 }
 // Head-to-head records use actual team results, not the singles rivalry ledger.
 // Player and public archives may contain the same fixture; count it once.
 function rivalryRecord(s,own,rival){
  const matches=new Map();
  for(const r of [...(s.tagCircuit?.results||[]),...results(s)]){
   if(r.id&&r.player&&((r.a===own&&r.b===rival)||(r.a===rival&&r.b===own)))matches.set(r.id,r);
  }
  const rows=[...matches.values()].sort((a,b)=>b.week-a.week);
  return {matches:rows.length,wins:rows.filter(r=>r.winner===own).length,losses:rows.filter(r=>r.winner===rival).length,draws:rows.filter(r=>r.winner==null).length,last:rows[0]||null};
 }
 const played=s=>(s.tagTeams?.teams||[]).filter(t=>t.owner==='player').reduce((n,t)=>n+(t.record.matches||0),0);
 // Commentary lives once, in the archived report (analysis.fin.log), which the
 // match report renders. Archives without an analysis keep their own log.
 const reportLog=r=>Array.isArray(r?.analysis?.fin?.log)&&r.analysis.fin.log.length?r.analysis.fin.log:null;
 function commentaryOnce(s,r){
  if(!reportLog(r))return;
  delete r.log;
  const h=(s.history||[]).find(h=>h.cid===r.id&&h.format==='tag');
  if(h)delete h.log;
 }
 function commentary(s,id){
  const r=results(s).find(r=>r.id===id);
  return reportLog(r)||r?.log||(s.history||[]).find(h=>h.cid===id)?.log||[];
 }
 function compact(r){const {events,...rest}=copy(r);if(Array.isArray(events))rest.scoutTape=events.filter(e=>e.id==='tag_contact'||e.id==='double_team').map(({id,side,from,to,refereeSaw,by,signature,move})=>({id,side,from,to,refereeSaw,by,signature,move}));rest.log=(rest.log||[]).slice(-90);return rest;}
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
  // The territory settles singles and AI tags before the player can accept
  // this week's tag invitations. Use the same date-scoped occupancy as singles.
  const ids=new Set(root.OfficeTerritory?.circuitBusy?.(s,when)||[]);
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
  return t?.status==='active'&&t.members.every(id=>T.stableOf(s,id)===t.owner&&G.opponentReady(s,id,when)&&(!(C.worker(s,id)?.injury)||C.worker(s,id).injury<=when-abs(s))&&!taken.has(id)&&s.roster.find(w=>w.id===id)?.restWeek!==when&&
   !(s.roster.find(w=>w.id===id)?.program?.type==='camp'&&when<abs(s)+s.roster.find(w=>w.id===id).program.left));
 }
 // Tag offers are made in the same weekly round as singles offers (career.js
 // makeOffers), with the same shape of choices: work this week or a date two or
 // three weeks out, rematches and blow-offs from hot team feuds, and title
 // matches. Offers expire like singles offers: this week's at the end of the week,
 // future dates after one week.
 const MAX_OFFERS=6;
 let openingWeek=false;
 function tagPurse(s,o,members){
  // Both wrestlers commit their whole show date. Pay each the comparable
  // singles fee for the actual billing and finish, without a format penalty.
  // Signed fixtures keep their agreed purse; only new/unsigned offers use this.
  return Math.round(members.reduce((n,id)=>n+(G.purse(o,C.worker(s,id))||0),0)/10)*10;
 }
 // The fee for a tag offer as it stands, including any negotiated change.
 const teamFee=(s,o)=>Array.isArray(o.tagProgramme?.beats)?o.tagProgramme.beats.reduce((n,b)=>n+teamFee(s,{...o,...b,tagProgramme:null}),0):tagPurse(s,{pid:o.pid,slot:o.slot,finish:o.finish,boost:o.boost,bump:o.bump},o.aMembers);
 const programmeBeats=o=>Array.isArray(o.tagProgramme?.beats)?o.tagProgramme.beats:null;
 const termsValid=o=>!!D.FINISHES[o.finish]&&!!D.SLOTS[o.slot]&&(!o.stip||!!root.OfficeStips?.tagCompatible(o,o.stip));
 const ruleMinutes=o=>D.SLOTS[o.slot].mins+(o.blowoff||o.tag==='Blow-off'?5:0)+(o.stip==='falls'?5:0);
 // Reuse the booker's existing preference, deterministically. No extra RNG
 // draws, and every stipulation is announced before signature.
 function payoffRule(o,p){const X=root.OfficeStips;if(!X||!o.blowoff)return null;let h=2166136261;for(const ch of String(o.id)+'|tag-stip'){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)%10007<7005?X.preferred(p,o):null;}
 const programmeName=type=>({grudge:'Grudge programme',title:'Championship programme',rematch:'Rematch programme'}[type]||'Tag programme');
 // Durable receipts outlive the rolling fixture/result lists. Legacy P9C
 // fixtures are recovered only from surviving evidence, never fabricated.
 function programmeLedger(s){
  const b=s.tagBookings;if(!b)return [];
  b.programmes??=[];
  for(const c of b.fixtures.filter(c=>c.tagProgramme)){
   const q=c.tagProgramme;let p=b.programmes.find(p=>p.id===q.id);
   if(!p){p={id:q.id,type:q.type,pid:c.pid,a:c.a,b:c.b,aName:c.aName,bName:c.bName,total:q.total,chapters:[],status:'active',legacy:true};b.programmes.push(p);}
   if(!p.chapters.some(x=>x.cid===c.id)){
    const h=s.history?.find(h=>h.cid===c.id);
    p.chapters.push({cid:c.id,step:q.step,week:c.week,slot:c.slot,finish:c.finish,purse:c.purse,title:!!c.title,stip:c.stip||null,minutes:c.minutes,status:c.status,reason:c.reason||null,...(h?{stars:h.stars,honoured:typeof h.contractHonoured==='boolean'?h.contractHonoured:null,outcome:h.outcome||null}: {})});
    p.chapters.sort((a,b)=>a.step-b.step);
   }
  }
  return b.programmes;
 }
 const programmeView=s=>(s.tagBookings?.programmes||[]).map(p=>({...copy(p),name:programmeName(p.type)}));
 const programmeFor=(s,c)=>s.tagBookings?.programmes?.find(p=>p.id===c.tagProgramme?.id);
 const titleProtection=(s,pid,week)=> (s.tagBookings?.fixtures||[]).some(c=>c.pid===pid&&c.status==='signed'&&c.tagProgramme&&c.title&&c.week>=week);
 function programmeClose(s,p,status,reason,{notify=true}={}){
  if(p.status!=='active')return;
  p.status=status;p.reason=reason;p.ended=abs(s);
  if(notify){const promoter=s.promoters.find(x=>x.id===p.pid);G.msgFor(s,{from:(promoter?.voice||'The promoter')+', '+(promoter?.name||'The Office'),subject:programmeName(p.type)+' · '+status,kind:'info',body:[p.aName+' v '+p.bName,reason]});}
 }
 // This runs during G.save reconciliation: update persisted receipts without
 // calling helpers that themselves save. Inbox notices are deferred to week end.
 function cancelChapter(s,c,reason,manager=false){
  c.status='cancelled';c.reason=reason;
  const row=s.negotiationLedger?.find(x=>x.cid===c.id&&x.kind==='signed'&&x.status==='scheduled');
  if(row){row.status=manager?'cancelled':'promoter_cancelled';row.settledAt=abs(s);row.reason=reason;}
  const predictions=s.ringfaxFans?.predictions||[];
  for(const x of predictions)if(x.cid===c.id&&x.status==='open'){x.status='void';x.reason=reason;}
 }
 function advanceProgramme(s,c,h,result,out){
  if(!c.tagProgramme)return;
  programmeLedger(s);const p=programmeFor(s,c),q=p?.chapters.find(q=>q.cid===c.id);
  if(!p||!q||q.status==='complete')return;
  Object.assign(q,{status:'complete',stars:result.stars,honoured:typeof h?.contractHonoured==='boolean'?h.contractHonoured:null,outcome:h?.outcome||null,winner:result.winner||null,titleChanged:!!result.titleChanged});
  const complete=p.chapters.filter(x=>x.status==='complete').length;
  if(h)h.tagProgramme={...c.tagProgramme,chapter:copy(q),completed:complete};
  if(p.status!=='active')return;
  const promoter=s.promoters.find(x=>x.id===p.pid);
  if(q.honoured===false){
   const reason='The agreed finish was not delivered in chapter '+(q.step+1)+'. Remaining dates cancelled; no programme bonus.';
   for(const x of s.tagBookings.fixtures.filter(x=>x.status==='signed'&&x.id!==c.id&&x.tagProgramme?.id===p.id))cancelChapter(s,x,reason);
   programmeClose(s,p,'broken',reason);out.push({text:reason,tone:-1});
  }else if(complete===p.total&&p.chapters.every(x=>x.honoured===true)){
   const trust=promoter?.trust??0,rep=s.rep;
   if(promoter)promoter.trust=clamp(trust+6);s.rep=clamp(rep+3);
   const reason='All '+p.total+' dates and finishes delivered. Promoter trust +'+((promoter?.trust??trust)-trust)+'; reputation +'+(s.rep-rep)+'.';
   programmeClose(s,p,'kept',reason);out.push({text:reason,tone:1});
  }else if(complete===p.total){
   programmeClose(s,p,'incomplete','All retained dates worked, but contract evidence is incomplete. No completion bonus.');
  }else{
   const line='Programme chapter '+(q.step+1)+'/'+p.total+' complete. '+(p.total-complete)+' dates remain.';
   out.push({text:line,tone:0});
   G.msg({from:(promoter?.voice||'The promoter')+', '+(promoter?.name||'The Office'),subject:'Next programme chapter',kind:'info',body:[line,p.aName+' v '+p.bName]});
  }
  if(h){h.tagProgramme.status=p.status;h.tagProgramme.note=p.reason||out.at(-1)?.text||'';}
 }
 const titleClaim=(s,pid)=> (s.tagBookings?.fixtures||[]).some(c=>c.pid===pid&&c.status==='signed'&&c.title);
 const titleValid=(s,o)=>!o.title||[o.a,o.b].includes(C.title(s,o.pid)?.holder);
 function stillValid(s,o){
  const own=team(s,o.a),rival=team(s,o.b);
  return !!own&&!!rival&&own.owner==='player'&&own.status==='active'&&rival.owner!=='player'&&rival.status==='active'&&
   own.members.join('|')===o.aMembers.join('|')&&rival.members.join('|')===o.bMembers.join('|')&&
   !(s.promoters.find(p=>p.id===o.pid)?.blacklist>0)&&termsValid(o)&&(!programmeBeats(o)||programmeBeats(o).every(termsValid))&&titleValid(s,o)&&(!o.title||!titleClaim(s,o.pid))&&
   (!programmeBeats(o)||(!programmeBeats(o).some(b=>b.title)||(!titleClaim(s,o.pid)&&C.title(s,o.pid)?.holder===o.b)))&&
   (o.afterChallenge!=='micTitle'||C.title(s,o.pid)?.holder===o.b);
 }
 // Both teams can still work the date, with every other commitment counted.
 const free=(s,o)=>{
  const dates=programmeBeats(o)?.map(b=>b.week)||[o.week];
  return dates.length>0&&new Set(dates).size===dates.length&&dates.every(when=>Number.isInteger(when)&&when>=abs(s)&&ready(s,team(s,o.a),when,busy(s,when))&&ready(s,team(s,o.b),when,busy(s,when)));
 };
 function programmeAvailability(s,o){return (programmeBeats(o)||[]).map(b=>({week:b.week,teams:offerAvailability(s,{...o,week:b.week,eventAbs:b.week})}));}
 // Explain the same eligibility predicates that make an offer unbookable.
 function offerAvailability(s,o){
  const when=o.week??o.eventAbs,taken=busy(s,when),now=abs(s);
  return [o.a,o.b].map((tid,side)=>{
   const t=team(s,tid),expected=side?o.bMembers:o.aMembers;
   const members=(expected||[]).map(id=>{
    const w=C.worker(s,id),owned=s.roster.find(w=>w.id===id),reasons=[];
    if(!t||T.stableOf(s,id)!==t.owner)reasons.push('No longer with this stable');
    if(w?.injury>when-now)reasons.push('Injured on the show date');
    else if(!G.opponentReady(s,id,when))reasons.push('Not available on the show date');
    if(owned?.restWeek===when)reasons.push('Resting on the show date');
    if(taken.has(id))reasons.push('Already committed on the show date');
    if(owned?.program?.type==='camp'&&when<now+owned.program.left)reasons.push('In training camp');
    if(t?.status!=='active')reasons.push('Partnership not active');
    if(!reasons.length&&!t?.members.includes(id))reasons.push('No longer in this team');
    return {id,name:w?.name||id,reasons};
   });
   const current=!!t&&t.members.join('|')===(expected||[]).join('|')&&(side?t.owner!=='player':t.owner==='player');
   return {id:tid,name:side?o.bName:o.aName,members,ready:current&&ready(s,t,when,taken),reason:current?null:'Team membership or ownership has changed'};
  });
 }

 // Booking advice mirrors the singles offer desk without using a team average
 // to conceal individual risk. Local pay follows the existing purse formula;
 // tag ladder standing is separate and does not imply a fee premium.
 function offerFit(s,o){
  const p=s.promoters.find(p=>p.id===o.pid);if(!p)return null;
  const fin=D.FINISHES[o.finish],rows=C.rank(s,o.pid),ladder=rows.find(r=>r.id===o.a),rival=rows.find(r=>r.id===o.b);
  const feeTerms={pid:o.pid,slot:o.slot,finish:o.finish,boost:o.boost,bump:o.bump};
  const days=(o.eventAbs??o.week)-abs(s);
  const members=(ids,own)=>ids.map(id=>{
   const w=C.worker(s,id),notes=[],add=(kind,tone,text)=>notes.push({kind,tone,text});
   if(!w){add('unknown','bad','Current worker details unavailable.');return {id,name:id,notes};}
   const best=D.STYLE_PLAN[w.style],fit=!!best&&best===p.likes;
   if(best&&D.PLANS[best])add('style',fit?'good':'',fit?p.name+' favours this wrestling style.':'Best suited to '+D.PLANS[best].name+'; promoter prefers '+(D.PLANS[p.likes]?.name||p.likes||'another style')+'.');
   if(Number.isFinite(w.fatigue)&&w.fatigue>=45)add('fatigue','bad','Currently tired (fatigue '+w.fatigue+').'+(days>0?' Condition may change before the show.':''));
   if(w.injury>0)add('injury',w.injury>days?'bad':'','Currently injured; '+(w.injury>days?'not expected to be cleared by the show.':'scheduled recovery is before or on the show date.'));
   if(!own&&Number.isFinite(w.safe)&&w.safe<55)add('safety','bad','Booker assessment: unsafe worker; increased risk to both partners.');
   if(own){
    const appearances=s.territory?.cards?.[o.pid]?.[id]?.matches||0;
    if(appearances)add('local','good','Individual local draw adds '+Math.min(25,appearances*5)+'% to the underlying fee calculation.');
    if(fin?.heat< -3&&w.heat>=60)add('heat','bad','A clean loss risks costing this wrestler heat.');
    const ambition=s.ambitions?.w?.[id]?.kind;
    if(ambition==='title'&&o.title)add('ambition','good','Wants a championship opportunity; this is a tag title match.');
    else if(ambition==='push'&&o.slot==='main')add('ambition','good','Wants a push; this is a main event.');
    else if(ambition==='stage'&&(o.pid==='union'||(o.pid==='crown'&&['feature','main'].includes(o.slot))))add('ambition','good','Wants a bigger stage; this is a television opportunity.');
    else if(ambition==='respect'&&['feature','main'].includes(o.slot))add('ambition','','Wants respect for the work; this slot gives them a chance to deliver a strong match.');
    else if(ambition==='body')add('ambition',o.minutes>15?'bad':'good',o.minutes>15?'Wants a lighter schedule; a long match may not help.':'Wants a lighter schedule; the shorter match may suit.');
    else if(ambition==='rivalry'||ambition==='mentor'){const e=s.ambitions.w[id],opponents=o.bMembers||[],rival=opponents.find(x=>x===e.target||(!e.target&&(e.met?.[x]||0)>0)),pupil=opponents.find(x=>['Rookie','Prospect'].includes(C.worker(s,x)?.careerStage||C.worker(s,x)?.tier));if(ambition==='rivalry'&&rival)add('ambition','good','Facing '+(C.worker(s,rival)?.name||rival)+' advances the rivalry ambition by one encounter.');else if(ambition==='mentor'&&pupil)add('ambition','good','Facing '+(C.worker(s,pupil)?.name||pupil)+' can advance mentoring if the match earns three stars.');else add('ambition','','This booking does not currently meet their '+ambition+' ambition.');}
   }
   return {id,name:w.name,style:w.style,notes,...(own?{feeBasis:G.purse(feeTerms,w),localPremium:Math.min(25,(s.territory?.cards?.[o.pid]?.[id]?.matches||0)*5)}:{})};
  });
  const feud=s.feuds?.[o.a+':'+o.b],heat=feud&&!feud.closed?Math.max(0,Number(feud.heat)||0):0;
  return {preference:D.PLANS[p.likes]?.name||p.likes||'Not specified',own:members(o.aMembers||[],true),rival:members(o.bMembers||[],false),ladder:ladder?{position:ladder.position,slot:ladder.slot,matches:ladder.matches}:null,rivalLadder:rival?{position:rival.position,slot:rival.slot}:null,feudHeat:heat,fee:teamFee(s,o),finish:o.finish,slot:o.slot};
 }

 // Read-only current-week availability uses the same calendar and conflict checks.
 function teamAvailability(s,id,when=abs(s)){
  const t=team(s,id);if(!t)return null;
  const taken=busy(s,when);
  return {ready:ready(s,t,when,taken),members:t.members.map(id=>{
   const w=C.worker(s,id),owned=s.roster.find(w=>w.id===id),reasons=[];
   if(T.stableOf(s,id)!==t.owner)reasons.push('No longer with this stable');
   if(w?.injury>when-abs(s))reasons.push('Injured');
   else if(!G.opponentReady(s,id,when))reasons.push('Unavailable');
   if(owned?.restWeek===when)reasons.push('Resting on the show date');
    if(taken.has(id))reasons.push('Already committed');
   if(owned?.program?.type==='camp'&&when<abs(s)+owned.program.left)reasons.push('In training camp');
   if(t.status!=='active')reasons.push('Partnership on hold or ended');
   return {id,name:w?.name||id,reasons};
  })};
 }
 function makeOffer(s,b,own,pid,delay,rand,{rival:forced=null,slot:forcedSlot=null,tag=null,title=false,finish:forcedFinish=null,boost=1,tournament=null}={}){
  const now=abs(s),when=now+delay,taken=busy(s,when),p=s.promoters.find(p=>p.id===pid);
  if(!p||p.blacklist>0||G.eligible&&!G.eligible(p)||!ready(s,own,when,taken))return null;
  const rows=C.rank(s,pid),row=rows.find(r=>r.id===own.id);if(!row)return null;
  let rival=forced?rows.find(r=>r.id===forced):null;
  if(forced&&!rival)return null;
  if(!rival){
   // Teams near yours on the ladder, leaving out your last two opponents when there is
   // anyone else: rematches come through a team feud, not the ordinary offers.
   const recent=(s.tagBookings?.fixtures||[]).filter(c=>c.a===own.id&&c.status!=='cancelled').sort((x,y)=>y.week-x.week).slice(0,2).map(c=>c.b);
   const near=rows.filter(r=>!r.owned&&!r.champion&&ready(s,team(s,r.id),when,taken))
    .sort((a,b)=>Math.abs(a.score-row.score)-Math.abs(b.score-row.score)||a.id.localeCompare(b.id));
   const fresh=near.filter(r=>!recent.includes(r.id)),options=(fresh.length?fresh:near).slice(0,3);
   rival=options.length?options[Math.floor(rand()*options.length)%options.length]:null;
  }
  if(!rival||!ready(s,team(s,rival.id),when,taken))return null;
  // The singles booker's rule: trust and reputation decide whether you are booked to win.
  const pw=.28+p.trust/300+s.rep/400;
  const finish=forcedFinish||(rand()<pw?(rand()<.55?'win_clean':'win_dirty'):(rand()<.5?'lose_protected':'lose_clean'));
  const slot=forcedSlot||row.slot,opp=team(s,rival.id);
  // The winner follows the finish when the offer is signed, so a negotiated or
  // promoter-changed finish can never disagree with it.
  const offer=asListed({id:'tag-offer-'+(b.nextOffer=(b.nextOffer||0)+1),pid,eventAbs:when,expiresAbs:now+(delay?1:0),week:when,
   a:own.id,b:opp.id,aName:own.name,bName:opp.name,aMembers:own.members.slice(),bMembers:opp.members.slice(),
   participants:[...own.members,...opp.members],finish,title:title?{pid,div:'tags'}:null,tag,blowoff:tag==='Blow-off',
   minutes:D.SLOTS[slot].mins+(tag==='Blow-off'?5:0),slot,boost,haggled:false,seed:Math.floor(rand()*4294967296)>>>0,...(tournament?{tournament}:{})});
  const stip=payoffRule(offer,p);if(stip){offer.stip=stip;offer.minutes=ruleMinutes(offer);}return offer;
 }
 // Programmes are fixed, signed packages. Each chapter is a real tag
 // contract with its own date, purse, finish and seed; only the payoff may
 // put the belts on the line. No claims are made by unsigned invitations.
 function makeProgramme(s,ownId,pid,rivalId,type,rand=G.rand){
  const own=team(s,ownId),rival=team(s,rivalId),p=s.promoters.find(x=>x.id===pid),now=abs(s),b=state(s);
  if(!own||own.owner!=='player'||own.status!=='active'||!rival||rival.owner==='player'||rival.status!=='active'||!p||p.blacklist>0||G.eligible&&!G.eligible(p))return null;
  if(!['grudge','title','rematch'].includes(type))return null;
  const rows=C.rank(s,pid),row=rows.find(x=>x.id===ownId),op=rows.find(x=>x.id===rivalId),fd=s.feuds?.[ownId+':'+rivalId];
  if(!row||!op||own.record.matches<3)return null;
  if(type==='title'&&(row.position>3||C.title(s,pid)?.holder!==rivalId||titleClaim(s,pid)))return null;
  if(type==='grudge'&&(!fd||fd.closed||fd.heat<65||fd.matches<2))return null;
  if(type==='rematch'&&(!fd||fd.closed||fd.matches<1||fd.heat<35))return null;
  if(s.offers.some(o=>isTagOffer(o)&&o.a===ownId&&programmeBeats(o))||
     b.fixtures.some(c=>c.status==='signed'&&c.tagProgramme&&c.a===ownId))return null;
  // Keep clear weeks between chapters. Search a bounded horizon and honour
  // the same calendar and recovery checks used for ordinary bookings.
  const dates=[];for(let when=now+1;when<=now+7&&dates.length<3;when++){
   if(dates.length&&when<dates.at(-1)+2)continue;
   const taken=busy(s,when);
   if(ready(s,own,when,taken)&&ready(s,rival,when,taken))dates.push(when);
  }
  const total=type==='rematch'?2:3;if(dates.length<total)return null;
  const first=makeOffer(s,b,own,pid,dates[0]-now,rand,{rival:rivalId,tag:'Tag programme',slot:row.slot,finish:'lose_protected'});
  if(!first)return null;
  const payoffWin=rand()<.28+p.trust/300+s.rep/400,beats=dates.slice(0,total).map((week,i)=>{
   const last=i===total-1,title=last&&type==='title',blowoff=last&&type==='grudge',slot=last&&type!=='rematch'?'main':row.slot;
   return {week,eventAbs:week,slot,finish:last?(payoffWin?'win_clean':'lose_clean'):i===0?'lose_protected':'win_dirty',title:title?{pid,div:'tags'}:null,blowoff,tag:title?'Title match':blowoff?'Blow-off':'Tag programme',boost:title?1.5:blowoff?1.4:1,minutes:D.SLOTS[slot].mins+(blowoff?5:0),seed:i===0?first.seed:Math.floor(rand()*4294967296)>>>0};
  });
  const payoff=beats.at(-1),stip=payoffRule({...payoff,id:first.id},p);if(stip){payoff.stip=stip;payoff.minutes=ruleMinutes(payoff);}
  return {...first,...beats[0],tag:'Tag programme',tagProgramme:{id:'tp-'+first.id,type,beats},expiresAbs:now+1};
 }
 // A public call is still an offer. Use the normal promoter, ladder and date checks.
 function rematchRequest(s,c,speaker=null){return publicRequest(s,c,'micRematch',speaker).line;}
 // Public challenges use the same ladder, date and promoter rules as ordinary offers.
 function challengeTargets(s,c){
  const own=team(s,c.a),rows=C.rank(s,c.pid),row=rows.find(r=>r.id===c.a),held=C.title(s,c.pid);
  if(!own||own.status!=='active'||!row)return [];
  const eligible=r=>r&&!r.owned&&r.id!==c.a&&team(s,r.id)?.status==='active';
  const options=[];
  const champion=rows.find(r=>r.id===held?.holder);
  if(eligible(champion)&&row.position<=3&&own.record.matches>=3){
   const name=team(s,champion.id).name;
   options.push({id:'micTitle',target:champion.id,label:'Demand a title shot',hint:'Call out '+name+', the current champions.',speech:'We want '+name+' and we want those belts on the line.',report:'called out '+name+' for a tag title match',tag:'Title match',title:true,slot:'main'});
  }
  for(const r of rows.filter(r=>eligible(r)&&!r.champion&&r.id!==c.b&&Math.abs(r.position-row.position)<=2).slice(0,2)){
   const name=team(s,r.id).name;
   options.push({id:'micCall:'+r.id,target:r.id,label:'Call out '+name,hint:'Challenge a nearby team on the ladder.',speech:'Next time, we want '+name+' across that ring.',report:'challenged '+name+' to a tag match',tag:'Call-out'});
  }
  const better=D.SLOT_ORDER[Math.max(D.SLOT_ORDER.indexOf(row.slot),D.SLOT_ORDER.indexOf(c.slot))+1];
  const result=s.tagCircuit?.results?.find(r=>r.id===c.id);
  if(better&&eligible(rows.find(r=>r.id===c.b))&&Number(result?.stars)>=3)
   options.push({id:'micSlot',target:c.b,label:'Ask for a better card slot',hint:'Ask the promoter for '+D.SLOTS[better].name+' billing next time.',speech:'We have earned a better spot on this card. Give us a chance to prove it.',report:'asked for a higher card slot against '+c.bName,tag:'Call-out',slot:better});
  return options;
 }
 // Keep crowd acceptance separate from actual promoter availability.
 // Existing signed dates and live offers cannot be silently overwritten.
 function publicRequest(s,c,id,speaker=null){
  const q=id==='micRematch'?{id,target:c.b,tag:'Rematch'}:challengeTargets(s,c).find(q=>q.id===id);
  const reply=(status,line,o=null)=>({status,line,target:q?.target||null,requestedSlot:q?.slot||null,offerId:o?.id||null,offeredSlot:o?.slot||null});
  if(!q)return reply('unavailable','That challenge is no longer available.');
  const own=team(s,c.a),rival=team(s,q.target);
  if(!own||own.owner!=='player'||own.status!=='active'||!rival||rival.owner==='player'||rival.status!=='active'||!C.rank(s,c.pid).some(row=>row.id===q.target))
   return reply('unavailable','The promoter cannot arrange that match with the current teams.');
  const same=o=>o.a===c.a&&o.b===q.target&&o.pid===c.pid;
  const adequate=o=>!programmeBeats(o)&&(!q.title||o.title)&&(!q.slot||D.SLOT_ORDER.indexOf(o.slot)>=D.SLOT_ORDER.indexOf(q.slot));
  const signed=(s.tagBookings?.fixtures||[]).filter(o=>same(o)&&o.status==='signed'&&o.week>=abs(s));
  if(signed.length){
   const match=signed.find(adequate);
   return match?reply('signed','A suitable match is already signed.',match):reply('unavailable','A match is already signed, but it does not meet this demand. The signed terms remain unchanged.');
  }
  const existing=offers(s,c.a).filter(same);
  const adequateOffer=existing.find(adequate);
  if(adequateOffer){
   const offer=s.offers.find(o=>o.id===adequateOffer.id);
   if(offer&&!offer.afterChallenge){offer.afterMatch=c.id;offer.afterChallenge=id;if(c.aMembers.includes(speaker))offer.afterSpeaker=speaker;}
   return reply('existing','A suitable offer is already on the desk.',offer||adequateOffer);
  }
  // An unsigned ordinary offer can be replaced by a better-slot offer
  // on the same available date. Keep title/negotiated/special offers intact.
  if(['micSlot','micTitle'].includes(id)&&existing.length){
   const old=existing.find(o=>!o.title&&!o.haggled&&!o.tournament&&!o.blowoff&&!o.afterChallenge&&!programmeBeats(o));
   if(old){
    const offer=s.offers.find(o=>o.id===old.id);
    if(offer){Object.assign(offer,{slot:q.slot,minutes:D.SLOTS[q.slot].mins,afterMatch:c.id,afterChallenge:id,...(q.title?{title:{pid:c.pid,div:'tags'},tag:q.tag,boost:1.5}:{})});
     if(c.aMembers.includes(speaker))offer.afterSpeaker=speaker;
     return reply('upgraded',q.title?'The promoter put the belts on the unsigned offer.':'The promoter improved the unsigned offer to '+D.SLOTS[q.slot].name+'.',offer);}
   }
   return reply('unavailable','The existing offer cannot be upgraded without reopening its terms.');
  }
  if(existing.length)return reply('unavailable','An existing offer does not meet the demand; its terms remain unchanged.');
  if(s.offers.filter(isTagOffer).length>=MAX_OFFERS)return reply('unavailable','The promoter has no room for another offer.');
  for(const delay of [1,2,3]){
   const offer=makeOffer(s,state(s),own,c.pid,delay,G.rand,{rival:q.target,slot:q.slot,tag:q.tag,title:!!q.title,boost:q.title?1.5:1.15});
   if(offer){offer.afterMatch=c.id;offer.afterChallenge=id;if(c.aMembers.includes(speaker))offer.afterSpeaker=speaker;s.offers.push(offer);
    return reply('offered','The promoter sent '+(q.title?'a title match':q.slot?'a '+D.SLOTS[q.slot].name.toLowerCase()+' match':'a match')+' offer for '+offer.aName+' and '+offer.bName+'.',offer);}
  }
  return reply('unavailable','The promoter could not find a date for all four wrestlers.');
 }
 function challengeRequest(s,c,id,speaker=null){return publicRequest(s,c,id,speaker).line;}
 function makeOffers(s,rand=G.rand,{only=null}={}){
  if(!s?.tagTeams||!s.tagCircuit)return;
  const b=state(s),now=abs(s);
  // The circuit books its own tag matches when the week opens (territory evolve). Offers
  // made before that could name a team the circuit then books elsewhere that same week,
  // leaving an offer nobody can sign; the endWeek hook below makes them afterwards.
  if(openingWeek)return;
  // A public challenge is issued just before Finish Show. If the next
  // week's circuit has filled its date, preserve the still-valid offer
  // and its agreed terms on the next available date rather than silently
  // replacing it with an unrelated booking. Never override a signed card.
  for(const o of s.offers.filter(o=>isTagOffer(o)&&o.afterMatch&&!programmeBeats(o)&&o.expiresAbs>=now&&stillValid(s,o)&&o.eventAbs>=now&&!free(s,o))){
   for(let when=Math.max(now+1,o.eventAbs+1);when<=now+3;when++){
    const moved={...o,week:when,eventAbs:when};
    if(free(s,moved)){Object.assign(o,{week:when,eventAbs:when});break;}
   }
  }
  s.offers=s.offers.filter(o=>!isTagOffer(o)||o.eventAbs>=now&&o.expiresAbs>=now&&stillValid(s,o)&&free(s,o));
  const mine=()=>s.offers.filter(isTagOffer);
  const open=(id,pid,kind)=>mine().some(o=>o.a===id&&(!pid||o.pid===pid)&&(!kind||o.tag===kind));
  const add=o=>{if(o&&!mine().some(x=>x.a===o.a&&x.b===o.b&&x.eventAbs===o.eventAbs&&!!programmeBeats(x)===!!programmeBeats(o)))s.offers.push(o);};
  for(const own of s.tagTeams.teams.filter(t=>t.owner==='player'&&t.status==='active'&&(!only||t.id===only))){
   // A launch tournament place: the promoter books it, and decides who goes through.
   for(const q of C.tournamentFor?.(s,own.id)||[]){
    if(q.week<now||mine().some(o=>o.tournament&&o.tournament.pid===q.pid&&o.tournament.round===q.round&&o.a===own.id))continue;
    if((s.tagBookings?.fixtures||[]).some(c=>c.status!=='cancelled'&&c.tournament?.pid===q.pid&&c.tournament.round===q.round&&c.a===own.id))continue;
    const p=s.promoters.find(x=>x.id===q.pid),keep=rand()<.35+p.trust/300;
    add(makeOffer(s,b,own,q.pid,q.week-now,rand,{rival:q.rival,slot:q.round==='final'?'main':'feature',tag:q.label,boost:q.round==='final'?1.5:1.25,
     finish:keep?(rand()<.7?'win_clean':'win_dirty'):'lose_clean',tournament:{pid:q.pid,round:q.round,slot:q.slot}}));
   }
   for(const pid of C.PROMOTIONS){
    const row=C.rank(s,pid).find(r=>r.id===own.id),held=C.title(s,pid);
    // Championship offers first, as with singles title offers.
    if(row&&held&&!open(own.id,pid,'Title defence')&&!open(own.id,pid,'Title match')){
     const p=s.promoters.find(p=>p.id===pid);
     if(held.holder===own.id){
      const contender=C.rank(s,pid).find(r=>!r.owned&&!r.champion&&ready(s,team(s,r.id),now+1,busy(s,now+1)));
      const keep=rand()<.55+p.trust/300;
      if(contender)add(makeOffer(s,b,own,pid,1,rand,{rival:contender.id,slot:'main',tag:'Title defence',title:true,boost:1.5,
       finish:keep?(rand()<.6?'win_clean':'win_dirty'):'lose_clean'}));
     }else if(row.position<=3&&own.record.matches>=3){
      const keep=rand()<.3+p.trust/300;
      add(makeOffer(s,b,own,pid,1,rand,{rival:held.holder,slot:'main',tag:'Title match',title:true,boost:1.5,
       finish:keep?'win_clean':(rand()<.5?'lose_protected':'lose_clean')}));
     }
    }
    if(!mine().some(o=>o.a===own.id&&o.pid===pid&&o.eventAbs===now)&&rand()<.55)add(makeOffer(s,b,own,pid,0,rand));
    if(rand()<.35)add(makeOffer(s,b,own,pid,2+Math.floor(rand()*2),rand));
   }
   // A programme is an alternative to ordinary dates, not an automatic booking.
   if(own.record.matches>=3&&!mine().some(o=>programmeBeats(o))&&!b.fixtures.some(c=>c.a===own.id&&c.status==='signed'&&c.tagProgramme)){
    for(const pid of C.PROMOTIONS){
     const held=C.title(s,pid),row=C.rank(s,pid).find(r=>r.id===own.id);
     if(held&&held.holder!==own.id&&row?.position<=3){const o=makeProgramme(s,own.id,pid,held.holder,'title',rand);if(o){add(o);break;}}
     const fd=Object.values(s.feuds||{}).find(f=>f.format==='tag'&&f.wid===own.id&&!f.closed&&f.heat>=35);
     if(fd){const o=makeProgramme(s,own.id,pid,fd.rid,fd.heat>=65&&fd.matches>=2?'grudge':'rematch',rand);if(o){add(o);break;}}
    }
   }
   // Team feuds bring rematches and blow-offs, as a singles feud does.
   for(const fd of Object.values(s.feuds||{}).filter(f=>f.format==='tag'&&f.wid===own.id&&!f.closed)){
    const rival=team(s,fd.rid),pid=C.PROMOTIONS.find(id=>C.rank(s,id).some(r=>r.id===own.id)&&C.rank(s,id).some(r=>r.id===fd.rid));
    if(!rival||rival.status!=='active'||!pid||open(own.id,null,'Rematch')||open(own.id,null,'Blow-off'))continue;
    // Rival teams work most weeks, so take the first date both teams are free.
    const first=(delays,opts)=>{for(const d of delays){const o=makeOffer(s,b,own,pid,d,rand,opts);if(o)return o;}return null;};
    if(fd.heat>=70&&fd.matches>=2)add(first([2,3],{rival:rival.id,slot:'main',tag:'Blow-off',boost:1.4,finish:rand()<.55?'win_clean':'lose_clean'}));
    else if(fd.heat>=40&&rand()<.6){const row=C.rank(s,pid).find(r=>r.id===own.id);
     add(first([1,2,3],{rival:rival.id,slot:D.SLOT_ORDER[Math.min(3,D.SLOT_ORDER.indexOf(row?.slot||'mid')+1)],tag:'Rematch',boost:1.15}));}
   }
  }
  // P12B: a future offer at a promotion must not prevent an otherwise
  // available team earning its wages this week. Like singles, fill a hole
  // in the immediate offer desk, not the signed card. Never invent a rival
  // or displace an existing circuit match, injury, camp or reservation.
  const current=o=>o.eventAbs===now&&(!programmeBeats(o)||programmeBeats(o).some(q=>q.week===now));
  const owned=s.tagTeams.teams.filter(t=>t.owner==='player'&&t.status==='active');
  for(const own of owned.filter(t=>!only||t.id===only)){
   if(mine().some(o=>o.a===own.id&&current(o))||!ready(s,own,now,busy(s,now)))continue;
   // Rotate promoter preference each week; try each at most once.
   const pids=C.PROMOTIONS.slice(),offset=(now-1)%pids.length;
   for(const pid of [...pids.slice(offset),...pids.slice(0,offset)]){
    const o=makeOffer(s,b,own,pid,0,rand);
    if(o){add(o);break;}
   }
  }
  // Keep the established six-offer cap and priority for public challenges
  // and programmes. Give each team one current choice before surplus
  // ordinary alternatives, so the fallback survives the ordinary cap.
  const sorted=mine().sort((x,y)=>Number(!!y.afterMatch)-Number(!!x.afterMatch)||Number(!!programmeBeats(y))-Number(!!programmeBeats(x))||x.expiresAbs-y.expiresAbs||x.eventAbs-y.eventAbs);
  const protectedOffers=sorted.filter(o=>o.afterMatch||programmeBeats(o)||o.title||o.tournament||o.talk);
  const priority=protectedOffers.slice(),covered=new Set(priority.filter(current).map(o=>o.a));
  for(const o of sorted)if(current(o)&&!covered.has(o.a)){priority.push(o);covered.add(o.a);}
  const keep=new Set([...new Set([...priority,...sorted])].slice(0,MAX_OFFERS).map(o=>o.id));
  s.offers=s.offers.filter(o=>!isTagOffer(o)||keep.has(o.id));
 }
 // Your team's tag offers that can be signed now, with the fee as it stands.
 function offers(s,id){
  const now=abs(s);
  return (s.offers||[]).filter(o=>isTagOffer(o)&&(!id||o.a===id)&&o.eventAbs>=now&&o.expiresAbs>=now&&stillValid(s,o)&&free(s,o))
   .map(o=>({...o,purse:teamFee(s,o)}));
 }
 // Who can take a tag offer: the team's two members, while the date still works.
 function candidates(s,o){
  if(!isTagOffer(o)||o.eventAbs<abs(s)||o.expiresAbs<abs(s)||!stillValid(s,o)||!free(s,o))return [];
  return s.roster.filter(w=>o.aMembers.includes(w.id));
 }
 function book(s,key){
  const offer=offers(s).find(o=>o.key===key||o.id===key);
  if(!offer)return {error:'This tag date is no longer available. Check all four wrestlers’ commitments.'};
  if(programmeBeats(offer)){
   const commit=()=>{
    const b=state(s),prog=offer.tagProgramme,bookings=prog.beats.map((beat,step)=>{
     const c={...copy(offer),...copy(beat),id:'player-tag-'+b.nextId++,status:'signed',format:'tag',tagProgramme:{id:prog.id,type:prog.type,step,total:prog.beats.length},winner:D.FINISHES[beat.finish]?.win?offer.a:offer.b,purse:teamFee(s,{...offer,...beat,tagProgramme:null})};
     delete c.talk;delete c.key;c.stip=beat.stip||null;c.minutes=ruleMinutes(c);b.fixtures.push(c);return c;
    });
    programmeLedger(s);const receipt=programmeFor(s,bookings[0]);receipt.legacy=false;receipt.signed=abs(s);
    s.offers=s.offers.filter(o=>o.id!==offer.id);
    if(offer.pid==='union')s.goals.union=true;
    for(const c of bookings){root.OfficeNegotiationCareer?.tagSigned({...offer,talk:null},c);root.OfficeRingfax?.publishTagPrediction?.(s,c);}
    G.msg({from:'The Office',subject:'Tag programme signed',kind:'info',body:[offer.aName+' v '+offer.bName,bookings.length+' dates signed. All four wrestlers reserved.',...bookings.map(c=>'Week '+c.week+': '+D.SLOTS[c.slot].name+' · '+D.FINISHES[c.finish].name+(c.stip?' · '+root.OfficeStips.name(c.stip):'')+' · '+G.money(c.purse))]});
    return {booking:bookings[0],bookings};
   };
   return s===G.S?G.atomicSettlement(commit):commit();
  }
  const b=state(s),c={...copy(offer),id:'player-tag-'+b.nextId++,status:'signed',format:'tag',
   winner:D.FINISHES[offer.finish]?.win?offer.a:offer.b,purse:teamFee(s,offer)};
  delete c.talk;delete c.key;
  c.minutes=ruleMinutes(c);
  s.offers=s.offers.filter(o=>o.id!==offer.id);
  if(offer.pid==='union')s.goals.union=true;
  b.fixtures.push(c);
  // Kept or broken, a tag deal goes on the promoter's record like a singles one.
  root.OfficeNegotiationCareer?.tagSigned(offer,c);
  root.OfficeRingfax?.publishTagPrediction?.(s,c);
  G.save();return {booking:c};
 }
 // Mark all dates in a withdrawn programme before saving: no duplicate
 // charges, recursive save calls or duplicate inbox notices on reconciliation.
 function cancelDates(s,c,reason,{cost=0,manager=false,manual=false}={}){
  const b=state(s),group=c.tagProgramme?b.fixtures.filter(x=>x.status==='signed'&&x.tagProgramme?.id===c.tagProgramme.id):[c];
  const dates=group.filter(x=>x.status==='signed'&&x.id!==b.active?.cid);
  if(!dates.length)return {error:'That tag booking is no longer active.'};
  programmeLedger(s);
  for(const x of dates)cancelChapter(s,x,x===c||manual?reason:'Another programme chapter became unavailable',manager);
  const p=s.promoters.find(p=>p.id===c.pid),before=p?.trust??0;
  if(p)p.trust=clamp(before-cost);
  const charged=before-(p?.trust??before),trust=cost?'Promoter trust −'+charged+'.':'No promoter trust penalty.';
  const receipt=programmeFor(s,c);
  if(receipt){
   for(const q of receipt.chapters){const x=dates.find(x=>x.id===q.cid);if(x){q.status='cancelled';q.reason=x.reason;}}
   programmeClose(s,receipt,manual?'walked':'collapsed',reason+'. Remaining dates released; no completion bonus. '+trust,{notify:false});delete receipt.noticePending;
  }
  G.msgFor(s,{from:'Your road agent',subject:receipt?'Tag programme cancelled':'Tag booking cancelled',kind:'info',body:[c.aName+' v '+c.bName+' · '+(p?.name||'Promoter')+' · week '+c.week,reason+'. '+trust,...(dates.length>1?[dates.length+' signed dates released.']:[])]});
  return {booking:c,trustCost:charged,cancelled:dates.length};
 }
 function cancel(s,id){
  const b=state(s),c=b.fixtures.find(c=>c.id===id&&c.status==='signed');
  if(!c)return {error:'That tag booking is no longer active.'};
  const group=c.tagProgramme?b.fixtures.filter(x=>x.status==='signed'&&x.tagProgramme?.id===c.tagProgramme.id):[c];
  if(group.some(x=>b.active?.cid===x.id))return {error:'Finish the active match before withdrawing.'};
  const result=cancelDates(s,c,'Withdrawn by the manager',{cost:c.tagProgramme?15:6,manager:true,manual:true});
  G.save();return result;
 }
 function cancelForWorker(s,id,{when=null,reason='A wrestler left the stable',playerCaused=s?.roster?.some(w=>w.id===id)}={}){
  if(!s?.tagBookings)return 0;
  let count=0;
  for(const c of s.tagBookings.fixtures.filter(c=>c.status==='signed'&&c.participants.includes(id)&&(when===null||c.week===when))){
   if(c.status!=='signed'||s.tagBookings.active?.cid===c.id)continue;
   count+=cancelDates(s,c,reason,{cost:playerCaused?6:0,manager:!!playerCaused}).cancelled||0;
  }
  return count;
 }
 function reconcile(s){
  if(!s?.tagBookings)return;
  const b=state(s);programmeLedger(s);
  for(const c of b.fixtures.filter(c=>c.status==='signed')){
   if(c.status!=='signed')continue;
   const a=team(s,c.a),z=team(s,c.b);
   const ownValid=a&&a.owner==='player'&&a.status==='active'&&a.members.join('|')===c.aMembers.join('|')&&c.aMembers.every(id=>T.stableOf(s,id)==='player');
   const rivalValid=z&&z.owner!=='player'&&z.status==='active'&&z.members.join('|')===c.bMembers.join('|')&&c.bMembers.every(id=>T.stableOf(s,id)===z.owner);
   if(b.active?.cid===c.id&&ownValid&&rivalValid)continue;
   const taken=busy(s,c.week,c.id),ownReady=ownValid&&ready(s,a,c.week,taken),rivalReady=rivalValid&&ready(s,z,c.week,taken);
   let reason=null,cost=0,manager=false;
   if(!termsValid(c))reason='Contract rules are incompatible';
   else if(!ownValid){reason='Your partnership is no longer available';cost=6;manager=true;}
   else if(!rivalValid||!rivalReady)reason='The opposing partnership or a rival participant is unavailable';
   else if(!titleValid(s,c))reason='The championship holder changed before the booked match';
   else if(!ownReady||c.week<abs(s)){
    const resting=c.aMembers.some(id=>s.roster.find(w=>w.id===id)?.restWeek===c.week);
    reason=resting?'One of your wrestlers is resting on the show date':c.week<abs(s)?'Your signed show date was missed':'One of your wrestlers cannot fulfil the booking';
    cost=resting?6:4;manager=true;
   }
   if(reason){
    if(b.active?.cid===c.id)b.active=null;
    cancelDates(s,c,reason,{cost,manager});
   }
  }
  const broken=new Set(b.fixtures.filter(c=>c.status==='cancelled'&&c.tagProgramme).map(c=>c.tagProgramme.id));
  for(const c of b.fixtures.filter(c=>c.status==='signed'&&c.tagProgramme&&broken.has(c.tagProgramme.id)&&b.active?.cid!==c.id)){
   if(c.status==='signed')cancelDates(s,c,'Another programme chapter became unavailable');
  }
  for(const p of b.programmes||[]){
   for(const q of p.chapters){const c=b.fixtures.find(c=>c.id===q.cid);if(c?.status==='cancelled'&&q.status!=='complete'){q.status='cancelled';q.reason=c.reason||null;}}
   if(p.status==='active'&&p.chapters.some(q=>q.status==='cancelled')){
    const manager=p.chapters.some(q=>q.reason==='Withdrawn by the manager');
    programmeClose(s,p,manager?'walked':'collapsed',manager?'Manager withdrew from the programme.':(p.chapters.find(q=>q.reason&&q.reason!=='Another programme chapter became unavailable')?.reason||'A programme date was lost.')+'. Remaining dates released; no completion bonus.',{notify:false});p.noticePending=!manager;
   }else if(p.status==='active'&&p.legacy&&p.chapters.length===p.total&&p.chapters.every(q=>q.status==='complete')){
    programmeClose(s,p,'recorded','Recovered completed dates from an earlier save; no retrospective rewards.',{notify:false});
   }
  }
  b.programmes=(b.programmes||[]).filter((p,i,a)=>p.status==='active'||a.slice(i+1).filter(q=>q.status!=='active').length<30);
  b.fixtures=b.fixtures.filter(c=>c.status==='signed'||c.week>=abs(s)-16);
  if(b.resume&&(b.resume.week!==abs(s)||!b.fixtures.some(c=>c.id===b.resume.cid&&c.status!=='cancelled')))delete b.resume;
 }
 // The team meeting before the bell: the same engine plan a singles meeting agrees
 // (game plan, leash, talk) plus who starts, how often to tag and who finishes.
 // Wrestlers have a say: a big ego will not take the fall or sit out the start
 // quietly. Insisting costs morale and cooperation in the match.
 const TAG_STYLES=['quick','normal','long'];
 function cornerOptions(s,c){
  const bond=(a,b)=>s.bonds?.pairs?.[[a,b].sort().join('|')]?.score||0;
  return s.roster.filter(x=>!c.aMembers.includes(x.id)&&!G.bookedAt(x.id,c.week)&&!G.inCamp?.(x)).map(x=>{
   const fall=c.aMembers.find(m=>bond(m,x.id)<=-35);
   return {id:x.id,name:x.name,short:x.short,heat:x.heat,refuse:fall?x.short+' will not stand in '+(G.W(fall)?.short||fall)+'’s corner.':null};
  });
 }
 // The rival manager's plan for their team: the same choices you make in your team meeting,
 // set by how that manager works. Their better worker starts; when they are booked to win,
 // their best-known member goes for the finish.
 const RIVAL_STYLE={iron:{tags:'long',dirty:true,word:'long stints, and they will cut corners'},coastal:{tags:'normal',dirty:false,word:'a steady, story-led rhythm'},
  northern:{tags:'long',dirty:false,word:'long technical stints'},eastbank:{tags:'quick',dirty:false,word:'quick tags to keep their young team fresh'},
  meridian:{tags:'quick',dirty:false,word:'quick tags and big moments'},redwood:{tags:'normal',dirty:true,word:'whatever wins, including cutting corners'}};
 function rivalPlan(s,c){
  const t=team(s,c.b),style=RIVAL_STYLE[t?.owner]||{tags:'normal',dirty:false,word:'their own rhythm'};
  const ws=c.bMembers.map(id=>C.worker(s,id)).filter(Boolean),by=k=>ws.slice().sort((x,y)=>(y[k]||0)-(x[k]||0)||x.id.localeCompare(y.id));
  const theyWin=!D.FINISHES[c.finish]?.win,identity=ws.length===2?E.teamIdentity(ws,t?.tandems):null;
  return {tags:identity?.rhythm||style.tags,identity,dirty:style.dirty,starter:by('ring')[0]?.id||c.bMembers[0],finisher:theyWin?by('heat')[0]?.id||null:null,
   manager:s.territory?.teams.find(x=>x.id===t?.owner)?.manager||'Their manager',word:identity?identity.name.toLowerCase()+' — '+({quick:'quick rotations',normal:'balanced stints',long:'long stints'}[identity.rhythm])+(style.dirty?', and willing to cut corners':''):style.word};
 }
 function planFor(s,id){
  const c=(s.tagBookings?.fixtures||[]).find(c=>c.id===id&&c.status==='signed');if(!c)return null;
  const members=c.aMembers.map(m=>G.W(m)).filter(Boolean),base=G.defaultPlan(members);
  return {fixture:c,members,rivals:c.bMembers.map(id=>C.worker(s,id)).filter(Boolean),base,freeLeash:base.leash==='free',winning:!!D.FINISHES[c.finish]?.win,
   finishOptions:E.finishOptions(c.finish,members,c.bMembers.map(id=>C.worker(s,id)).filter(Boolean),{stip:c.stip}),games:Object.keys(D.PLANS),layouts:Object.keys(E.LAYOUTS),styles:TAG_STYLES.slice(),identity:E.teamIdentity(members,team(s,c.a)?.tandems),calledOptions:E.calledOptions(members,c.bMembers.map(id=>C.worker(s,id)).filter(Boolean)),current:c.plan||null,corners:cornerOptions(s,c),rival:rivalPlan(s,c),oppositionScout:scout(s,c.b),
   entrances:root.OfficeRoom?.daftFor?members.map(w=>({id:w.id,pitch:root.OfficeRoom.daftFor({seed:c.seed},w).pitch})):[]};
 }
 function objections(s,c,choice){
  const out=[],ws=Object.fromEntries(c.aMembers.map(m=>[m,G.W(m)]));
  const losing=!D.FINISHES[c.finish]?.win,other=id=>c.aMembers.find(m=>m!==id);
  if(losing&&choice.finisher&&(ws[choice.finisher]?.ego||0)>=70)
   out.push({id:choice.finisher,kind:'fall',reason:ws[choice.finisher].short+' will not take the fall. Ask the partner, or insist.'});
  // The better talker with a big ego expects the microphone.
  const silent=choice.speaker&&other(choice.speaker),q=ws[silent],v=ws[choice.speaker];
  if(q&&v&&(q.ego||0)>=75&&(q.mic||0)>(v.mic||0))out.push({id:silent,kind:'mic',reason:q.short+' expects to do the talking: they are the better talker.'});
  // An agreed turn after the bell needs both partners, and ends the team. Neither of these
  // can be insisted on: without the partner's consent it is not a story.
  if(choice.turn){
   const v=other(choice.turn),wv=ws[v],bond=s.bonds?.pairs?.[[choice.turn,v].sort().join('|')]?.score||0;
   if(s.tagBookings.fixtures.some(x=>x.status==='signed'&&x.id!==c.id&&[x.a,x.b].includes(c.a)))
    out.push({id:choice.turn,kind:'turn',firm:true,reason:'The team has other signed dates. Finish or cancel them before booking the break-up.'});
   else if((wv?.ego||0)>=75)out.push({id:v,kind:'turn',firm:true,reason:wv.short+' will not be left lying so their partner gets the push.'});
   else if(root.OfficeBackstagePolitics?.tagTurnCaution(s,v,choice.turn)??(bond<=-35))out.push({id:v,kind:'turn',firm:true,reason:wv.short+' does not trust '+ws[choice.turn].short+' to keep it a story.'});
  }
  const bench=other(choice.starter),b=ws[bench],a=ws[choice.starter];
  if(b&&a&&(b.ego||0)>=75&&(b.heat||0)>(a.heat||0))
   out.push({id:bench,kind:'start',reason:b.short+' expects to start: the crowd came to see them.'});
  return out;
 }
 // Store only revalidated, named-pair fragments. A changed call cannot
 // silently keep an unrelated sequence; old saves have no sequence field.
 function cleanSequences(P,pick,source){
  if(!Array.isArray(source))return;
  const sequences=E.CALL_WINDOWS.map((_,i)=>{
   const q=source[i],call=pick.calledSpots?.[i];
   if(!q||!call||q.call!==call)return null;
   const evidence=E.sequenceEvidence(P.members,P.rivals,i,call,q);
   return evidence.eligible?evidence:null;
  });
  if(sequences.some(Boolean))pick.sequences=sequences;else delete pick.sequences;
 }
 function plan(s,id,choice,{insist=false,preview=false}={}){
  const P=planFor(s,id);if(!P)return {error:'That tag match is no longer signed.'};
  const c=P.fixture;if(s.tagBookings.active?.cid===id)return {error:'The match has started; the plan is set.'};
  const pick={game:P.games.includes(choice.game)?choice.game:P.base.game,layout:E.cleanLayout(choice.layout),
   // No manager-facing leash setting: use the established team trust rule.
   // Explicit values remain supported for old callers and saved plans.
   leash:(choice.leash===undefined?P.base.leash:choice.leash)==='free'&&P.freeLeash?'free':'script',talk:['none','calm','fire'].includes(choice.talk)?choice.talk:'none',
   starter:c.aMembers.includes(choice.starter)?choice.starter:c.aMembers[0],tags:TAG_STYLES.includes(choice.tags)?choice.tags:'normal',
   finisher:c.aMembers.includes(choice.finisher)?choice.finisher:null,
   corner:P.corners.some(x=>x.id===choice.corner&&!x.refuse)?choice.corner:null,
   speaker:c.aMembers.includes(choice.speaker)?choice.speaker:null,
   entranceIdea:choice.entranceIdea===true&&P.entrances.length>0,
   turn:root.OfficeTagAfter&&c.aMembers.includes(choice.turn)?choice.turn:null};
  if(c.stip==='falls')pick.fallPlan=root.OfficeStips.normalizeFallPlan(choice.fallPlan);
  const target=E.objectiveTarget(pick.layout,choice.objectiveTarget,c.bMembers);if(target)pick.objectiveTarget=target;
  const objectives=E.cleanObjectives(pick.layout,choice.objectives);if(objectives.some(Boolean))pick.objectives=objectives;
  pick.objectiveVersion=2;
  if(c.bMembers.includes(choice.finishOpponent))pick.finishOpponent=choice.finishOpponent;
  if(E.finishOptions(c.finish,P.members,P.rivals,{finisher:pick.finisher,opponent:pick.finishOpponent,stip:c.stip}).some(x=>x.id===choice.finishRoute))pick.finishRoute=choice.finishRoute;
  const calls=E.cleanCalls(P.members,choice.calledSpots,c.bMembers.map(id=>C.worker(s,id)).filter(Boolean));
  if(calls.some(Boolean))pick.calledSpots=calls;
  cleanSequences(P,pick,choice.sequences);
  const against=objections(s,c,pick);
  if(preview)return {plan:pick,objections:against};
  if(against.length&&!insist)return {objections:against,plan:pick};
  // Insisting overrules a preference, never a refused turn: the turn is dropped instead.
  if(against.some(x=>x.firm))pick.turn=null;
  for(const x of against.filter(x=>!x.firm)){const w=G.W(x.id);if(w)w.morale=clamp((w.morale||50)-4);}
  c.plan={...pick,overruled:against.filter(x=>!x.firm).map(x=>x.id),objections:against,agreedAt:abs(s)};
  G.save();return {plan:c.plan};
 }
 // Reuse the singles voice catalogue, with attribute-derived voices for
 // roster additions that do not have a hand-authored voice assignment.
 // Dialogue is presentation only: eligibility, terms and penalties are
 // decided by the negotiation, never by a decorative line or RNG.
 const MEETING_VOICES={
  grand:{fall:'I am not here to be the sacrificial act.',mic:'The audience deserves to hear me.',start:'The opening should make an impression.',turn:'I will not be reduced to a prop.',trade:'A bargain, then. Let us be clear about the terms.',rhythm:'We must make the best of what we have tonight.',objective:'The story needs a better arrangement.',move:'Let us choose something worthy of the occasion.',yes:'Very well.',no:'Under protest.',neutral:'So be it.'},
  gruff:{fall:'Not keen on doing the job.',mic:'Give me the mic.',start:'I want to go first.',turn:'No. Not doing that.',trade:'Spell it out. Both jobs.',rhythm:'Wrong pace for tonight.',objective:'Change that part of the match.',move:'That call needs a rethink.',yes:'Fine.',no:'Don’t like it.',neutral:'Your call.'},
  eager:{fall:'Could we talk about who takes the fall first?',mic:'I really want a go on the microphone!',start:'Can I get us started?',turn:'Hang on! I’m not agreeing to that!',trade:'That could work! Are we both clear on it?',rhythm:'Can we try a different pace?',objective:'I’ve got another idea for that bit!',move:'Could we try a different move?',yes:'Yeah, let’s do it!',no:'Okay, but I’m not happy.',neutral:'Okay, got it!'},
  stoic:{fall:'I have a problem with that fall.',mic:'I should speak for us.',start:'I would rather open.',turn:'I am not agreeing to that turn.',trade:'Let us settle both responsibilities.',rhythm:'We should adjust the pace.',objective:'I would change that objective.',move:'That call is not the best fit.',yes:'Fair enough.',no:'I’ll work it, but I disagree.',neutral:'Understood.'},
  precise:{fall:'We need to resolve the fall assignment.',mic:'The microphone assignment is not optimal.',start:'We should reconsider the opening responsibility.',turn:'Consent has not been established for that turn.',trade:'Both terms need to be explicit.',rhythm:'The pace needs to match our condition.',objective:'I have a more suitable tactical priority.',move:'I would revise that call.',yes:'Agreed.',no:'I note my objection.',neutral:'Instruction understood.'},
  earnest:{fall:'I don’t want to make a fuss, but I’m uneasy about taking the fall.',mic:'Could I speak for us this time?',start:'Could I be the one to get us going?',turn:'I’m sorry, I can’t agree to that.',trade:'If we are both comfortable with it, let us agree.',rhythm:'Could we take another look at the pace?',objective:'I think another objective could help us.',move:'Could we find a better move for that part?',yes:'Thank you, that works.',no:'I’ll do it, but I’m uncomfortable.',neutral:'All right.'},
  sermon:{fall:'Even a defeat should have its proper place.',mic:'Let me speak for the partnership.',start:'Let me lead us into the contest.',turn:'I cannot consent to that betrayal.',trade:'Let our bargain bind us both.',rhythm:'We must work within our strength.',objective:'Let us choose a wiser course.',move:'There is a better way to tell this story.',yes:'So agreed.',no:'I will bear it, but not gladly.',neutral:'As you wish.'},
  slippery:{fall:'About that fall. Can we make a deal?',mic:'Come on, let me handle the talking.',start:'Let me get the crowd going first.',turn:'That turn? No deal.',trade:'Right, two concessions. No surprises.',rhythm:'Let’s not make this harder than it needs to be.',objective:'I’ve got a better angle on that bit.',move:'Let’s swap that call for something that works.',yes:'Deal.',no:'Fine. I’m not thrilled.',neutral:'Your sheet, your call.'}
 };
 function meetingVoice(s,teamId,workerId){
  const w=G.W(workerId),known=root.OfficeRoom?.VOICE?.[workerId],rel=root.OfficeTagTeams?.portrait(s,teamId,workerId);
  const style=known&&MEETING_VOICES[known]?known:(w?.ego??50)>=80?'grand':(w?.psych??50)>=78?'precise':(w?.pro??60)>=80?'earnest':(w?.ego??50)<=40?'eager':'stoic';
  return {style,stance:rel?.mode==='strained'||rel?.mode==='uneasy'?'guarded':rel?.mode==='established'||rel?.mode==='reunited'?'cooperative':'professional'};
 }
 function meetingDialogue(s,teamId,row){
  const profile=meetingVoice(s,teamId,row.id),voice=MEETING_VOICES[profile.style];
  const line=voice[row.kind]||voice.trade;
  const context=profile.stance==='guarded'?' I need the terms to be clear.':profile.stance==='cooperative'&&row.suggestion?' We know how to work together.':'';
  return {...row,voice:profile.style,stance:profile.stance,line:line+context,options:row.options.map(o=>{
   const tone=o.id==='insist'?'no':o.id==='decline'||o.id==='cancel'?'neutral':'yes';
   // Do not announce agreement before the partner confirms a package.
   return {...o,reply:(o.deal?'':voice[tone]+' ')+o.reply};
  })};
 }
 // Optional suggestions, separate from objections: a manager can keep
 // their instructions without being punished. Each topic is discussed once.
 // These are preferences grounded in the draft and actual career attributes.
 function tacticalSuggestions(s,P,pick,resolved=new Set()){
  const c=P.fixture,members=P.members,starter=members.find(w=>w.id===pick.starter)||members[0],mate=members.find(w=>w.id!==starter.id);
  if(!starter||!mate)return [];
  const TT=root.OfficeTagTeams,partnership=TT?.portrait(s,c.a,starter.id),chem=partnership?.chemistry??35;
  const fresh=members.every(w=>(w.fatigue||0)<35&&!w.injury),tired=members.slice().sort((a,b)=>(b.fatigue||0)-(a.fatigue||0))[0];
  const suggestions=[],Gph=root.OfficeMatch.GRAPH;
  function offer(kind,worker,reason,label,patch,reply,extra={}){
   const key='tactical:'+kind;
   if(resolved.has(key))return;
   suggestions.push({key,id:worker.id,kind,speaker:worker.short,suggestion:true,reason,...extra,options:[
    {id:'accept',label,patch,reply},
    {id:'decline',label:'Keep my original instruction',patch:null,reply:'Fair enough. We will work the agreed plan.'}
   ]});
  }
  if((tired.fatigue||0)>=45&&pick.tags!=='normal'){
   offer('rhythm',tired,tired.short+': I am carrying '+Math.round(tired.fatigue)+' fatigue. Let us use normal tag rhythm rather than forcing the pace or long stints.','Use normal tag rhythm',{tags:'normal'},'We will judge each exchange as it comes.');
  }else if(fresh&&pick.tags==='normal'&&P.identity?.rhythm==='quick'&&chem>=45){
   offer('rhythm',mate,mate.short+': We are both fresh, and quick exchanges suit our established style.','Use quick tag rhythm',{tags:'quick'},'We will look for shorter legal stints.');
  }
  const specs=E.objectiveSpecs(pick.layout,c.aMembers,c.bMembers,pick.starter,pick.objectiveTarget,pick.objectives);
  let objective=null;
  // Each suggestion stays within the signed layout, and changes one phase.
  if(pick.layout==='tandem'&&(chem<45||partnership?.trust<45||partnership?.otherTrust<45))objective={phase:1,worker:mate,reason:'Our partnership is not yet reliable enough to build the middle around a combination. Let me take over with individual offence.'};
  else if(pick.layout==='balanced'&&fresh&&chem>=45&&mate.ego>=55)objective={phase:1,worker:mate,reason:'Both of us are fresh. I want us each to land meaningful offence in the middle.'};
  else if(pick.layout==='sprint'&&fresh&&P.identity?.rhythm==='quick')objective={phase:1,worker:mate,reason:'Our own quick exchanges are the part we can control. Let us concentrate on two tags by our team.'};
  else if(pick.layout==='isolate'&&chem>=55)objective={phase:1,worker:mate,reason:'We have the chemistry to rotate while keeping the opponent trapped. Let us agree that specific payoff.'};
  else if(pick.layout==='comeback'&&(starter.fatigue||0)>=45&&starter.ego<70)objective={phase:0,worker:starter,reason:'I am carrying fatigue. Let me sell early pressure instead of promising an opening offensive display.'};
  else if(pick.layout==='struggle'&&(mate.fatigue||0)>=45)objective={phase:2,worker:mate,reason:'I may not be fresh enough for a last-minute save. Let us focus on landed individual offence in the closing stretch.'};
  if(objective&&!specs[objective.phase].alternate){
   const spec=specs[objective.phase],alt=spec.options[1],choices=E.cleanObjectives(pick.layout,pick.objectives);
   choices[objective.phase]=alt.value;
   offer('objective',objective.worker,objective.worker.short+': '+objective.reason,'Change '+E.CALL_WINDOWS[objective.phase].label.toLowerCase()+' objective to: '+alt.label,{objectives:choices},'That is the new tactical priority; it still needs real in-ring evidence.',{phase:objective.phase});
  }
  // Suggest at most one called-move change. Never fill an open slot
  // automatically, silently change the performer, or promise a landing.
  if(!resolved.has('tactical:move')){
   const calls=E.CALL_WINDOWS.map((_,i)=>pick.calledSpots?.[i]||null);
   for(let i=0;i<3;i++){
    const current=P.calledOptions.find(o=>o.key===calls[i]);if(!current)continue;
    const actor=members.find(w=>w.id===current.actor)||mate;
    const fit=E.objectiveMoveFit(specs[i],current,members,P.rivals),risk=!!Gph.A[current.move]?.risk;
    const fatigueRisk=risk&&(actor.fatigue||0)>=40;
    if(fit.fits&&!fatigueRisk)continue;
    const cost=o=>o.actor?Gph.costOf(o.move):o.effect.cost;
    const pool=E.optionsForSlot(P.calledOptions,i).filter(o=>o.key!==current.key&&!calls.includes(o.key)&&
     o.actor===current.actor&&E.objectiveMoveFit(specs[i],o,members,P.rivals).fits&&(!fatigueRisk||!Gph.A[o.move]?.risk&&cost(o)<=cost(current)));
    const ranked=pool.slice().sort((a,b)=>Number(!!Gph.A[a.move]?.risk)-Number(!!Gph.A[b.move]?.risk)||cost(a)-cost(b)||a.key.localeCompare(b.key));
    // Distinct alternatives rather than three near-identical moves.
    const next=ranked[0],alternatives=[];
    const families=new Set(next?[next.family]:[]);
    for(const candidate of ranked.slice(1))if(!families.has(candidate.family)&&alternatives.length<2){families.add(candidate.family);alternatives.push(candidate);}
    for(const candidate of ranked.slice(1))if(!alternatives.includes(candidate)&&alternatives.length<2)alternatives.push(candidate);
    const changed=calls.slice();changed[i]=next?.key||null;
    offer('move',actor,actor.short+': '+(fatigueRisk?'With my fatigue, this risky call is a poor choice.':fit.reason+'.')+' '+(next?'I have an alternative in my repertoire.':'Better to call this phase live than force the wrong move.'),
     next?'Replace '+E.CALL_WINDOWS[i].label.toLowerCase()+' call with '+next.label:'Leave '+E.CALL_WINDOWS[i].label.toLowerCase()+' call open',{calledSpots:changed},next?'I will try the alternative when the legal setup is there.':'We will call it live.',{phase:i});
    const row=suggestions.at(-1);
    if(next&&row?.kind==='move'){
     const extra=alternatives.map((candidate,j)=>{const patch=calls.slice();patch[i]=candidate.key;return {id:'alternative-'+j,label:'Alternative: '+candidate.label,patch:{calledSpots:patch},reply:'I will look for the legal setup.',detail:candidate.detail};});
     const open=calls.slice();open[i]=null;
     row.options.splice(1,0,...extra,{id:'leave-open',label:'Leave this phase open',patch:{calledSpots:open},reply:'We will call it live.'});
     row.options[0].detail=next.detail;
    }
    break;
   }
  }
  return suggestions;
 }
 // Replay a bounded discussion against the actual unsigned plan. Only
 // validated responses to a current objection can change its instructions.
 // Preview and revision are free; apply career effects on signing only.
 function meetingReview(s,id,base,answers=[]){
  const P=planFor(s,id);if(!P)return {error:'That tag match is no longer signed.'};
  if(!Array.isArray(answers)||answers.length>12)return {error:'Too many negotiation responses. Revise the plan.'};
  const c=P.fixture,initial=plan(s,id,base,{preview:true});if(initial.error)return initial;
  let pick=initial.plan,proposal=null;const transcript=[],overruled=new Map(),resolved=new Set(),agreements=[],attempted=new Set();
  // A confirmed trade is a package: later responses may not quietly undo
  // either side's concession. Revising the draft starts a new discussion.
  const respects=patch=>!patch||agreements.every(g=>Object.entries(g.terms).every(([k,v])=>!(k in patch)||patch[k]===v));
  const covered=o=>agreements.some(g=>g.objection===o.kind&&g.worker===o.id&&Object.entries(g.terms).every(([k,v])=>pick[k]===v));
  const name=id=>G.W(id)?.short||id,field={fall:'finisher',mic:'speaker',start:'starter',turn:'turn'};
  // Both wrestlers' willingness is evaluated before offering a trade.
  // No deal can trade away a firm refusal, change the booked result,
  // or create a fresh objection from the other partner.
  function deals(o,key){
   if(base.linkedTalk!==true||o.firm||attempted.has(key))return [];
   const worker=G.W(o.id),mateId=c.aMembers.find(id=>id!==o.id),mate=G.W(mateId);
   if(!worker||!mate||worker.ego>=92)return [];
   const rel=root.OfficeTagTeams?.portrait(s,c.a,o.id);
   if(rel&&(rel.trust<40||rel.otherTrust<40||rel.bond<=-20))return [];
   const rows=[];
   function add(id,label,terms,reply,partnerReply){
    const patch={...terms},next={...pick,...patch};
    if(!respects(patch)||Object.entries(terms).every(([k,v])=>pick[k]===v))return;
    // Original fall objection is resolved by the conditional consent.
    // Other unchanged objections remain for normal discussion; never
    // offer a package that creates a new objection.
    const before=objections(s,c,pick);
    if(objections(s,c,next).some(x=>!(x.kind===o.kind&&x.id===o.id)&&!before.some(y=>y.kind===x.kind&&y.id===x.id)))return;
    if(objections(s,c,next).some(x=>x.id===mateId&&['mic','start'].includes(x.kind)&&((x.kind==='mic'&&'speaker' in terms)||(x.kind==='start'&&'starter' in terms))))return;
    if(terms.starter===mateId&&((mate.fatigue||0)>=65||mate.injury))return;
    if(terms.starter===o.id&&((worker.fatigue||0)>=65||worker.injury))return;
    rows.push({id:'trade-'+id,label,patch:null,reply,deal:{key,worker:o.id,partner:mateId,objection:o.kind,terms,partnerReply}});
   }
   if(o.kind==='fall'){
    if(pick.speaker!==o.id&&(worker.mic||0)>=45&&(mate.mic||0)<=(worker.mic||0)+15)
     add('mic','Take the fall in exchange for microphone time',{finisher:o.id,speaker:o.id},
      'I will take the fall if I speak for the team.', 'I can leave the microphone to my partner if they take the fall.');
    if(pick.starter!==o.id)
     add('start','Take the fall in exchange for opening the match',{finisher:o.id,starter:o.id},
      'I will take the fall if I get the opening.', 'I can leave the opening to my partner if they take the fall.');
   }
   if(o.kind==='mic'&&pick.starter===o.id)
    add('share','Give '+name(o.id)+' the microphone and '+name(mateId)+' the opening',{speaker:o.id,starter:mateId},
     'I will do the talking; my partner can open the match.', 'I am happy to open while my partner does the talking.');
   if(o.kind==='start'&&pick.speaker===o.id&&(mate.mic||0)>=45)
    add('share','Let '+name(o.id)+' start and '+name(mateId)+' speak',{starter:o.id,speaker:mateId},
     'I will start if my partner takes the microphone.', 'I am happy to speak while my partner opens.');
   return rows;
  }
  const objectionRows=()=>objections(s,c,pick).filter(o=>!covered(o)).map(o=>{
   const key=[o.kind,o.id,pick[field[o.kind]]||'open'].join(':');
   const options=[];
   if(o.kind==='fall'){
    const mate=c.aMembers.find(id=>id!==o.id);
    if(!resolved.has(['fall',mate,mate].join(':')))options.push({id:'swap',label:'Ask '+name(mate)+' to take the fall',patch:{finisher:mate},reply:'Ask the other partner; their consent is still needed.'});
    options.push({id:'open',label:'Leave the fall performer open',patch:{finisher:null},reply:'We will work towards the booked result without naming who takes it.'});
   }else if(o.kind==='mic')options.push({id:'accept',label:'Give '+name(o.id)+' the microphone',patch:{speaker:o.id},reply:'I will speak for the team.'});
   else if(o.kind==='start')options.push({id:'accept',label:'Let '+name(o.id)+' start',patch:{starter:o.id},reply:'I will open the match.'});
   else if(o.kind==='turn')options.push({id:'drop',label:'Keep the team together',patch:{turn:null},reply:'The break-up is off the sheet.'});
   if(!o.firm)options.push({id:'insist',label:'Keep your instruction',patch:null,reply:'I will work it, but I am not happy.'});
   return {...o,key,speaker:name(o.id),options:[...deals(o,key),...options].filter(x=>respects(x.patch))};
  }).filter(o=>!overruled.has(o.key));
  // Keep existing consent first, then discuss the optional tactical topics.
  const rawPending=()=>{
   if(proposal)return [{key:'confirm:'+proposal.key,id:proposal.partner,kind:'trade',speaker:name(proposal.partner),trade:true,reason:proposal.partnerReply,options:[
    {id:'confirm',label:'Agree both concessions',patch:proposal.terms,reply:'Agreed. Both responsibilities go on the match sheet.'},
    {id:'cancel',label:'Withdraw the proposed compromise',patch:null,reply:'No agreement yet. Let us return to the original objection.'}
   ]}];
   const rows=objectionRows();return rows.length||base.tacticalTalk!==true?rows:tacticalSuggestions(s,P,pick,resolved);
  };
  // Existing unsigned meetings keep their original response semantics.
  const pending=()=>rawPending().map(row=>base.voiceTalk===true?meetingDialogue(s,c.a,row):row);
  for(const answer of answers){
   const o=pending()[0],option=o?.options.find(x=>x.id===answer?.option);
   if(!o||o.key!==answer.key||!option||resolved.has(o.key))return {error:'That response no longer fits the discussion. Revise the plan.'};
   let confirmed=null;
   if(option.deal){
    proposal=option.deal;attempted.add(o.key);
   }else if(o.trade){
    if(option.id==='confirm'){
     pick={...pick,...proposal.terms};
     confirmed={...proposal};agreements.push(confirmed);resolved.add(proposal.key);
    }
    proposal=null;
   }else{
    resolved.add(o.key);
    if(option.patch)pick={...pick,...option.patch};else if(!o.suggestion)overruled.set(o.key,o);
   }
   if(pick.finishRoute&&!E.finishOptions(c.finish,P.members,P.rivals,{finisher:pick.finisher,opponent:pick.finishOpponent,stip:c.stip}).some(x=>x.id===pick.finishRoute))delete pick.finishRoute;
   cleanSequences(P,pick,pick.sequences);
   transcript.push({key:o.key,kind:o.kind,worker:o.id,speaker:o.speaker,objection:o.reason,...(o.line?{line:o.line,voice:o.voice,stance:o.stance}:{}),response:option.label,reply:option.reply,option:option.id,firm:!!o.firm,suggestion:!!o.suggestion,...(option.deal||o.trade?{trade:true}:{}),...(confirmed?{agreement:{worker:confirmed.worker,partner:confirmed.partner,terms:confirmed.terms}}:{}),...(o.phase!=null?{phase:o.phase}:{})});
  }
  return {plan:pick,pending:pending(),transcript,agreements,proposal,overruled:[...overruled.values()].filter(o=>objections(s,c,pick).some(x=>x.kind===o.kind&&x.id===o.id&&[x.kind,x.id,pick[field[x.kind]]||'open'].join(':')===o.key))};
 }
 function signMeeting(s,id,base,answers){
  const P=planFor(s,id);if(!P)return {error:'That tag match is no longer signed.'};
  const c=P.fixture;if(s.tagBookings.active?.cid===id)return {error:'The match has started; the plan is set.'};
  if(c.plan)return {plan:c.plan,already:true};
  const m=meetingReview(s,id,base,answers);if(m.error)return m;
  if(m.pending.length)return {error:'Resolve each outstanding objection before signing.'};
  const trust={},overruled=[...new Set(m.overruled.map(o=>o.id))];
  // A conceded preference raises that worker's trust in the partnership;
  // a still-active overrule costs morale and trust, once per wrestler.
  for(const line of m.transcript)if(!line.trade&&!line.firm&&line.option!=='insist'&&line.option!=='decline'&&!overruled.includes(line.worker))trust[line.worker]=2;
  for(const deal of m.agreements)for(const worker of [deal.worker,deal.partner])if(!overruled.includes(worker))trust[worker]=2;
  for(const worker of overruled){const w=G.W(worker);if(w)w.morale=clamp((w.morale??50)-4);trust[worker]=-3;}
  const teamRecord=team(s,c.a);
  root.OfficeTagTeams?.relate(s,teamRecord,{trust},'Team meeting: negotiated responsibilities and instructions.',c.id+':meeting');
  c.plan={...m.plan,overruled,objections:m.overruled.map(({id,kind,reason,firm})=>({id,kind,reason,firm})),negotiation:copy(m.transcript),...(m.agreements.length?{agreements:copy(m.agreements)}:{}),agreedAt:abs(s)};
  G.save();return {plan:c.plan};
 }
 // The team promo before the bell: its progress and its result live on the fixture,
 // so a reload resumes it. Skipping is allowed, as it is for singles.
 function promoState(s,id,st){const c=(s.tagBookings?.fixtures||[]).find(c=>c.id===id&&c.status==='signed');if(!c)return null;
  if(st!==undefined){c.promoState=st;G.save();}return c.promoState||null;}
 function promoDone(s,id,result){
  const c=(s.tagBookings?.fixtures||[]).find(c=>c.id===id&&c.status==='signed');if(!c)return {error:'That tag match is no longer signed.'};
  c.promo=result?copy(result):{skipped:true};delete c.promoState;G.save();return {promo:c.promo};
 }
 function start(s,id){
  reconcile(s);const b=state(s),c=b.fixtures.find(c=>c.id===id&&c.status==='signed'&&c.week===abs(s));
  if(!c)throw Error('That tag booking is not due or its wrestlers are unavailable.');
  if(b.active){if(b.active.cid!==id)throw Error('Complete the other tag match first.');b.active.engine=E.restore(b.active.engine);return b.active.engine;}
  const order=(ids,first)=>first&&ids.includes(first)?[first,...ids.filter(x=>x!==first)]:ids,rival=rivalPlan(s,c);
  const preparations={},prepared=id=>{
   const w=copy(C.worker(s,id)),own=s.roster.find(x=>x.id===id);if(!own)return w;
   const {trainingFatigue,preparation}=G.matchPreparation(own);preparations[id]=preparation;
   return {...w,fatigue:clamp((w.fatigue||0)+trainingFatigue)};
  };
  // Snapshot career facts at bell time so reload and replay never consult
  // a later team record or a partnership that has since changed.
  const broadcastContext=id=>{const t=team(s,id);return t?{matches:Math.max(0,t.record?.matches||0),wins:Math.max(0,t.record?.wins||0),reunited:(t.spells?.length||0)>1}:null;};
  const teams=[['a','aMembers'],['b','bMembers']].map(([key,members])=>({id:c[key],name:c[key+'Name'],
   members:order(c[members],key==='a'?c.plan?.starter:rival.starter).map(prepared),chemistry:root.OfficeTagTeams?.rel?.(team(s,c[key]))?.chemistry??null,
   identity:true,broadcastContext:broadcastContext(c[key]),learned:copy(team(s,c[key])?.tandems||null),refusing:root.OfficeTagGrievances?.refusing?.(s,c[key])||null}));
  // The agreed idea belongs to the legal starter, so the partner accompanies
  // them without borrowing their vehicle, costume or other personal prop.
  const room=root.OfficeRoom,entrant=teams[0].members[0];
  const stunt=c.plan?.entranceIdea&&room?.entranceStuntOutcome?room.entranceStuntOutcome(c.seed,entrant,'w'):null;
  const sheet=stunt?{flags:{entranceStunt:stunt},entrance:[stunt.line],fx:{crowd:stunt.ok?4:-3}}:null;
  const engine=E.create({cid:c.id,seed:c.seed,p:copy(s.promoters.find(p=>p.id===c.pid)),teams,finish:c.finish,stip:c.stip||null,minutes:c.minutes,slot:c.slot,...((sheet||c.stip==='falls')?{sheet:{...(sheet||{}),...(c.stip==='falls'?{fallPlan:root.OfficeStips.normalizeFallPlan(c.plan?.fallPlan)}:{})}}:{}),
   // The same unagreed plan as a singles match: the starter's style, a free leash only if both partners have earned it.
   identity:copy(s.identity),plan:c.plan?{game:c.plan.game,leash:c.plan.leash,talk:c.plan.talk}:G.defaultPlan(teams[0].members),
   tagPlan:c.plan?{layout:c.plan.layout,objectiveTarget:c.plan.objectiveTarget||null,objectives:c.plan.objectives||null,objectiveVersion:c.plan.objectiveVersion||null,tags:c.plan.tags,finisher:c.plan.finisher,finishOpponent:c.plan.finishOpponent||null,finishRoute:c.plan.finishRoute||null,overruled:c.plan.overruled||[],calledSpots:c.plan.calledSpots||[],sequences:copy(c.plan.sequences||[])}:null,
   rivalPlan:{tags:rival.tags,finisher:rival.finisher,dirty:rival.dirty},
   preparation:preparations[teams[0].members[0].id]||null,preparations,
   promo:c.promo&&!c.promo.skipped?copy(c.promo):null,
   corner:c.plan?.corner?(({id,short,heat})=>({id,short,heat}))(G.W(c.plan.corner)||{}):null});
  // The opposing stable may send someone to their corner, exactly as for a singles match.
  root.OfficeRivalCorner?.attach(engine.M,{...rivalContract(c,engine),eventAbs:c.week});
  b.active={cid:id,engine};weekOf(s,b);G.save();return engine;
 }
 // Evidence from the match itself: a save is something the saved partner remembers, and hot
 // tags and double-teams are teamwork that clicked.
 function teamwork(s,c,e){
  const TT=root.OfficeTagTeams;if(!TT?.relate)return;
  const evs=e.final?.events||e.events||[],short=id=>C.worker(s,id)?.short||id;
  for(const [side,tid] of [['w',c.a],['f',c.b]]){
   const t=team(s,tid);if(!t)continue;const mine=evs.filter(x=>x.side===side);
   const saves=mine.filter(x=>x.id==='partner_save'),clicked=Math.min(3,mine.filter(x=>x.id==='double_team'||x.id==='tag_contact'&&x.hot).length),trust={};
   for(const x of saves)trust[x.defender]=Math.min(8,(trust[x.defender]||0)+4);
   if(!saves.length&&!clicked)continue;
   TT.relate(s,t,{chemistry:clicked,trust},saves.length?[...new Set(saves.map(x=>short(x.saver)))].join(' and ')+' saved '+[...new Set(saves.map(x=>short(x.defender)))].join(' and ')+' from a fall.':'Their hot tags and double-teams clicked.',c.id+':teamwork');
   TT.learnTandems?.(s,t,c.id,mine);
  }
 }
 // The agreed plan's delivery, summarised in the career consequences as a singles
 // result summarises its layout. The full breakdown stays in the report's Match plan tab.
 function planDelivery(plan,won){
  if(!plan?.signed)return null;
  const obj=plan.objectives||[],seen=obj.filter(x=>x.status==='witnessed').length,spots=plan.spots||[],landed=spots.filter(x=>x.delivered).length,fall=plan.fall||{},finish=plan.finish||{};
  const parts=[obj.length?seen+' of '+obj.length+' psychology objectives witnessed':null,spots.length?landed+' of '+spots.length+' called spots delivered':null].filter(Boolean);
  const fallText=fall.planned?(fall.delivered?' As agreed, '+fall.planned+(won?' scored the fall.':' took the fall.'):' The plan was for '+fall.planned+(won?' to score the fall':' to take the fall')+', but the finish came another way.'):'';
  const finishText=finish.planned&&finish.delivered!=null?(finish.delivered?' Agreed finish delivered.':' Agreed finish not delivered: '+finish.actual+'.'):'';
  const missed=(fall.planned&&!fall.delivered)||finish.delivered===false;
  return {text:'Agreed layout ('+plan.layout+'): '+(parts.length?parts.join(', ')+'.':'no named spots.')+fallText+finishText,tone:missed?-1:seen===obj.length&&landed===spots.length&&(obj.length||spots.length)?1:0};
 }
 // The engine lists each side's starter first, so a side is compared by who is on it.
 const sameSide=(ids,members)=>ids.length===members.length&&members.every(id=>ids.includes(id));
 function settle(s,id){
  const b=state(s),c=b.fixtures.find(c=>c.id===id);
  if(c?.status==='complete')return {result:s.tagCircuit.results.find(r=>r.id===id),already:true};
  const e=b.active?.cid===id?b.active.engine:null,r=e?.final;
  if(!c||c.status!=='signed'||c.week!==abs(s)||!e?.done||!r||r.cid!==id||e.cid!==id||
     e.M.o.seed!==c.seed||e.M.o.finish!==c.finish||
     !sameSide(e.sides.w.members,c.aMembers)||!sameSide(e.sides.f.members,c.bMembers)||
     new Set(Object.keys(r.condition)).size!==4||c.participants.some(id=>!r.condition[id]||!Number.isFinite(r.condition[id].stamina))||
     r.scorer&&![r.legalAtBell.w,r.legalAtBell.f].includes(r.scorer))throw Error('The complete four-wrestler result is not available.');
  // This function runs inside the career's atomic settlement in the UI. Money,
  // reputation, promoter trust, heat, morale, fatigue, injuries, feud, history and
  // every registered result stage come from the same pipeline as a singles match.
  const before=Object.fromEntries(c.participants.map(id=>{const w=C.worker(s,id);return [id,{fatigue:w?.fatigue,injury:w?.injury,heat:w?.heat,morale:w?.morale}];}));
  const contract=contractOf(c,r),out=G.applyResult(contract,resultOf(c,e));
  teamwork(s,c,e);
  // Your stablemate in the corner, and the rival corner, settle as they do in singles.
  const second=e.corner&&G.W(e.corner.id);
  if(second){second.fatigue=clamp((second.fatigue||0)+2);root.OfficeRingside?.supportSettle(c.aMembers.map(id=>G.W(id)).filter(Boolean),second,c.id,e.corner.lift||0,(text,tone=0)=>out.push({text,tone}));}
  if(root.OfficeRivalCorner)out.push(...root.OfficeRivalCorner.settle({...contract,participants:c.participants.slice()},e.M));
  const h=s.history.find(h=>h.cid===c.id),condition={};
  // The singles stipulation result stage intentionally skips tags. Apply the
  // rule to every participant exactly once through persistent personnel.
  const rule=root.OfficeStips?.STIPS[c.stip];
  if(rule){
   for(const id of c.participants){
    const w=C.worker(s,id);if(w)G.updatePersonnel(s,id,{fatigue:clamp((w.fatigue||0)+rule.tired)});
   }
   if(h){h.stip=c.stip;if(r.fallScore){h.fallScore=copy(r.fallScore);h.fallLedger=copy(r.fallLedger);}if(r.finishLocation)h.finishLocation=r.finishLocation;}
   out.push({text:rule.name+': all four wrestlers gain up to '+rule.tired+' fatigue.',tone:-1});
   const fd=s.feuds?.[c.a+':'+c.b];if(fd&&!fd.closed&&r.outcome!=='nc'){fd.heat=clamp(fd.heat+5);}
  }
  for(const id of c.participants){const w=C.worker(s,id),old=before[id];condition[id]={...r.condition[id],workloadMinutes:G.tagWorkloadMinutes(r.condition[id].activeSeconds,r.condition[id].restSeconds),fatigue:w?.fatigue??null,fatigueGain:Number.isFinite(old.fatigue)&&Number.isFinite(w?.fatigue)?w.fatigue-old.fatigue:null,careerInjury:w?.injury??null,careerChanges:Object.fromEntries(['heat','morale'].filter(k=>Number.isFinite(old[k])&&Number.isFinite(w?.[k])).map(k=>[k,w[k]-old[k]]))};}
  // The tag ladder, tag belts and team records are this division's own.
  const result=C.record(s,{...c,winner:r.winner,finish:r.finish,minutes:r.minutes,player:true},
   {status:'complete',stars:r.stars,crowd:r.crowd,condition,purse:h?.purse??0,route:r.route,stip:r.stip,finishLocation:r.finishLocation,...(r.fallScore?{fallScore:copy(r.fallScore),fallLedger:copy(r.fallLedger)}:{}),scorer:r.scorer,loser:r.loser,legalAtBell:r.legalAtBell,log:copy(e.log),events:copy(e.events),terminalDirty:['w','f'].includes(e.M.terminalDirty)?e.M.terminalDirty:null,...(r.tagLayout?{tagLayout:r.tagLayout}:{}),...(e.M.o.tagPlan?{layoutObjectives:copy(E.layoutObjectives(e,true))}:{}),...(r.performance?{performance:copy(r.performance),starParts:copy(r.starParts)}:{}),...(r.calledSpots?{calledSpots:copy(r.calledSpots)}:{}),...(r.sequences?{sequences:copy(r.sequences)}:{}),...(r.finishAgreement?{finishAgreement:copy(r.finishAgreement)}:{})});
  const archived=compact(result);b.results.unshift(archived);b.results=b.results.slice(0,40);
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
  advanceProgramme(s,c,hist,result,out);
  // Persist the exact same read-only report model used by BETA-VISION and
  // commentary. Keep only fields the report renderer consumes (not the engine).
  const analysis=E.report(e),keys=['botches','callsUsed','crowd','crowdPeak','crowdStart','evidence','flow','ignored','injury','injuryPart','len','log','marks','nearfalls','ringsideEvidence','script','spotHits','spots','stamina','starParts','stars','structure','structureAssessment'];
  analysis.fin=Object.fromEntries(keys.filter(k=>Object.hasOwn(analysis.fin,k)).map(k=>[k,analysis.fin[k]]));
  for(const side of ['w','f'])for(const member of analysis.tag.sides[side].members)Object.assign(member,condition[member.id]);
  const planLine=planDelivery(analysis.tag?.plan,r.winner===c.a);
  if(planLine)out.push(planLine);
  // Every consequence is kept with the history entry, as for singles, so the
  // full-time screen shows the same list after a reload.
  if(hist){hist.consequences=out.map(l=>({text:l.text,tone:l.tone??0}));hist.notes??=[];for(const l of hist.consequences)if(!hist.notes.includes(l.text))hist.notes.push(l.text);}
  analysis.career={purse:result.purse,titleChanged:!!result.titleChanged,consequences:out.map(l=>({text:l.text,tone:l.tone}))};
  archived.analysis=copy(analysis);
  // The report's own commentary (analysis.fin.log) is the one archived copy;
  // the archive and the shared history entry do not keep a second and third.
  commentaryOnce(s,archived);
  weekOf(s,b).results.push({name:c.aName,foe:c.bName,stars:r.stars,cid:c.id,wid:hist?.wid||null,rid:hist?.rid||null,pid:c.pid,
   season:s.season,week:s.week,actualOutcome:r.outcome,bookedFinish:c.finish,format:'tag',consequences:(out||[]).map(o=>o.text)});
  c.status='complete';b.active=null;
  if(c.plan?.turn)root.OfficeTagAfter?.begin(s,c.id);
  G.save();return {result,consequences:out};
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
 // The singles shape the rival corner reads: the wrestlers starting the match, and
 // every participant so nobody in the match is chosen as a second.
 const rivalContract=(c,e)=>({id:c.id,pid:c.pid,wid:e.legal.w,rid:e.legal.f,finish:c.finish,feudHeat:0,participants:c.participants.slice()});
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
   const q=r.condition[id],minutes=G.tagWorkloadMinutes(q.activeSeconds,q.restSeconds),ownSide=c.aMembers.includes(id);
   members[id]=ownSide?
    {minutes,evidence:{...(base.evidence||{}),stamina:{w:q.stamina}},injury:q.injury||0,injuryPart:q.injuryPart||null,
     workingHurt:!!e.people?.[id]?.workingHurt,resent:!!e.people?.[id]?.cooperation?.resent,refused:id===legal.w&&!!base.refused}:
    {minutes,evidence:{...(base.evidence||{}),stamina:{f:q.stamina},injured:{...(base.evidence?.injured||{}),f:q.injury?(q.injuryPart||'body'):false}},
     foeHurt:!!q.injury,foeInjuryPart:q.injuryPart||null};
  }
  // Cheating from the apron is the team's dirty work, read by promises like a singles cheap shot.
  const cheated=side=>(r.events||e.events||[]).some(x=>x.id==='illegal_interference'&&x.side===side||x.graph&&x.id==='cheap_shot'&&x.preControl===side);
  if(cheated('w')||cheated('f'))base.evidence={...(base.evidence||{}),dirty:{...(base.evidence?.dirty||{}),w:!!(base.evidence?.dirty?.w||cheated('w')),f:!!(base.evidence?.dirty?.f||cheated('f'))}};
  const tagPromoEvidence=root.OfficeOutcome.tagPromoEvidence(base.promo||c.promo,r,base,r.events||e.events,e.M.len);
  return {...base,...(tagPromoEvidence?{tagPromoEvidence}:{}),stars:r.stars,crowd:r.crowd,minutes:r.minutes,outcome:r.outcome,botches:base.botches??r.botches??0,
   adj:{purseMul:1,rep:0,heat:0,trust:0,morale:0,...(base.adj||{}),purseMul:r.purseMul??base.adj?.purseMul??1},
   log:copy(e.log),scorer:r.scorer,loser:r.loser,finishRoute:r.route,members};
 }
 const mutationError=(s,id)=>(s.tagBookings?.fixtures||[]).some(c=>c.status==='signed'&&[c.a,c.b].includes(id))?'Cancel or complete this team’s signed tag booking first.':null;
 // Tag offers follow the circuit's weekly booking, so every rival offered is still free.
 const endWeek=G.endWeek;
 G.endWeek=function(...args){
  let x;openingWeek=true;try{x=endWeek.apply(this,args);}finally{openingWeek=false;}
  if(G.S&&!G.S.over){for(const p of G.S.tagBookings?.programmes||[])if(p.noticePending){delete p.noticePending;G.msg({from:'The Office',subject:programmeName(p.type)+' cancelled',kind:'info',body:[p.aName+' v '+p.bName,p.reason]});}makeOffers(G.S,G.rand);G.save?.();}
  return x;
 };
 root.OfficeTagBookings={state,pending,reserved,offers,makeOffers,candidates,teamFee,isTagOffer,profile,scout,rivalryRecord,commentary,offerAvailability,programmeAvailability,makeProgramme,programmeView,titleProtection,offerFit,teamAvailability,planFor,plan,meetingVoice,tacticalSuggestions,meetingReview,signMeeting,rematchRequest,challengeTargets,challengeRequest,publicRequest,promoState,promoDone,book,cancel,cancelForWorker,reconcile,start,settle,mutationError,results,played,week,resultOf};
})(typeof window!=='undefined'?window:globalThis);
