/* Tag circuit: rival partnerships, two promotion ladders and weekly circuit bouts.
   Aggregate simulation follows the existing off-screen circuit; no invented move commentary. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const G=root.OfficeGame,D=root.OfficeData,T=root.OfficeTagTeams,B=root.OfficeBooking;
 const PROMOTIONS=Object.freeze(['dock','pulse','crown','union']);
 // The two television promotions crown their first tag champions in a four-team
 // tournament rather than awarding the belts.
 const LAUNCH=new Set(['crown','union']);
 const ART={dock:'dockside',pulse:'pulse-underground',crown:'north-crown',union:'grand-union'};
 const NAMES={iron:['Iron Exchange','The Borough Firm'],coastal:['Gold Standard','Coast to Coast'],northern:['Northern Lights','The Catch Syndicate'],eastbank:['The Apprentices','Eastbank Exchange'],meridian:['Double Exposure','The Meridian Connection'],redwood:['The Redwood Pact','Redwood Union']};
 const abs=s=>(s.season-1)*16+s.week;
 const clamp=(n,a=0,b=100)=>Math.max(a,Math.min(b,n));
 const hash=text=>{let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;};
 const roll=(s,week,key)=>hash((s.careerSeed??s.seed??0)+'|tags|'+week+'|'+key);
 const worker=(s,id)=>(s.roster||[]).find(w=>w.id===id)||G.personnel(s,id)||D.findWrestler(id);
 const together=t=>t&&(t.status==='active'||t.status==='paused');
 const team=(s,id)=>s.tagTeams?.teams.find(t=>t.id===id)||null;
 const valid=(s,t)=>together(t)&&t.members.every(id=>T.stableOf(s,id)===t.owner);
 const average=(s,t,key,fallback=60)=>t.members.reduce((n,id)=>n+(worker(s,id)?.[key]??fallback),0)/2;
 const ready=(s,t,week)=>valid(s,t)&&t.status==='active'&&t.members.every(id=>G.opponentReady(s,id,week));
 function state(s){
  if(!s.tagCircuit)s.tagCircuit={version:1,introducedAt:abs(s),review:{},promotions:{},results:[],titleLog:[],settled:[]};
  const c=s.tagCircuit;if(c.version!==1||!c.promotions||!Array.isArray(c.results)||!Array.isArray(c.titleLog)||!Array.isArray(c.settled))throw Error('Unsupported tag-circuit save.');
  c.review??={};c.tournaments??={};
  for(const pid of PROMOTIONS)c.promotions[pid]??={standings:{},title:{holder:null,since:null,defences:0,lastDefended:null}};
  return c;
 }
 // Your tag matches are archived in full in tagBookings.results (the match
 // report's analysis and commentary). This public archive needs the full tape
 // only for the week the match is played: result screen, after-bell, resume.
 // Afterwards it keeps the result, the people and the witnessed evidence that
 // scouting, promos and after-bell context read later.
 const DETAIL=['log','layoutObjectives'];
 const EVIDENCE=new Set(['tag_refused','tag_contact','double_team','illegal_interference','cheap_shot']);
 const detailed=r=>DETAIL.some(k=>r[k]!==undefined)||(Array.isArray(r.events)&&r.events.some(e=>!EVIDENCE.has(e?.id)));
 function lean(r){
  const x={...r};for(const k of DETAIL)delete x[k];
  if(Array.isArray(x.events))x.events=x.events.filter(e=>EVIDENCE.has(e?.id));
  return x;
 }
 function compactArchive(s,now=abs(s)){
  const c=s.tagCircuit;if(!Array.isArray(c?.results))return 0;
  let n=0;
  c.results=c.results.map(r=>r?.player&&r.week<now&&detailed(r)?(n++,lean(r)):r);
  return n;
 }
 function belt(pid){const p=D.PROMOS.find(p=>p.id===pid);return p?{pid,div:'tags',name:p.name+' Tag Team Championship',short:p.name+' tag title',img:'assets/belts/'+ART[pid]+'-tag.webp'}:null;}
 function title(s,pid){const h=s.tagCircuit?.promotions[pid]?.title;return h&&valid(s,team(s,h.holder))?h:null;}
 function changeTitle(s,pid,id,week,how){
  const c=state(s),p=c.promotions[pid],from=p.title.holder,t=id?team(s,id):null;
  if(from===id)return;
  const before=p.title;
  p.title={holder:id,since:id?week:null,defences:0,lastDefended:id?week:null};
  G.recordTitleHistory(s,pid,'tags',before,p.title,week,how);
  c.titleLog.unshift({week,pid,from,to:id,how,name:t?.name||null,members:t?.members.slice()||[]});c.titleLog=c.titleLog.slice(0,80);
 }
 function reconcile(s,week=abs(s)){
  if(!s?.tagCircuit)return;
  const c=state(s);
  for(const pid of PROMOTIONS){const h=c.promotions[pid].title;if(!h.holder)continue;
   const t=team(s,h.holder);
   // Like singles champions, a temporarily unavailable champion retains
   // the title. A dissolved partnership cannot hold a team title.
   if(!valid(s,t)){
    changeTitle(s,pid,null,week,'partnership ended');
    if(t?.owner==='player')G.msgFor(s,{from:'Your road agent',subject:'Tag championship vacated',kind:'info',body:[t.name+' no longer hold the '+belt(pid).name+'.','The partnership ended. Both members must remain a registered team to hold the belts.']});
   }
  }
 }
 function rank(s,pid){
  const p=s.tagCircuit?.promotions[pid];if(!p)return [];
  const champ=title(s,pid)?.holder;
  const rows=(s.tagTeams?.teams||[]).filter(t=>valid(s,t)).map(t=>{
   const row=p.standings[t.id]||{score:18,matches:0,wins:0,losses:0,draws:0};
   const stable=t.owner==='player'?s.identity?.stable:(s.territory?.teams||[]).find(x=>x.id===t.owner)?.name;
   return {...row,id:t.id,name:t.name,members:t.members.slice(),owner:t.owner,stable:stable||'Your stable',owned:t.owner==='player',champion:t.id===champ,status:t.status,ready:ready(s,t,abs(s))};
  }).sort((a,b)=>b.score-a.score||b.wins-a.wins||a.id.localeCompare(b.id));
  const n=rows.length;return rows.map((t,i)=>({...t,position:i+1,slot:i*12<2*n?'main':i*12<5*n?'feature':i*12<9*n?'mid':'opener'}));
 }
 // Loading a save must not give rival managers an extra formation review: only
 // repair existing state. A save that predates tag teams still receives its
 // one-time world introduction through prepare().
 function restore(s){
  if(!s?.tagCircuit)return prepare(s);
  if(!s.worldV4||!s.territory)return null;
  T.reconcile(s);state(s);reconcile(s,abs(s));return null;
 }
 function prepare(s,week=abs(s),notes=null){
  if(!s.worldV4||!s.territory)return null;
  T.reconcile(s);const c=state(s);reconcile(s,week);compactArchive(s,Math.min(week,abs(s)));
  for(const stable of s.territory.teams){
   const existing=T.list(s,stable.id),review=c.review[stable.id];
   const target=stable.roster.length>=8&&week>=c.introducedAt+4?2:1;
   if(existing.length>=target||review!=null&&week-review<4)continue;
   c.review[stable.id]=week;
   const free=stable.roster.filter(id=>T.stableOf(s,id)===stable.id&&!T.teamOf(s,id)&&G.opponentReady(s,id,week));
   const singlesChamp=new Set(D.PROMOS.flatMap(p=>D.DIVISION_ORDER.map(d=>s.territory.titles?.[p.id]?.[d]?.holder)).filter(Boolean));
   const pairs=[];
   for(let i=0;i<free.length;i++)for(let j=i+1;j<free.length;j++){
    const a=worker(s,free[i]),b=worker(s,free[j]);if(!a||!b)continue;
    const bond=s.bonds?.pairs?.[[a.id,b.id].sort().join('|')]?.score||0;
    const value=(a.psych+b.psych)*.18+(a.pro+b.pro)*.16+(a.safe+b.safe)*.1+(a.style===b.style?5:2)+bond*.08-
     (Math.max(0,a.ego-65)+Math.max(0,b.ego-65))*.12-(singlesChamp.has(a.id)?9:0)-(singlesChamp.has(b.id)?9:0);
    pairs.push({a:a.id,b:b.id,value});
   }
   pairs.sort((a,b)=>b.value-a.value||a.a.localeCompare(b.a)||a.b.localeCompare(b.b));
   if(!pairs.length)continue;
   const pair=pairs[0],usedNames=new Set(T.list(s,stable.id,true).filter(t=>t.members.slice().sort().join('|')!==[pair.a,pair.b].sort().join('|')).map(t=>t.name));
   const names=NAMES[stable.id]||[stable.name+' United',stable.name+' Alliance'];
   const name=names.find(n=>!usedNames.has(n))||names[existing.length%names.length]+' '+(T.list(s,stable.id,true).length+1);
   const result=T.create(s,pair.a,pair.b,name,stable.id);
   if(result.team&&notes)notes.push(stable.manager+' formed '+result.team.name+': '+result.team.members.map(id=>worker(s,id)?.name||id).join(' and ')+'.');
  }
  for(const pid of PROMOTIONS){
   const p=c.promotions[pid];
   for(const t of s.tagTeams.teams.filter(t=>valid(s,t))){
    standing(s,pid,t);
   }
   if(!p.title.holder&&LAUNCH.has(pid)&&!c.titleLog.some(h=>h.pid===pid&&h.to)){tournament(s,c,pid,week,notes);continue;}
   if(!p.title.holder){
    const held=new Set(PROMOTIONS.filter(x=>x!==pid).map(x=>c.promotions[x].title.holder).filter(Boolean));
    const candidates=rank(s,pid).filter(t=>!t.owned&&ready(s,team(s,t.id),week));
    if(candidates.length>=2){const t=candidates.find(t=>!held.has(t.id))||candidates[0];changeTitle(s,pid,t.id,week,c.titleLog.some(h=>h.pid===pid)?'vacant award':'inaugural award');if(notes)notes.push(t.name+' were awarded the vacant '+belt(pid).name+'.');}
   }
  }
  return c;
 }
 function reserved(s,t,week,busy,{stories=true}={}){
  const ids=new Set(busy||[]);
  for(const c of [...(s.card||[]),...(s.futureBookings||[])])if(c.eventAbs===week)for(const id of [c.wid,c.rid])if(id)ids.add(id);
  if(stories)for(const story of Object.values(t.booking?.promos||{}).flatMap(p=>p.live||[])){
   for(const beat of story.beats||[])if(!beat.done&&beat.at===week)for(const id of [story.a,story.b,beat.opp])if(id)ids.add(id);
  }
  for(const claim of t.agents?.claimed||[])if(claim.at===week){ids.add(claim.a);ids.add(claim.b);}
  for(const id of root.OfficeProgrammes?.claims(s,t,week)?.cast||[])ids.add(id);
  for(const id of root.OfficeTagBookings?.reserved(s,week)||[])ids.add(id);
  return ids;
 }
 // Hold an announced player tournament opponent and a small rotating pool of
 // genuine ordinary opponents before either AI circuit consumes the date.
 // These are scheduling holds only, not signed player contracts.
 // ordinary:false returns only tournament holds. With occupied (who the AI
 // circuit books without ordinary holds), hold ordinary opponents only for a
 // team that would otherwise be left with fewer than two genuine choices.
 function playerOfferHolds(s,t,week,busy,{ordinary=true,occupied=null}={}){
  const holds=new Set(),taken=reserved(s,t,week,busy),ownTeams=(s.tagTeams?.teams||[]).filter(x=>x.owner==='player'&&ready(s,x,week)&&x.members.every(id=>!taken.has(id)));
  const hold=x=>{for(const id of x.members){holds.add(id);taken.add(id);}};
  // A tournament round outranks the bookers' planned singles storyline beats,
  // exactly as bracketPlan() does for AI-only rounds, but never a firm booking.
  const firm=reserved(s,t,week,busy,{stories:false});
  for(const own of ownTeams)for(const q of tournamentFor(s,own.id)){
   if(q.week!==week)continue;
   const rival=team(s,q.rival);
   if(ready(s,rival,week)&&rival.members.every(id=>!firm.has(id)&&!holds.has(id)))hold(rival);
  }
  if(ordinary)for(const own of ownTeams){
   // The same promotion the weekly fallback offer tries first
   // (OfficeTagBookings.makeOffers): rotate from (week-1)%4, skip ineligible.
   const offset=(week-1)%PROMOTIONS.length,usable=pid=>{const p=s.promoters.find(x=>x.id===pid);return p&&!(p.blacklist>0)&&(!G.eligible||G.eligible(p));};
   const pids=PROMOTIONS.filter(usable),pid=[...PROMOTIONS.slice(offset),...PROMOTIONS.slice(0,offset)].find(pid=>usable(pid)&&rank(s,pid).some(x=>x.id===own.id));
   if(!pid)continue;
   const rows=rank(s,pid),row=rows.find(x=>x.id===own.id);
   const tournamentIds=new Set(Object.values(s.tagCircuit?.tournaments||{}).filter(tn=>tn.week===week).flatMap(tn=>pairings(tn).flatMap(q=>q.pair)));
   const options=rows.filter(x=>!tournamentIds.has(x.id)&&!x.owned&&!x.champion&&ready(s,team(s,x.id),week)&&x.members.every(id=>!taken.has(id))&&pids.some(p=>title(s,p)?.holder!==x.id));
   const recent=(s.tagBookings?.fixtures||[]).filter(c=>c.a===own.id&&c.status!=='cancelled').sort((a,b)=>b.week-a.week).slice(0,2).map(c=>c.b);
   // makeOffer() names a recent or already-contracted opponent only when no
   // fresh team exists. Hold from that same pool, nearest first, so a hold
   // never takes a team out of the AI schedule that the offer would not use.
   const fresh=options.filter(x=>!recent.includes(x.id)),pool=fresh.length?fresh:options;
   pool.sort((a,b)=>Math.abs(a.score-row.score)-Math.abs(b.score-row.score)||a.id.localeCompare(b.id));
   // The unconstrained AI schedule already leaves two choices: hold nobody.
   if(occupied&&pool.filter(x=>x.members.every(id=>!occupied.has(id))).length>=2)continue;
   // Keep two choices where possible, limiting the cost to the AI schedule.
   for(const x of pool.slice(0,2))hold(x);
  }
  return holds;
 }
 function plan(s,t,week,busy){
  if(!s.tagCircuit)return [];
  const taken=reserved(s,t,week,busy),out=[];
  // A launch tournament takes precedence over the bookers' planned singles storyline beats
  // (they work around unavailable wrestlers), never over a firm booking.
  const firm=reserved(s,t,week,busy,{stories:false});
  // Tournament matches are booked first: the same teams sit in every promotion's ranking.
  // Two regular tag bouts a week, as when there were two divisions, rotating across the
  // four promotions, so rival teams stay free for your offers; tournament matches are extra.
  const rotate=PROMOTIONS.slice(week%PROMOTIONS.length).concat(PROMOTIONS.slice(0,week%PROMOTIONS.length)),live=pid=>{const tn=s.tagCircuit.tournaments?.[pid];return !!tn&&['semis','final'].includes(tn.status)&&tn.week===week;};
  const order=[...rotate.filter(live),...rotate.filter(pid=>!live(pid))];
  for(const pid of order){
   const tn=s.tagCircuit.tournaments?.[pid];
   if(tn&&['semis','final'].includes(tn.status)&&tn.week===week){const ms=bracketPlan(s,pid,tn,week,firm);for(const m of ms)m.participants.forEach(id=>taken.add(id));out.push(...ms);continue;}
   if(out.filter(m=>!m.tournament).length>=2)break;
   const rows=rank(s,pid).filter(x=>!x.owned&&ready(s,team(s,x.id),week)&&x.members.every(id=>!taken.has(id)));
   if(rows.length<2)continue;
   const held=title(s,pid),due=held&&!root.OfficeTagBookings?.titleProtection(s,pid,week)&&week-(held.lastDefended??held.since)>=3;
   let a=due?rows.find(x=>x.id===held.holder):null;
   const last=s.tagCircuit.results.filter(m=>m.pid===pid).slice(0,3);
   const priority=x=>week-(x.lastAt??s.tagCircuit.introducedAt)+roll(s,week,pid+'-pick-'+x.id)*2;
   if(!a)a=rows.slice().sort((x,y)=>priority(y)-priority(x)||x.id.localeCompare(y.id))[0];
   const opponents=rows.filter(x=>x.id!==a.id&&x.owner!==a.owner);
   opponents.sort((x,y)=>{
    const repeats=z=>last.filter(m=>[m.a,m.b].includes(a.id)&&[m.a,m.b].includes(z.id)).length;
    return repeats(x)-repeats(y)||priority(y)-priority(x)||x.id.localeCompare(y.id);
   });
   const b=opponents[0];if(!b)continue;
   const onTheLine=!!due&&[a.id,b.id].includes(held.holder);
   const score=x=>x.score+roll(s,week,pid+'-winner-'+x.id)*35+(onTheLine&&x.champion?8:0);
   const winner=score(a)>=score(b)?a.id:b.id;
   const f=roll(s,week,pid+'-finish-'+a.id+'-'+b.id),finish=f<.025?'nc':f<.055?'dq':f<.075?'countout':f<.28?'submission':'pinfall';
   const participants=[...a.members,...b.members];participants.forEach(id=>taken.add(id));
   out.push({id:'tag-'+week+'-'+pid,pid,format:'tag',week,a:a.id,b:b.id,aName:a.name,bName:b.name,aMembers:a.members.slice(),bMembers:b.members.slice(),participants,winner:finish==='nc'?null:winner,finish,title:onTheLine,minutes:onTheLine?14:10});
  }
  return out;
 }
 // ---- Launch tournaments ----
 // Four teams, seeded from the division's ranking (yours only if the promotion would book
 // you): semi-finals one week, the final the next, the winners the first champions. A team
 // that cannot take its place, or does not sign for it, loses by walkover; a match with no
 // decision goes to the higher seed.
 const ROUND={semis:'Tournament semi-final',final:'Tournament final'};
 const pairings=tn=>tn.status==='semis'?tn.semis.map((p,i)=>({pair:p,slot:i})).filter(x=>!tn.winners[x.slot]):tn.status==='final'?[{pair:tn.final,slot:0}]:[];
 const seedOf=(tn,id)=>tn.seeds.indexOf(id);
 function tournament(s,c,pid,week,notes){
  const tn=c.tournaments[pid]??={status:'pending'};
  if(tn.status==='pending'){
   // One launch at a time: the same top teams would be needed by both.
   if(Object.entries(c.tournaments).some(([x,o])=>x!==pid&&['semis','final'].includes(o.status)))return;
   const p=s.promoters.find(x=>x.id===pid);
   const seeds=rank(s,pid).filter(t=>ready(s,team(s,t.id),week+1)&&(!t.owned||G.eligible?.(p))).slice(0,4).map(t=>t.id);
   if(seeds.length<4)return;
   Object.assign(tn,{status:'semis',week:week+1,seeds,semis:[[seeds[0],seeds[3]],[seeds[1],seeds[2]]],winners:[null,null],final:null,log:[]});
   const name=belt(pid).name,names=seeds.map(id=>team(s,id)?.name||id);
   notes?.push(D.PROMOS.find(x=>x.id===pid).name+' launches its tag division: '+names.join(', ')+' meet in a tournament for the first '+name+'.');
   if(seeds.some(id=>team(s,id)?.owner==='player'))G.msg({from:D.PROMOS.find(x=>x.id===pid).voice+', '+D.PROMOS.find(x=>x.id===pid).name,subject:'The '+name+' tournament',kind:'info',
    body:['We are crowning our first tag team champions in a four-team tournament, and your team is in it.','The semi-finals are next week. Watch your tag offers.']});
   return;
  }
  // A round whose week has passed without a result. Two rival teams kept apart by other
  // commitments get one more week; a team that has ended, or a team of yours that did
  // not take up its place, loses by walkover.
  if(['semis','final'].includes(tn.status)&&week>tn.week){
   tn.postponed??={};let later=false;
   for(const {pair,slot} of pairings(tn)){
    const [a,b]=pair,ok=id=>valid(s,team(s,id)),mine=id=>team(s,id)?.owner==='player',key=tn.status+slot;
    if(ok(a)&&ok(b)&&!mine(a)&&!mine(b)&&!tn.postponed[key]){tn.postponed[key]=true;later=true;continue;}
    const winner=!ok(a)?b:!ok(b)?a:mine(a)&&!mine(b)?b:mine(b)&&!mine(a)?a:seedOf(tn,a)<=seedOf(tn,b)?a:b;
    advance(s,c,pid,tn,slot,winner,week,'walkover');
   }
   if(later&&['semis','final'].includes(tn.status))tn.week=week;
  }
 }
 function advance(s,c,pid,tn,slot,winner,week,how){
  if(tn.status==='semis'){
   if(tn.winners[slot])return;tn.winners[slot]=winner;tn.log.push({week,round:'semis',slot,winner,how});
   if(tn.winners.every(Boolean)){tn.status='final';tn.final=tn.winners.slice();tn.week=Math.max(week,tn.week)+1;}
  }else if(tn.status==='final'){
   tn.status='done';tn.champion=winner;tn.log.push({week,round:'final',winner,how});
   changeTitle(s,pid,winner,week,'tournament final');
  }
 }
 // A tournament result, from the circuit or your own match.
 function tournamentResult(s,m,week){
  const c=state(s),q=m.tournament,tn=c.tournaments?.[q?.pid];
  if(!tn||tn.status!==q.round||tn.week!==m.week)return false;
  const match=pairings(tn).find(x=>x.slot===q.slot&&x.pair.includes(m.a)&&x.pair.includes(m.b));if(!match)return false;
  const winner=m.winner||(seedOf(tn,m.a)<=seedOf(tn,m.b)?m.a:m.b);
  advance(s,c,q.pid,tn,q.slot,winner,week,m.winner?m.finish:'seeding');
  return tn.status==='done'&&tn.champion===winner&&q.round==='final';
 }
 // The circuit's own tournament matches this week; any involving your team come to you as offers.
 function bracketPlan(s,pid,tn,week,taken){
  const out=[];
  for(const {pair,slot} of pairings(tn)){
   const [x,y]=pair.map(id=>rank(s,pid).find(r=>r.id===id));
   if(!x||!y||x.owned||y.owned||!ready(s,team(s,x.id),week)||!ready(s,team(s,y.id),week)||[...x.members,...y.members].some(id=>taken.has(id)))continue;
   const score=r=>r.score+roll(s,week,pid+'-tourney-'+r.id)*35;
   const f=roll(s,week,pid+'-tourney-finish-'+slot),finish=f<.25?'submission':'pinfall';
   const participants=[...x.members,...y.members];participants.forEach(id=>taken.add(id));
   out.push({id:'tag-'+week+'-'+pid+'-'+tn.status+'-'+slot,pid,format:'tag',week,a:x.id,b:y.id,aName:x.name,bName:y.name,aMembers:x.members.slice(),bMembers:y.members.slice(),participants,
    winner:score(x)>=score(y)?x.id:y.id,finish,title:tn.status==='final',minutes:tn.status==='final'?16:12,tag:ROUND[tn.status],tournament:{pid,round:tn.status,slot}});
  }
  return out;
 }
 // Your team's place in a tournament this week or next, for the offers.
 function tournamentFor(s,teamId){
  const out=[];
  for(const [pid,tn] of Object.entries(s.tagCircuit?.tournaments||{}))for(const {pair,slot} of pairings(tn)){
   if(!['semis','final'].includes(tn.status)||!pair.includes(teamId))continue;
   out.push({pid,round:tn.status,slot,week:tn.week,rival:pair.find(id=>id!==teamId),label:ROUND[tn.status]});
  }
  return out;
 }
 function forecast(s,week=abs(s)+1){return root.OfficeTerritory.circuitPlan(s,s.territory,week).tags||[];}
 // A team's place on a promotion's ladder, created on first appearance: player teams
 // start at the foot; rival teams from their skill, heat and the booker's taste.
 function standing(s,pid,t){
  const p=state(s).promotions[pid];
  return p.standings[t.id]??={score:t.owner==='player'?18:Math.round(clamp(average(s,t,'heat',50)*.35+average(s,t,'psych')*.28+average(s,t,'ring')*.12+t.members.filter(id=>D.STYLE_PLAN[worker(s,id)?.style]===D.PROMOS.find(p=>p.id===pid).likes).length*3,24,65)),matches:0,wins:0,losses:0,draws:0};
 }
 // A match together: good ones build chemistry, wins and belts build commitment, and the
 // partner who keeps taking the fall starts to wonder why.
 function partnership(s,t,m,details,{win,draw,titleWon}){
  const TT=root.OfficeTagTeams;if(!TT?.relate)return;TT.rel(t);
  const stars=Number(details.stars)||0,chem=stars>=3.5?3:stars>=2.5?2:stars>=1.5?1:-1;
  const fall=!win&&!draw&&t.members.includes(details.loser)?details.loser:null,commitment={};
  for(const id of t.members)commitment[id]=titleWon?6:win?2:draw?0:-1;
  let again=false;if(fall){t.falls??={};t.falls[fall]=(t.falls[fall]||0)+1;again=t.lastFall===fall;t.lastFall=fall;commitment[fall]-=again?3:1;}
  const short=id=>worker(s,id)?.short||id;
  TT.relate(s,t,{chemistry:chem,commitment},(titleWon?'Won the belts together':win?'A win together':draw?'A draw':'A loss together')+' ('+stars+' stars)'+(fall?'; '+short(fall)+' took the fall'+(again?' again':''):'')+'.',m.id+':match');
 }
 function record(s,m,details){
  const c=state(s),week=m.week,a=team(s,m.a),b=team(s,m.b),stars=details.stars;
   const held=title(s,m.pid),titleMatch=m.title&&held&&[m.a,m.b].includes(held.holder);
   let titleChanged=false;
   if(titleMatch){
    const transfers=m.winner&&['pinfall','submission'].includes(m.finish)&&m.winner!==held.holder;
    if(!transfers)G.recordTitleHistory(s,m.pid,'tags',held,held,week,'match',m.winner===held.holder?'win':'retained');
    held.defences++;held.lastDefended=week;
    if(transfers){changeTitle(s,m.pid,m.winner,week,'match');titleChanged=true;}
   }
   // Scores before the result, so both sides move by the same amount in opposite directions.
   const before={[a.id]:standing(s,m.pid,a).score,[b.id]:standing(s,m.pid,b).score};
   for(const t of [a,b]){
    // A team formed this week can work before the weekly ladder registration.
    const r=standing(s,m.pid,t),win=m.winner===t.id,draw=m.winner===null;
    r.matches++;r.wins+=win?1:0;r.losses+=!win&&!draw?1:0;r.draws+=draw?1:0;r.lastAt=week;
    // A loss costs what a win earns, so the ladder ranks results, not how often a team works:
    // your team, booked a few times a season, can climb past rivals who work every week.
    // Beating a team above you is worth more, and losing to a team below you costs more.
    const other=t.id===a.id?b.id:a.id,winnerId=win?t.id:other,loserId=win?other:t.id;
    const swing=draw?0:Math.round(Math.max(1,Math.min(9,4+(before[loserId]-before[winnerId])/8)));
    r.score=Math.round(clamp(r.score+(win?swing:-swing)+Math.max(0,stars-3)));
    t.record.matches++;t.record.wins+=win?1:0;t.record.losses=(t.record.losses||0)+(!win&&!draw?1:0);t.record.draws=(t.record.draws||0)+(draw?1:0);
    const agency=s.territory.teams.find(x=>x.id===t.owner);if(agency&&!draw){if(win)agency.wins++;else agency.losses++;}
    partnership(s,t,m,details,{win,draw,titleWon:titleChanged&&win});
   }
   const crowned=m.tournament?tournamentResult(s,m,week):false;
   if(crowned)titleChanged=true;
   const result={...m,...details,title:!!titleMatch||crowned,titleChanged};
   c.results.unshift(result);c.results=c.results.slice(0,48);c.settled.push(m.id);c.settled=c.settled.slice(-512);
   // The weekly circuit card reads results, people and stars, not the tape.
   if(s.territory.lastResults?.week===week){s.territory.lastResults.tagMatches??=[];s.territory.lastResults.tagMatches.push(result.player?lean(result):result);}
  return result;
 }
 function settle(s,week,matches,reports){
  if(week!==abs(s))return;
  const c=state(s),occupied=new Set([...(s.territory.lastResults?.matches||[]),...(s.territory.lastResults?.tagMatches||[])].flatMap(m=>m.participants||[m.a,m.b]));
  s.territory.lastResults.tagMatches??=[];
  for(const m of matches){
   if(m.week!==week||c.settled.includes(m.id))continue;
   const a=team(s,m.a),b=team(s,m.b);
   if(!a||!b||a.owner==='player'||b.owner==='player'||a.owner===b.owner||!ready(s,a,week)||!ready(s,b,week)||
    a.members.join('|')!==m.aMembers.join('|')||b.members.join('|')!==m.bMembers.join('|')||new Set(m.participants).size!==4||m.participants.some(id=>occupied.has(id))){
    reports.push((D.PROMOS.find(p=>p.id===m.pid)?.name||m.pid)+': a tag bout was cancelled because its participants were unavailable.');continue;
   }
   const quality=m.participants.reduce((n,id)=>{const w=worker(s,id);return n+w.ring*.55+w.psych*.45-(w.fatigue||0)*.3;},0)/4;
   // Chemistry shows in the work: a pair who click put on a better match (at most half a star either way).
   const chem=([a,b].reduce((n,t)=>n+(T.rel?.(t)?.chemistry??50),0)/2-50)/100;
   const stars=clamp(Math.round((2.6+(quality-65)/50+chem+(roll(s,week,m.id+'-quality')-.5)*.7)*4)/4,.5,5);
   const condition={},sideOf=id=>m.aMembers.includes(id)?'a':'b',safe=w=>Number.isFinite(w?.safe)?w.safe:60;
   for(const id of m.participants){
    // No actual tag tape exists for an AI bout. Both partners are
    // estimated to work half the match and support from the apron half.
    const workloadMinutes=G.tagWorkloadMinutes(m.minutes*30,m.minutes*30);
    const w=worker(s,id),stamina=Math.round(clamp(100-(w.fatigue||0)*.7-m.minutes*1.6-(roll(s,week,m.id+id)-.5)*10));
    const fatigueGain=G.matchFatigue(w,{minutes:workloadMinutes,plan:'story',evidence:{stamina:{w:stamina}}},'w');
    // The same rare-injury estimate and length as a singles circuit bout, measured
    // against the less safe of the two opponents.
    const opponents=(sideOf(id)==='a'?m.bMembers:m.aMembers).map(x=>worker(s,x));
    const risk=clamp(.002+Math.max(0,65-Math.min(...opponents.map(safe)))*.00012+Math.max(0,55-safe(w))*.0001+
     Math.max(0,25-stamina)*.00014+Math.max(0,m.minutes-12)*.00025+(w.niggle?.003:0),.002,.025);
    const injury=roll(s,week,m.id+'-injury-'+id)<risk?1+Math.min(2,w.wear?.body||0):0;
    condition[id]={stamina,workloadMinutes,fatigueGain,fatigue:clamp((w.fatigue||0)+fatigueGain),injury};occupied.add(id);
   }
   // Each wrestler's record, fatigue and injury through the singles circuit settlement.
   for(const id of m.participants)root.OfficeTerritory.settleCircuitCondition(s,week,{stars,condition:{[id]:condition[id]}},m.winner===m[sideOf(id)]?id:null);
   const result=record(s,m,{stars,condition}),titleChanged=result.titleChanged,titleMatch=result.title;
   G.recordCareerBout(s,{id:'circuit-tag:'+m.id,week,pid:m.pid,format:'tag',a:m.aMembers,b:m.bMembers,winner:m.winner===m.a?'a':m.winner===m.b?'b':null,stars});
   const name=D.PROMOS.find(p=>p.id===m.pid).name,winner=m.winner===a.id?a:b,loser=m.winner===a.id?b:a;
   for(const id of m.participants)if(condition[id].injury)reports.push(name+': '+(worker(s,id)?.name||id)+' picked up an injury in a tag bout. Expected absence: '+condition[id].injury+' week(s).');
   // A stable's standing moves with its team's result, as it does with a singles result.
   if(m.winner)for(const t of [a,b]){const agency=s.territory.teams.find(x=>x.id===t.owner);if(agency)agency.rep=G.clamp(agency.rep+(m.winner===t.id?2:-1),10,95);}
   reports.push(name+': '+(m.winner?winner.name+' defeated '+loser.name+' by '+m.finish:a.name+' v '+b.name+' ended without a decision')+(titleChanged?' to win the '+belt(m.pid).name:titleMatch?' in a tag title defence':' in the tag division')+'.');
  }
 }
 root.OfficeTagCircuit={PROMOTIONS,LAUNCH,tournamentFor,enabled:pid=>PROMOTIONS.includes(pid),prepare,restore,reconcile,rank,belt,title,forecast,plan,settle,record,worker,compactArchive};
 const decide=B.decide;
 B.decide=function(s,t,week,busy){
  const copy=JSON.parse(JSON.stringify({...s,territory:t}));
  prepare(copy,week);
  const base=new Set(busy||(s.card||[]).map(c=>c.rid));
  const book=(world,holds)=>{
   const taken=new Set([...base,...holds]);
   const tags=plan(world,world.territory,week,taken);
   for(const c of [...(s.card||[]),...(s.futureBookings||[])])if(c.eventAbs===week)for(const id of [c.wid,c.rid])if(id)taken.add(id);
   for(const id of root.OfficeTagBookings?.reserved(s,week)||[])taken.add(id);
   for(const m of tags)for(const id of m.participants)taken.add(id);
   const result=decide.call(this,world,world.territory,week,taken);
   return {...result,tags};
  };
  // A player tournament round is always held. Book the week without ordinary
  // holds first; take opponents out of the AI schedule only when that week
  // would leave a player team without two genuine choices. Deterministic, so
  // the forecast and the settled week agree.
  const fixed=playerOfferHolds(copy,copy.territory,week,base,{ordinary:false});
  const trial=book(JSON.parse(JSON.stringify(copy)),fixed);
  const occupied=new Set([...(trial.bill||[]).flatMap(m=>[m.a?.id,m.b?.id]),...trial.tags.flatMap(m=>m.participants)].filter(Boolean));
  const holds=playerOfferHolds(copy,copy.territory,week,base,{occupied});
  return holds.size>fixed.size?book(copy,holds):trial;
 };
})(typeof window!=='undefined'?window:globalThis);
