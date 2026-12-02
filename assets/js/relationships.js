/* THE OFFICE v0.3.11 — the locker room.
   Bonds and grudges between wrestlers, grown from what they remember: the matches they had,
   the cars they shared, who got the main event and who sat at home. Tracked for your stable
   and for the people your wrestlers face. Friends make better matches; enemies make real ones;
   and a grudge left to fester has consequences. Everything is deterministic from the save. */
(function installLockerRoom(root){'use strict';
 const G=root.OfficeGame,D=root.OfficeData,Mem=root.OfficeMemory,Room=root.OfficeRoom;
 const clamp=(n,a=-100,b=100)=>Math.max(a,Math.min(b,Math.round(n)));
 const pairKey=(a,b)=>[a,b].sort().join('|');
 const who=id=>G.W(id)||G.F(id);
 const short=id=>who(id)?.short||id;
 const week=()=>G.abs();

 function state(s=G.S){
  if(!s)return null;
  const b=s.bonds&&typeof s.bonds==='object'?s.bonds:(s.bonds={});
  b.pairs??={};b.lastScene??=-99;b.leaks??={};b.grudges??={};b.done??={};
  return b;
 }
 function get(a,b){return state()?.pairs[pairKey(a,b)]||null}
 function score(a,b){return get(a,b)?.score||0}
 function label(n){return n>=70?'Close friends':n>=35?'Allies':n<=-70?'Bitter enemies':n<=-35?'Rivals':null}
 // Move a bond and record why. Each reason is kept once per source so replays and reloads never double-count.
 function shift(a,b,d,kind,text,source,role){
  const st=state();if(!st||!a||!b||a===b||!d)return null;
  const k=pairKey(a,b),p=st.pairs[k]??={score:0,since:week(),history:[],betrayed:false};
  if(source){if(st.done[source+'|'+k])return null;st.done[source+'|'+k]=1;}
  // Shadow the accepted event before changing the legacy score so the first
  // migration cannot count this event once in its seed and again as evidence.
  bpObserve(G.S,a,b,d,kind,source,role);
  const before=p.score;p.score=clamp(p.score+d);
  if(d<0)p.bpHarm=(Number.isFinite(p.bpHarm)?p.bpHarm:0)+Math.abs(d);
  p.history.unshift({week:week(),kind,text,d});p.history=p.history.slice(0,6);
  if(kind==='betrayal')p.betrayed=true;
  return {before,after:p.score};
 }
 // Who a wrestler is close to and who they cannot stand, strongest first, with the reason behind it.
 function list(id){
  const st=state();if(!st)return [];
  return Object.entries(st.pairs).filter(([k,p])=>k.split('|').includes(id)&&Math.abs(p.score)>=15)
   .map(([k,p])=>{const other=k.split('|').find(x=>x!==id);return {other,name:who(other)?.name||other,score:p.score,label:label(p.score)||(p.score>0?'Getting on':'Some friction'),reason:p.history[0]?.text||'',betrayed:p.betrayed}})
   .sort((a,b)=>Math.abs(b.score)-Math.abs(a.score));
 }
 const inStable=id=>!!G.W(id);

 // ---------------------------------------------------------------------------------------------
 // After a match: the bond between your wrestler and their opponent moves with what happened,
 // read from the memory the match left behind.
 const MATCH_BOND={breakthrough:[14,'The match of their lives together.'],hurt:[-18,'A bad landing that one of them has not forgiven.'],
  humiliation:[-12,'A clean loss that still rankles.'],protected:[5,'A loss that was handled with care.'],rebellion:[-30,'A finish broken in front of everyone.'],
  discipline:[10,'Refused to go into business against the other.'],chemistry:[8,'An agreed match that came together beautifully.']};
 G.registerResultStage('relationships',originalApply=>function(c,fin){
  // v0.3.12 Once per contract: a result applied again (a reload, a replay) must not move a bond twice.
  const seen=!!(c&&G.S?.history?.some(h=>h.cid===c.id));
  const out=originalApply(c,fin);
  try{if(!seen&&c&&fin&&G.S){afterMatch(c,fin,out);if(G.isTag?.(c))afterTag(c,fin,out);}}catch(e){G.reportError('relationships/match',e)}
  return out;
 });
 // Partners share the night: a good match or a win draws them closer, a poor
 // showing strains things. The legal pair at the bell is handled by afterMatch.
 function afterTag(c,fin,out){
  const won=fin.outcome!=='nc'&&!!(fin.outcome==='double'||D.FINISHES[c.finish]?.win);
  for(const side of ['w','f']){
   const [a,b]=c.sides[side].members,mine=side==='w';
   const sideWon=fin.outcome==='nc'?null:mine?won:!won;
   let d=(fin.stars>=3.5?4:fin.stars>0&&fin.stars<=1.5?-3:0)+(sideWon===true?2:sideWon===false?-1:0);
   if(!d)continue;
   const r=shift(a,b,d,'match',d>0?'A good night as partners.':'A tag match that went badly for both of them.',c.id+':partners');
   if(r&&mine&&Math.abs(d)>=3){const x=G.W(a),y=G.W(b);if(x&&y)out.push({text:x.short+' and '+y.short+(d>0?' came away closer as partners.':' came away frustrated with each other.'),tone:Math.sign(d)});}
  }
 }
 function afterMatch(c,fin,out){
  const w=G.W(c.wid),f=G.F(c.rid);if(!w||!f)return;
  // v0.3.12 An agreed match that came together is remembered here, before the bond is read, so the
  // chemistry it built counts the first time (the match screen's later note of it is the same memory).
  const beats=fin.evidence?.beats;
  if(beats?.length&&fin.stars>=3.5&&beats.filter(b=>b.status==='achieved').length>=3&&!beats.some(b=>b.status==='missed'))
   Mem?.remember(w.id,'chemistry',w.short+' remembers how well the agreed match with '+f.short+' came together.',f.id,3,4,c.id+':chemistry');
  const mem=Mem?.view(w.id).entries.filter(e=>e.against===f.id&&String(e.id).startsWith(c.id))||[];
  // The rating first, then the memory, so the reason on the profile is the one that mattered.
  if(fin.stars>=3.5)shift(w.id,f.id,6,'match','A good night’s work together.',c.id+':stars');
  else if(fin.stars>0&&fin.stars<=1.5)shift(w.id,f.id,-4,'match','A match that never got going.',c.id+':stars');
  // A long feud stops being business.
  const feud=G.feud?.(w.id,f.id);if(feud&&!feud.closed&&feud.heat>=50)shift(w.id,f.id,-6,'feud','The feud has stopped being business.',c.id+':feud');
  for(const e of mem){const m=MATCH_BOND[e.kind];if(m)shift(w.id,f.id,m[0],e.kind==='rebellion'?'betrayal':e.kind,m[1],c.id+':'+e.kind,e.kind==='rebellion'?'actor':undefined);}
  // Betrayal from the other side: a friend with an ego, beaten clean, turns after the bell.
  const was=score(w.id,f.id),wonClean=c.finish==='win_clean'&&root.OfficeOutcome.promiseVerdict(c,fin,'win')&&root.OfficeOutcome.promiseVerdict(c,fin,'clean');
  // A post-bell angle agreed before the match (older saves only) has first call on the scene;
  // do not also invent a betrayal that could contradict it. Otherwise the turn happens at the bell,
  // and the after-bell segment opens on it rather than offering an angle.
  if(wonClean&&!fin.injury&&!fin.foeHurt&&!fin.evidence?.injured?.w&&!fin.evidence?.injured?.f&&was>=35&&(f.ego||50)>=72&&!(c.afterPlan&&c.afterPlan!=='none')&&
    !G.S.bonds.done[c.id+':turn']){
   G.S.bonds.done[c.id+':turn']=1;
   shift(w.id,f.id,-45,'betrayal',f.short+' turned on '+w.short+' after losing clean.',c.id+':turned','victim');
   w.fatigue=G.clamp((w.fatigue||0)+10);w.morale=G.clamp((w.morale||50)-5);
   const fd=G.feud?.(w.id,f.id);if(fd&&!fd.closed)fd.heat=G.clamp(fd.heat+10);
   Mem?.remember(w.id,'betrayed',w.short+' remembers '+f.short+', a friend, attacking them after the bell.',f.id,-2,-10,c.id+':betrayed');
   const line=f.short+' shook '+w.short+'’s hand at the bell, then hit them from behind. Friends, apparently, until somebody loses clean.';
   out?.push?.({text:'Locker room: '+line,tone:-1});
   G.msg?.({from:'Your road agent',subject:f.short+' turned on '+w.short,kind:'info',body:['“'+line+'”',w.short+' is sore and angry: fatigue +10, morale −5. The rivalry between them has heated up.']});
  }
 }

 // ---------------------------------------------------------------------------------------------
 // In Dennis's room: friends cooperate and make a better match; enemies dig in, and it looks real.
 // A leaked plan costs the wrestler whose plan it was.
 if(Room?.begin){
  const begin0=Room.begin;
  Room.begin=function(c,w,f,p,opts){
   const st=begin0(c,w,f,p,opts);
   try{
    const b=G.S?state():null,n=b?score(w.id,f.id):0,say=t=>st.log.push({who:'Dennis',side:'agent',text:t,kind:'agent'});
    const advice=bpPlanningAdvice(G.S,w.id,f.id,w.short,f.short);
    // Personal regard is descriptive; only witnessed professional trust
    // changes initial willingness. No crowd, heat or rating bonus here.
    if(label(n))st.bond={score:n,label:label(n)};
    const work=bpWorkingRelationship(G.S,w.id,f.id);
    if(work.w.delta||work.f.delta){
     st.mood.w+=work.w.delta;st.mood.f+=work.f.delta;
     st.workingRelationship=work;
    }
    if(advice){st.relationshipAdvice=advice;say(advice.text);}
    else if(n>=35)say(w.short+' and '+f.short+' get on away from the ring. That alone doesn’t tell us how tonight will go.');
    else if(n<=-35)say(w.short+' and '+f.short+' have personal history. Keep the layout professional; don’t assume either will make trouble.');
    const leak=b?.leaks[w.id];
    if(leak&&!leak.used){leak.used=c.id;st.mood.w-=4;st.fx.crowd=(st.fx.crowd||0)-2;
     say('Bad news. '+f.short+' knows what '+w.short+' had planned. Somebody talked. I asked around: it was '+short(leak.by)+'.');
     shift(w.id,leak.by,-20,'betrayal',short(leak.by)+' leaked '+short(w.id)+'’s plan to '+f.short+'.','leak:'+c.id,'victim');
     Mem?.remember(w.id,'betrayed',w.short+' remembers '+short(leak.by)+' leaking their plan to '+f.short+'.',null,-2,0,'leak:'+c.id);}
   }catch(e){G.reportError('relationships/backstage',e)}
   return st;
  };
 }

 // ---------------------------------------------------------------------------------------------
 // The week: shared journeys, jealousy, and one backstage scene at most every other week.
 const originalEnd=G.endWeek;
 G.endWeek=function(...args){
  const s=G.S,wk=s?{season:s.season,week:s.week}:null,played=s?s.card.map(c=>({...c})):[];
  const fairness=s&&wk?bpFairSnapshot(s,wk):null;
  const out=originalEnd(...args);
  try{if(s&&wk){weekly(wk,played,fairness);G.save();}}catch(e){G.reportError('relationships/weekly',e)}
  return out;
 };
 function weekly(wk,played,fairness){
  const s=G.S,b=state(),now=week(),roster=s.roster.slice();
  const playedAt=(wk.season-1)*16+wk.week;
  const workedThisWeek=new Set(s.history.filter(h=>h.season===wk.season&&h.week===wk.week).flatMap(h=>h.members?.w||[h.wid]));
  for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++){
   const a=roster[i],c=roster[j],tag=wk.season+'-'+wk.week;
   // Shared journeys bring people together, unless both of them want the front seat.
   if(workedThisWeek.has(a.id)&&workedThisWeek.has(c.id)&&!bpTravelApart(s,a.id,c.id,playedAt)){
    if((a.ego||0)>=70&&(c.ego||0)>=70)shift(a.id,c.id,-2,'van','Two big egos in one van.','travel:'+tag);
    else shift(a.id,c.id,3,'travel','Shared the drive to the shows.','travel:'+tag);
   }
   // BP6 compares sustained opportunity gaps outside this travel loop.
  }
  bpPruneTravel(s,now);
  bpFairWeek(s,fairness);
  bpDisputeStore(s,now);
  bpGossipWeek(s,now);
  boilOver(now);
  bpRetentionWeek(s,now);
  if(now-b.lastScene>=2){const sc=scene();if(sc){G.msg?.(sc);b.lastScene=now;}}
 }
 // BP8: pair-scoped dispute lifecycle; migrate legacy actor-keyed records.
 function bpDisputeStore(s,now){
  const b=state(s),raw=b.grudges,rows={};
  for(const [key,g] of Object.entries(bpObject(raw)?raw:{})){
   if(!bpObject(g))continue;
   const legacy=!key.includes('|'),origin=legacy?key:g.origin,target=g.against;
   if(!bpKey(origin,target))continue;
   const pair=pairKey(origin,target);if(!legacy&&key!==pair)continue;
   const due=Number.isInteger(g.due)?g.due:now,opened=Number.isInteger(g.opened)?g.opened:due-2;
   const row=legacy?{origin,against:target,opened,due,resolved:!!g.resolved,harm:b.pairs[pair]?.bpHarm||0,cause:'legacy disagreement',
    closed:g.resolved?Math.min(now,due):null,outcome:g.resolved?'legacy resolved':null,legacy:true}:g;
   if(!rows[pair]||rows[pair].resolved&&!row.resolved)rows[pair]=row;
  }
  b.grudges=rows;return rows;
 }
 function bpDisputes(s){
  return Object.entries(s?.bonds?.grudges||{}).flatMap(([key,g])=>{
   if(!bpObject(g))return [];
   const origin=key.includes('|')?g.origin:key;if(!bpKey(origin,g.against))return [];
   return [{origin,against:g.against,opened:g.opened??g.due-2,due:g.due,cause:g.cause||'legacy disagreement',
    status:g.resolved?(g.outcome||'resolved'):'open',closed:g.closed??null}];
  });
 }
 function bpCloseDispute(s,g,now,outcome,finishInbox=true){
  if(!g||g.resolved)return;
  g.resolved=true;g.closed=now;g.outcome=outcome;
  g.harm=s.bonds.pairs[pairKey(g.origin,g.against)]?.bpHarm||0;
  for(const r of bpGossipRecords(s))if(r.origin===g.origin&&r.subject===g.against)r.closed=true;
  if(finishInbox)for(const m of s.inbox||[]){
   if(m.dtype!=='bond_grudge'||m.answer||m.args?.[0]!==g.origin||m.args?.[1]!==g.against||(m.disputeAt!=null?m.disputeAt!==g.opened:!g.legacy))continue;
   m.answer='expired';m.read=true;
   m.outcome=outcome==='escalated'?'The deadline passed. The disagreement has already escalated.':outcome==='departed'?'One of them has left the stable. The decision is closed.':'The immediate disagreement has eased. No decision is needed.';
  }
 }
 function bpDirectionalConcern(s,a,b,now){
  const p=bpOwn(s.bonds?.pairs,pairKey(a,b)),r=bpRead(s,a,b);
  if(!r||!p||r.evidence.length<2)return false;
  const current=bpFairness(s,a,b);
  const fair=!!(current&&(current.opportunity||current.workload||current.payConcern));
  const hurt=r.trust<=45&&r.resentment>=16;
  const envy=fair&&r.jealousy>=12&&r.resentment>=6;
  const recent=(p.history||[]).filter(h=>h.d<0&&now-h.week<=6&&now>=h.week);
  const events=r.evidence.filter(e=>String(e).endsWith(':corner-failed')||String(e).endsWith(':mouth-credit'));
  const repeated=(r.resentment>=10||r.jealousy>=10&&r.resentment>=8)&&events.length>=2&&recent.some(h=>['corner_failed','credit_conflict'].includes(h.kind));
  return (hurt||envy||repeated)&&recent.length>0;
 }
 function bpDisputeCandidate(s,now){
  const bonds=state(s),rows=bpDisputeStore(s,now),roster=s.roster.slice().sort((a,b)=>a.id<b.id?-1:1),choices=[];
  if(Object.values(rows).filter(g=>!g.resolved).length>=2)return null;
  for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++){
   const x=roster[i],y=roster[j],key=pairKey(x.id,y.id),p=bonds.pairs[key],prior=rows[key];
   if(!p||prior&&!prior.resolved)continue;
   const xConcern=bpDirectionalConcern(s,x.id,y.id,now),yConcern=bpDirectionalConcern(s,y.id,x.id,now);
   if(p.score>-25&&!xConcern&&!yConcern)continue;
   if(prior&&(now-(prior.closed??prior.due)<4||(p.bpHarm||0)-(prior.harm||0)<8))continue;
   const r=bpRead(s,x.id,y.id),v=bpRead(s,y.id,x.id);
   const pressure=(w,rel)=>(w.ego||0)+rel.resentment+rel.jealousy*.5;
   const [actor,target]=xConcern!==yConcern?(xConcern?[x,y]:[y,x]):pressure(x,r)>=pressure(y,v)?[x,y]:[y,x];
   choices.push({a:actor,v:target,key,p,prior});
  }
  choices.sort((x,y)=>x.p.score-y.p.score||(x.key<y.key?-1:1));
  return choices[0]||null;
 }
 function boilOver(now){
  const s=G.S,b=state(),roster=new Map(s.roster.map(w=>[w.id,w])),rows=bpDisputeStore(s,now);
  let escalated=false;
  for(const g of Object.values(rows).sort((a,b)=>a.due-b.due||(a.origin<b.origin?-1:1))){
   if(g.resolved)continue;
   const a=roster.get(g.origin),v=roster.get(g.against);
   if(!a||!v){bpCloseDispute(s,g,now,'departed');continue;}
   const bond=score(a.id,v.id);
   if(bond>-25&&!bpDirectionalConcern(s,a.id,v.id,now)){bpCloseDispute(s,g,now,'eased');continue;}
   if(now<g.due||escalated)continue;
   const id='dispute:'+a.id+':'+v.id+':'+g.opened;
   if(bond>-25){
    // A grievance among friends is not grounds to invent an assault or leak.
    a.morale=G.clamp((a.morale??50)-4);a.loyal=G.clamp((a.loyal??50)-3);
    G.msg?.({from:'Your road agent',subject:a.short+' is still unhappy',kind:'info',body:['The concern involving '+v.short+' was not resolved. '+a.short+' is still working, but feels let down by management. Morale −4, loyalty −3.']});
   }else if((a.ego||0)>=70&&(a.loyal??55)<60){
    v.fatigue=G.clamp((v.fatigue||0)+15);v.morale=G.clamp((v.morale||50)-6);
    shift(a.id,v.id,-35,'betrayal',a.short+' jumped '+v.short+' in the car park.',id+':jump','actor');
    Mem?.remember(v.id,'betrayed',v.short+' remembers being jumped in the car park by '+a.short+', a stablemate.',null,-3,0,id+':jump');
    G.msg?.({from:'Your road agent',subject:a.short+' jumped '+v.short,kind:'info',body:['“It finally went off. '+a.short+' waited by '+v.short+'’s car after the show. I’ve split them up, but '+v.short+' is in a state.”',v.short+': fatigue +15, morale −6. Those two are not getting in a car together again.']});
   }else if(!b.leaks[v.id]||b.leaks[v.id].used){
    b.leaks[v.id]={by:a.id,week:now,dispute:id};
    shift(a.id,v.id,-10,'leak',a.short+' has been talking about '+v.short+' to the other locker room.',id+':leak');
   }else G.msg?.({from:'Your road agent',subject:'The disagreement has not gone away',kind:'info',body:[a.short+' is still unhappy with '+v.short+'. I have kept them apart for now.']});
   bpCloseDispute(s,g,now,'escalated');escalated=true;
  }
 }
 // ---------------------------------------------------------------------------------------------
 // Backstage scenes. Each is a decision in the inbox, chosen from the strongest live situation.
 function scene(){
  const s=G.S,b=state(),roster=s.roster,now=week();
  const pending=new Set(s.inbox.filter(m=>String(m.dtype).startsWith('bond_')&&!m.answer).map(m=>m.dtype));
  // A sustained retention concern takes priority over a new social scene.
  const retention=bpRetentionOffer(s,now);if(retention)return retention;
  // 1. A grudge between stablemates: settle it now, or it festers.
  const candidate=bpDisputeCandidate(s,now);
  if(candidate){
    const {a,v,key,p,prior}=candidate;
    const cause=p.history?.find(h=>h.d<0)?.kind||'disagreement';
   const directionalOnly=p.score>-25;
    b.grudges[key]={origin:a.id,against:v.id,opened:now,due:now+3,resolved:false,harm:p.bpHarm||0,cause,closed:null,outcome:null};
    bpStartGossip(s,a.id,v.id,now);
    const circleAdvice=bpCircleAdvice(s,a.id,v.id);
    const mediator=bpMediator(s,a.id,v.id);
    const fairnessAdvice=bpFairAdvice(s,a.id,v.id);
    const exchange=bpDisputeExchange(s,a,v,now);
    const travel=bpTravelEligible(s,a.id,v.id,now);
    return {from:a.name,subject:a.short+' and '+v.short+' need sorting out',kind:'decision',dtype:'bond_grudge',args:[a.id,v.id],disputeAt:now,
     body:[bpComplaint(s,a,v,now)?.text||'“I’m not sharing a dressing room with '+v.short+' again. Ask anyone why.”',...exchange,'Road agent: '+(p.history?.find(h=>h.d<0)?.text||'They have history.')+(directionalOnly?' Leave it and they may lose faith in management.':' Leave it and it will come out somewhere you don’t want it.'),...(prior?['Road agent: this is a fresh grievance since the previous settlement.']:[]),...(circleAdvice?['Road agent: '+circleAdvice]:[]),...(fairnessAdvice?['Road agent: '+fairnessAdvice]:[]),...(mediator?['Road agent: '+mediator.name+' has earned the trust of both of them. Might be worth asking for a quiet word.']:[])],
     options:[{id:'sit',label:'Sit them down together',hint:'Clears the air if they are professionals. Makes it worse if they are not.'},
      {id:'bonus',label:'Give '+a.short+' £60 and a word',hint:'£60. Buys calm, not friendship.'},
      ...(mediator?[{id:'mediate:'+mediator.id,label:'Ask '+mediator.name+' to mediate',hint:'Free. A trusted colleague can help them reach a truce, not force a friendship.'}]:[]),
      ...(travel?[{id:'travel_apart',label:'Agree three weeks of separate travel',hint:'Free. Stops shared-journey bonding and van arguments for this pair; no booking changes. A practical truce, not a friendship.'}]:[]),
      {id:'leave',label:'Let them sort it out',hint:directionalOnly?'Free. The unresolved grievance may damage morale and loyalty.':'Free. It may come out in a car park, or in a leak to the other side.'}]};
  }
  // An earned mentoring opportunity takes precedence over routine social requests.
  if(!pending.has('bond_mentor')){const offer=bpMentorOffer(s,now);if(offer)return offer;}
  // 2. A grudge with someone on the other side: settle it in the ring, or talk them down.
  for(const w of roster){
   if(pending.has('bond_score'))break;
   const foe=list(w.id).filter(r=>r.score<=-25&&!G.W(r.other)&&G.F(r.other)&&!b.done['score:'+pairKey(w.id,r.other)])[0];
   if(foe){
    b.done['score:'+pairKey(w.id,foe.other)]=1;const f=G.F(foe.other);
    return {from:w.name,subject:w.short+' wants another go at '+f.short,kind:'decision',dtype:'bond_score',args:[w.id,f.id],
     body:['“I want '+f.short+' again. Not for the money. Get me back in there.”','Road agent: '+(foe.reason||'There is history.')],
     options:[{id:'settle',label:'Settle it in the ring',hint:'The rivalry heats up and the promoters will want the rematch. It will not be friendly.'},
      {id:'cool',label:'Talk '+w.short+' down',hint:w.short+' is not happy about it, but the grudge eases.'},
      {id:'leave',label:'Leave it',hint:'Nothing changes. For now.'}]};
   }
  }
  // 3. A friend who is a free agent: your wrestler vouches for them.
  for(const w of roster){
   const mate=s.free.filter(x=>score(w.id,x.id)>=30).sort((x,y)=>score(w.id,y.id)-score(w.id,x.id))[0];
   if(mate&&!pending.has('bond_vouch')&&!b.done['vouch:'+mate.id]){
    b.done['vouch:'+mate.id]=1;
    return {from:w.name,subject:'Sign '+mate.short+'?',kind:'decision',dtype:'bond_vouch',args:[w.id,mate.id],
     body:['“'+mate.name+' is looking for work. I’ve been in there with '+mate.short+'. You won’t find anyone more reliable on the road.”','Road agent: '+(get(w.id,mate.id)?.history[0]?.text||'They get on.')],
     options:[{id:'talk',label:'Ask '+w.short+' to make the introduction',hint:mate.short+'’s signing fee drops by a fifth. '+w.short+' is pleased.'},
      {id:'later',label:'Not now',hint:w.short+' is a little disappointed.'}]};
   }
  }
  // 5. Close friends in the stable want to look out for each other.
  for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++){
   const a=roster[i],c=roster[j];
   if(score(a.id,c.id)>=50&&!pending.has('bond_friends')&&!b.done['friends:'+pairKey(a.id,c.id)]&&now-(b.lastFriends??-99)>=8&&!bpTrainingPairs(s).some(k=>k.split('|').some(id=>id===a.id||id===c.id))){
    b.lastFriends=now;
    b.done['friends:'+pairKey(a.id,c.id)]=1;
    return {from:a.name,subject:a.short+' and '+c.short,kind:'decision',dtype:'bond_friends',args:[a.id,c.id],
     body:['“'+c.short+' and I have been working out together. We want to run our own drills on the off days, if that’s all right.”','Road agent: they get on, and it shows.'],
     options:[{id:'yes',label:'Let them train together',hint:'Both lose a little fatigue each week together. Their bond grows.'},
      {id:'no',label:'Keep them on their own programmes',hint:'Both are disappointed.'}]};
   }
  }
  return null;
 }
 const originalAnswer=G.answer;
 G.answer=function(mid,opt){
  const s=G.S,m=s?.inbox.find(x=>x.id===mid);
  // The car-park row between two stablemates (an existing inbox decision) leaves a mark on their bond.
  if(m&&m.dtype==='clash'&&!m.answer){
   const out=originalAnswer(mid,opt);
   if(m.answer){const [x,y]=m.args;shift(x,y,opt==='fine'?-8:-14,'row','Had to be pulled apart in the car park.','clash:'+mid);}
   return out;
  }
  if(!m||!String(m.dtype).startsWith('bond_'))return originalAnswer(mid,opt);
  if(m.answer)return null;
  if(!m.options.some(o=>o.id===opt))return 'Choose one of the available responses.';
  const [aid,bid]=m.args,a=G.W(aid)||G.F(aid),c=G.W(bid)||G.F(bid)||s.free.find(x=>x.id===bid),b=state();let text='';
  if(m.dtype==='bond_retention'){
   const result=bpRetentionAnswer(s,m,opt,week());
   if(result.error)return result.error;
   text=result.text;
  }
  else if(m.dtype==='bond_mentor'){
   const at=(m.season-1)*16+m.week;
   if(opt==='accept'){
    const accepted=bpAcceptMentor(s,aid,bid,week(),at);
    text=accepted?'Both have agreed to four weeks of psychology drills together. Keep the wrestler receiving mentoring on light or standard psychology training to benefit.':'The offer is no longer suitable. No arrangement has been started.';
   }else text='You leave them on their existing training programmes. No arrangement has been started.';
  }
  else if(m.dtype==='bond_grudge'){
   const g=bpDisputeStore(s,week())[pairKey(aid,bid)];
   const active=s.roster.some(w=>w.id===aid)&&s.roster.some(w=>w.id===bid);
   const same=g&&g.origin===aid&&g.against===bid&&(m.disputeAt!=null?m.disputeAt===g.opened:g.legacy);
   if(!same||g.resolved||!active){
    if(same&&!g.resolved&&!active)bpCloseDispute(s,g,week(),'departed',false);
    text='That dispute is no longer active. No one needs to step in.';
   }
   else if(opt.startsWith('mediate:')){
     const id=opt.slice(8);
     const mediator=bpMediator(s,aid,bid,id);
     if(!mediator)return 'That colleague is no longer in a position to mediate. Choose another response.';
     shift(aid,bid,24,'mediated','Agreed a truce after '+mediator.name+' heard both sides.','mediate:'+mid);
     bpCloseDispute(s,g,week(),'mediated',false);
     text=mediator.name+' heard both sides in private. They agreed to leave the row there for now. No money changed hands, and nobody was asked to pick a side.';
   }
   else if(opt==='travel_apart'){
    if(!bpTravelEligible(s,aid,bid,week()))return 'That arrangement is no longer suitable. Choose another response.';
    if(!bpObject(s.backstagePolitics.travelApart))s.backstagePolitics.travelApart={};
    s.backstagePolitics.travelApart[pairKey(aid,bid)]={start:week(),end:week()+3};
    shift(aid,bid,8,'calmed','Agreed to travel separately for three weeks.','travel-apart:'+mid);
    bpCloseDispute(s,g,week(),'travel truce',false);
    text=a.short+': “I can live with that.” '+c.short+': “Fine. I’ll make my own way to the shows.” Dennis: three weeks apart on the road. Their bookings stay as they are.';
   }
   else if(opt==='sit'){const pro=((a.pro||60)+(c.pro||60))/2;
    if(pro>=72){shift(aid,bid,30,'cleared','Sat down together and cleared the air.','sit:'+mid);bpCloseDispute(s,g,week(),'reconciled',false);text='It took an hour and a pot of tea. They shook hands. '+a.short+' even laughed. '+c.short+': “We can work with that. Doesn’t mean we have to be mates.”';}
    else{shift(aid,bid,-10,'row','A sit-down that turned into a row.','sit:'+mid);text='It was loud. The caretaker came in to see what was going on. It is worse now. '+c.short+': “I came here to talk, not get shouted at.” Dennis: we still need a solution.';}}
   else if(opt==='bonus'){if(s.cash<60)return 'You need £60 for that. Choose another response.';
    s.cash-=60;a.morale=G.clamp((a.morale||50)+4);shift(aid,bid,12,'calmed','Calmed down with a word and £60.','bonus:'+mid);bpCloseDispute(s,g,week(),'calmed',false);text=a.short+' took the £60 and the point. Calm, for now.';}
   else text='You leave them to it. Somebody will sort it out. Somebody always does.';
  }
  else if(!a||!c)text='That has sorted itself out.';
  else if(m.dtype==='bond_score'){
   if(opt==='settle'){const fd=G.feud?.(aid,bid)||(()=>{const k=aid+':'+bid;return s.feuds[k]=s.feuds[k]||{wid:aid,rid:bid,heat:0,matches:0,closed:false,since:week()};})();
    fd.closed=false;fd.heat=G.clamp((fd.heat||0)+15);shift(aid,bid,-5,'grudge','Wants to settle it in the ring.','score:'+mid);a.morale=G.clamp((a.morale||50)+3);
    text='You let it be known '+a.short+' wants '+c.short+' again. The promoters have noticed: rivalry heat '+fd.heat+'.';}
   else if(opt==='cool'){a.morale=G.clamp((a.morale||50)-3);shift(aid,bid,10,'cooled','Talked down from a grudge.','score:'+mid);text=a.short+' grumbles, but lets it go. Mostly.';}
   else text='You leave it. '+a.short+' has not.';
  }
  else if(m.dtype==='bond_vouch'){
   if(opt==='talk'){const f=s.free.find(x=>x.id===bid);if(f)f.fee=Math.round((f.fee||1000)*.8);a.morale=G.clamp((a.morale||50)+4);shift(aid,bid,5,'vouched',a.short+' vouched for '+c.short+'.','vouch:'+mid);
    text=c.short+' will talk to you, and for less: their signing fee is down a fifth. Find them in Free agents.';}
   else{a.morale=G.clamp((a.morale||50)-2);text=a.short+' shrugs. “Your loss.”';}
  }
  else if(m.dtype==='bond_friends'){
   if(!G.W(aid)||!G.W(bid)||score(aid,bid)<35||bpTrainingPairs(s).some(k=>k.split('|').some(id=>id===aid||id===bid)))text='The original arrangement is no longer suitable. No new training agreement has been made.';
   else if(opt==='yes'){shift(aid,bid,10,'training','Train together on the off days.','train:'+mid);(b.trainingPairs??=[]).push(pairKey(aid,bid));text='They’ve booked the leisure centre for Tuesdays. Lane three.';}
   else{for(const x of [a,c])x.morale=G.clamp((x.morale||50)-2);text='They are on their own programmes. They are not happy about it.';}
  }
  m.answer=opt;m.outcome=text;m.read=true;G.save();return text;
 };
 // Friends who train together recover a little faster.
 const end2=G.endWeek;
 G.endWeek=function(...args){
  const out=end2(...args);
  try{const b=state();if(b?.trainingPairs){b.trainingPairs=bpTrainingPairs(G.S);for(const k of b.trainingPairs){const [x,y]=k.split('|').map(id=>G.W(id));if(!x.injury&&!y.injury&&!x.program&&!y.program)for(const w of [x,y])w.fatigue=G.clamp((w.fatigue||0)-3);}G.save();}}catch(e){G.reportError('relationships/training',e)}
  return out;
 };

 // BP1A–C: optional, sparse directional relationship foundation.
 // Queries never mutate saves or use RNG.
 const BP_VERSION=1;
 const BP_AXES=Object.freeze({affinity:Object.freeze([-100,100,0]),respect:Object.freeze([-100,100,0]),trust:Object.freeze([0,100,50]),resentment:Object.freeze([0,100,0]),jealousy:Object.freeze([0,100,0])});
 const bpId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
 const bpKey=(a,b)=>bpId(a)&&bpId(b)&&a!==b?a+'>'+b:null;
 const bpObject=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const bpOwn=(o,k)=>bpObject(o)&&Object.prototype.hasOwnProperty.call(o,k)?o[k]:undefined;
 function bpNormalise(raw){
  const out={};
  for(const [axis,[min,max,neutral]] of Object.entries(BP_AXES)){
   const n=bpOwn(raw,axis);out[axis]=Number.isFinite(n)?clamp(n,min,max):neutral;
  }
  const evidence=bpOwn(raw,'evidence');
  out.evidence=Array.isArray(evidence)?[...new Set(evidence.filter(x=>typeof x==='string'&&x.length>0&&x.length<=256))].slice(-12):[];
  return out;
 }
 function bpLegacy(s,a,b){
  const p=bpOwn(s?.bonds?.pairs,pairKey(a,b));
  // The old scalar mixed friendship and match cooperation. Only a cautious
  // affinity estimate is justified; trust, respect and envy stay unknown.
  return bpNormalise({affinity:Number.isFinite(p?.score)?clamp(p.score)*.5:0});
 }
 function bpRead(s,a,b){
  const key=bpKey(a,b);if(!key)return null;
  const st=s?.backstagePolitics;
  if(st==null)return bpLegacy(s,a,b);
  if(st.version!==BP_VERSION)return bpNormalise(null);
  return bpNormalise(bpOwn(st.relations,key));
 }
 function bpMigrate(s){
  if(!bpObject(s))return null;
  const prior=s.backstagePolitics;
  // Never discard data from an unsupported future save version.
  if(prior!=null&&(!bpObject(prior)||prior.version!==BP_VERSION))return null;
  const relations={};
  if(prior==null){
   for(const [k,p] of Object.entries(s.bonds?.pairs||{})){
    const parts=k.split('|');if(parts.length!==2)continue;
    const [a,b]=parts,key=bpKey(a,b);if(!key||!Number.isFinite(p?.score)||p.score===0)continue;
    relations[key]=bpLegacy(s,a,b);relations[bpKey(b,a)]=bpLegacy(s,b,a);
   }
  }else{
   for(const [k,p] of Object.entries(prior.relations||{})){
    const parts=k.split('>');if(parts.length!==2||bpKey(...parts)!==k||!bpObject(p))continue;
    relations[k]=bpNormalise(p);
   }
  }
  const next={...prior,version:BP_VERSION,relations};
  s.backstagePolitics=next;return next;
 }
 // BP1B shadow adapter: only settled, sourced events with reviewed semantics.
 // The existing legacy done[source|pair] ledger already prevents replays;
 // evidence is a short explanation trail, not the deduplication ledger.
 // Unknown/ambiguous events deliberately remain legacy-only.
 function bpEffects(kind,d,role){
  const both=x=>[x,x],forward=x=>[x,null],reverse=x=>[null,x];
  switch(kind){
   case 'travel':return both({affinity:2});
   case 'ai_shared_show':return both({affinity:1});
   case 'van':return both({affinity:-1,resentment:1});
   case 'jealousy':return forward({jealousy:6,resentment:2,affinity:-1});
   case 'opportunity_gap':return forward({jealousy:4,resentment:1});
   case 'workload_gap':case 'pay_gap':return forward({jealousy:4,resentment:3});
   case 'match':return d>0?both({respect:3,trust:2}):both({respect:-1});
   // The rating event already covers breakthrough; don't double-award it.
   case 'chemistry':return both({trust:4});
   case 'hurt':return forward({trust:-6,resentment:3});
   case 'humiliation':return forward({resentment:3});
   case 'protected':return forward({trust:3});
   case 'discipline':return reverse({trust:6,respect:2});
   case 'training':return both({affinity:4,respect:2,trust:2});
   case 'vouched':return forward({affinity:3,respect:2});
   case 'cleared':return both({resentment:-10,affinity:3});
   case 'mediated':return both({resentment:-8});
   case 'calmed':case 'cooled':return forward({resentment:-5});
   case 'row':return both({resentment:4,affinity:-2});
   case 'support':return forward({trust:4,respect:3,affinity:2});
   case 'corner_failed':return forward({trust:-5,resentment:5});
   case 'credit_conflict':return forward({jealousy:5,resentment:4});
   case 'mouthpiece':return forward({trust:d>=8?4:2,respect:d>=8?3:0,affinity:2});
   case 'team':return both({affinity:3});
   case 'loyalty':return reverse({trust:5,affinity:3});
   case 'blame':case 'walkout':return reverse({resentment:6,trust:-4});
   case 'breakup':return both({resentment:4,affinity:-3});
   case 'betrayal':{
    const impact={trust:-14,resentment:12,affinity:-8};
    return role==='victim'?forward(impact):role==='actor'?reverse(impact):null;
   }
   case 'leak':return reverse({trust:-5,resentment:4});
   // Public angles, feud heat and ambiguous credit/grudge text cannot prove
   // private intent or establish which person actually felt wronged.
   default:return null;
  }
 }
 function bpObserve(s,a,b,d,kind,source,role){
  if(!bpKey(a,b)||typeof source!=='string'||!source||source.length>256)return false;
  const effects=bpEffects(kind,d,role);if(!effects)return false;
  const prior=s?.backstagePolitics;
  const st=prior==null?bpMigrate(s):prior.version===BP_VERSION&&bpObject(prior.relations)?prior:null;
  if(!st)return false;
  for(const [i,from,to] of [[0,a,b],[1,b,a]]){
   const delta=effects[i];if(!delta)continue;
   const key=bpKey(from,to),record=bpRead(s,from,to);
   for(const [axis,value] of Object.entries(delta))record[axis]+=value;
   record.evidence=record.evidence.filter(x=>x!==source);record.evidence.push(source);
   st.relations[key]=bpNormalise(record);
  }
  return true;
 }
 // BP1C: bounded, evidence-led road-agent advice. No inference from
 // migrated affinity alone and no disclosure of hidden numbers in dialogue.
 function bpPlanningAdvice(s,a,b,nameA,nameB){
  if(!bpKey(a,b)||s?.backstagePolitics?.version!==BP_VERSION)return null;
  const x=bpRead(s,a,b),y=bpRead(s,b,a);
  const directions=[[x,y,nameA,nameB],[y,x,nameB,nameA]];
  const witnessed=z=>z.evidence.length>0;
  const trustConcern=z=>witnessed(z)&&z.trust<=38;
  const strong=z=>witnessed(z)&&z.trust>=60&&z.respect>=6;
  const friction=z=>witnessed(z)&&(z.resentment>=12||z.jealousy>=18);
  const result=(kind,text)=>({kind,text});
  const concerns=directions.filter(([z])=>trustConcern(z));
  if(concerns.length===2)return result('mutual-caution',nameA+' and '+nameB+' have both got reasons to be cautious. Agree the risky bits explicitly and keep the finish clear.');
  if(concerns.length===1){
   const [z,other,who,against]=concerns[0];
   return result('one-sided-caution',who+' may be wary of working with '+against+'. Don’t assume they are both comfortable with the same risks. Talk through the difficult spots first.');
  }
  if(strong(x)&&strong(y)){
   if(friction(x)||friction(y)||x.affinity<=-20||y.affinity<=-20)
    return result('professional-friction',nameA+' and '+nameB+' have put good work together before, even if things are strained away from the ring. Build on the agreed work, not the personal friction.');
   return result('mutual-professional',nameA+' and '+nameB+' have built up a good professional understanding. Agree the main beats and give them room to work between them.');
  }
  const tensions=directions.filter(([z])=>friction(z));
  if(tensions.length===1){
   const [, ,who,against]=tensions[0];
   return result('one-sided-friction',who+' has had some frustration around '+against+'. That does not tell us whether they work badly together. Hear both out before you settle the layout.');
  }
  if(tensions.length===2)return result('mutual-friction',nameA+' and '+nameB+' have had some friction. Keep the planning conversation specific to the match rather than assuming either will make trouble.');
  return null;
 }
 // BP2 — contextual political dispositions. These are derived tendencies,
 // not saved traits, role classes, predictions or hidden gameplay bonuses.
 const BP_KERNEL=root.OfficePsychology;
 const BP_CURVES={ego:[25,50,80],professionalism:[30,60,85],loyalty:[25,55,80],fatigue:[20,50,80],
  experience:[15,45,75],pressure:[20,50,80],recognition:[15,50,85],mentoringGoal:[15,50,85],
  resentment:[10,35,70],jealousy:[10,35,70],trust:[25,50,75],affinity:[25,50,75]};
 const BP_OUTPUTS=['leadership','mediation','mentorship','solidarity','advocacy','opportunism','confrontation','discretion'];
 const BP_RULES=[
  ['leadership','professionalism.high',84,1],['leadership','experience.high',82,.8],['leadership','ego.high',70,.6],
  ['leadership','professionalism.low',30,1],['leadership','experience.low',35,.8],
  ['mediation','professionalism.high',90,1.4],['mediation','loyalty.high',78,.8],['mediation','ego.low',75,.7],
  ['mediation','resentment.high',22,1.4],['mediation','professionalism.low',25,1],['mediation','fatigue.high',35,.7],
  ['mentorship','experience.high',80,1],['mentorship','mentoringGoal.high',94,1.6],['mentorship','professionalism.high',75,.7],
  ['mentorship','experience.low',20,1],['mentorship','ego.high',40,.6],['mentorship','pressure.high',35,.5],
  ['solidarity','loyalty.high',90,1.4],['solidarity','affinity.high',83,1],['solidarity','trust.high',80,.8],
  ['solidarity','loyalty.low',22,1.3],['solidarity','resentment.high',25,1],['solidarity','trust.low',25,.8],
  ['advocacy','ego.high',82,1],['advocacy','recognition.high',88,1.2],['advocacy','pressure.high',85,1],
  ['advocacy','pressure.low',34,.8],['advocacy','ego.low',32,.6],
  ['opportunism','loyalty.low',83,1.2],['opportunism','pressure.high',76,.8],['opportunism','jealousy.high',88,1],
  ['opportunism','loyalty.high',22,1.3],['opportunism','professionalism.high',30,.6],
  ['confrontation','ego.high',76,.9],['confrontation','resentment.high',94,1.4],['confrontation','jealousy.high',82,.9],
  ['confrontation','pressure.high',75,.8],['confrontation','professionalism.high',28,1],['confrontation','ego.low',25,.8],
  ['confrontation','resentment.low',30,.8],
  ['discretion','professionalism.high',85,1.2],['discretion','loyalty.high',76,.8],['discretion','ego.low',75,.7],
  ['discretion','professionalism.low',35,1],['discretion','ego.high',38,.6],['discretion','resentment.high',37,.8]
 ].map(([output,grade,value,weight],i)=>({id:'bp2-'+i,output,value,weight,when:[grade]}));
 const BP_MODEL=BP_KERNEL?.createModel({curves:BP_CURVES,outputs:BP_OUTPUTS,rules:BP_RULES});
 function bpDisposition(s,worker,targetId){
  if(!BP_MODEL||!worker||!bpId(worker.id))return null;
  const known=n=>Number.isFinite(n)?clamp(n,0,100):null;
  const ambition=bpOwn(s?.ambitions?.w,worker.id);
  const rel=targetId?bpRead(s,worker.id,targetId):null;
  const experienced=rel?.evidence.length>0;
  const age=worker.age;
  // Age is an imperfect experience proxy; use no fabricated career length.
  const values={ego:known(worker.ego),professionalism:known(worker.pro),loyalty:known(worker.loyal),fatigue:known(worker.fatigue),
   experience:Number.isFinite(age)?known((age-18)*4):null,pressure:Number.isFinite(ambition?.sat)?known(100-ambition.sat):null,
   recognition:typeof ambition?.kind==='string'?(['push','title','stage','respect'].includes(ambition.kind)?100:0):null,
   mentoringGoal:typeof ambition?.kind==='string'?(ambition.kind==='mentor'?100:0):null,
   resentment:experienced?rel.resentment:null,jealousy:experienced?rel.jealousy:null,trust:experienced?rel.trust:null,
   affinity:experienced?known((rel.affinity+100)/2):null};
  const result=BP_MODEL.evaluate(values);
  return {values,scores:result.scores,fired:result.fired};
 }
 // Separate seeded selection: never consume the career PRNG or invent a
 // grievance. Use only when an existing, eligible complaint has been chosen.
 function bpHash(text){let h=2166136261;for(const ch of text){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;}
 function bpComplaint(s,worker,target,at){
  const d=bpDisposition(s,worker,target?.id);
  if(!d||!target)return null;
  const q=d.scores,score=k=>Number.isFinite(q[k])?q[k]:50;
  const choices=[
   ['direct',score('confrontation'), '“I need this sorted. I’m not pretending everything is fine with '+target.short+'.”'],
   ['constructive',score('mediation'), '“We’ve got a problem, me and '+target.short+'. Can we sit down and sort it properly?”'],
   ['private',score('discretion'), '“Can I have a private word about '+target.short+'? I don’t want to make a scene.”'],
   ['assertive',score('advocacy'), '“I need you to listen to my side of this with '+target.short+'. Something needs to change.”']
  ];
  const weights=choices.map(c=>Math.pow(Math.max(1,c[1]-20),2));
  let pick=bpHash([s?.careerSeed??s?.seed??0,at,worker.id,target.id,'bp2-grudge'].join('|'))*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<choices.length;i++){pick-=weights[i];if(pick<0)return {style:choices[i][0],text:choices[i][2]};}
  return {style:choices[3][0],text:choices[3][2]};
 }
 // BP3: derive small overlapping circles from current mutual social
 // evidence. No fabricated faction membership or forced allegiance.
 function bpCircles(s){
  if(s?.backstagePolitics?.version!==BP_VERSION||!Array.isArray(s.roster))return [];
  const ids=[...new Set(s.roster.map(w=>w?.id).filter(bpId))].sort();
  const edges=new Map(ids.map(id=>[id,new Set()]));
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
   const a=ids[i],b=ids[j],x=bpRead(s,a,b),y=bpRead(s,b,a);
   const qualifies=z=>z.evidence.length>=2&&z.affinity>=20&&z.trust>=40&&z.resentment<20&&z.jealousy<30;
   if(qualifies(x)&&qualifies(y)){edges.get(a).add(b);edges.get(b).add(a);}
  }
  // Enumerate maximal cliques in the bounded player roster. A-B-C is two
  // overlapping pairs unless A and C also have a qualifying connection.
  const circles=[];
  function visit(group,candidates,excluded){
   if(!candidates.length&&!excluded.length){
    if(group.length>=2){
     const members=group.slice().sort();
     circles.push({id:members.join('|'),members});
    }
    return;
   }
   for(const v of candidates.slice()){
    const neighbours=edges.get(v);
    visit([...group,v],candidates.filter(x=>neighbours.has(x)),excluded.filter(x=>neighbours.has(x)));
    candidates=candidates.filter(x=>x!==v);excluded=[...excluded,v];
   }
  }
  // Normal careers have at most five player contracts; reject malformed
  // oversized rosters rather than enumerating exponential subsets.
  if(ids.length>12)return [];
  visit([],ids,[]);
  return circles.sort((a,b)=>b.members.length-a.members.length||(a.id<b.id?-1:a.id>b.id?1:0));
 }
 function bpCircleAdvice(s,a,b){
  if(!bpKey(a,b))return null;
  const circles=bpCircles(s),names=new Map(s.roster?.map(w=>[w.id,w.short||w.name||w.id])||[]);
  const shared=circles.filter(g=>g.members.includes(a)&&g.members.includes(b));
  if(shared.length){
   const others=[...new Set(shared.flatMap(g=>g.members).filter(id=>id!==a&&id!==b))];
   return others.length?'They have friends in common, including '+others.map(id=>names.get(id)).join(', ')+'. Keep the conversation private rather than expecting anyone to take sides.':null;
  }
  const aFriends=[...new Set(circles.filter(g=>g.members.includes(a)).flatMap(g=>g.members).filter(id=>id!==a&&id!==b))];
  const bFriends=[...new Set(circles.filter(g=>g.members.includes(b)).flatMap(g=>g.members).filter(id=>id!==a&&id!==b))];
  const overlap=aFriends.filter(id=>bFriends.includes(id));
  if(overlap.length)return 'They both get on with '+overlap.map(id=>names.get(id)).join(', ')+'. Don’t put mutual friends in the middle of this.';
  const parts=[];
  if(aFriends.length)parts.push(names.get(a)+' is close to '+aFriends.map(id=>names.get(id)).join(', ')+'.');
  if(bFriends.length)parts.push(names.get(b)+' is close to '+bFriends.map(id=>names.get(id)).join(', ')+'.');
  return parts.length?parts.join(' ')+' That doesn’t mean their friends agree with them.':null;
 }
 // BP4: informal influence is earned from incoming relationships, not
 // card position, age, heat, friendship alone or a saved leadership title.
 function bpInfluence(s,id){
  if(s?.backstagePolitics?.version!==BP_VERSION||!Array.isArray(s.roster))return null;
  const worker=s.roster.find(w=>w?.id===id);if(!worker)return null;
  const peers=s.roster.filter(w=>bpKey(w?.id,id)).map(w=>w.id).sort();
  const supporters=[];
  for(const peer of new Set(peers)){
   const r=bpRead(s,peer,id);
   if(r.evidence.length>=2&&r.trust>=60&&r.respect>=8&&r.resentment<25&&r.jealousy<30)
    supporters.push({id:peer,confidence:Math.round((r.trust+Math.min(100,50+r.respect))/2)});
  }
  const disposition=bpDisposition(s,worker);
  return {id, supporters,leadership:disposition?.scores.leadership??null,mediation:disposition?.scores.mediation??null};
 }
 function bpMediator(s,a,b,only=null){
  if(!bpKey(a,b)||!Array.isArray(s?.roster)||!s.roster.some(w=>w?.id===a)||!s.roster.some(w=>w?.id===b))return null;
  const choices=[];
  for(const w of s.roster){
   if(!bpId(w?.id)||w.id===a||w.id===b||(only!=null&&w.id!==only)||(w.fatigue??0)>=80)continue;
   const influence=bpInfluence(s,w.id);
   const x=influence?.supporters.find(v=>v.id===a),y=influence?.supporters.find(v=>v.id===b);
   if(!x||!y)continue;
   const da=bpDisposition(s,w,a)?.scores.mediation,db=bpDisposition(s,w,b)?.scores.mediation;
   if(!Number.isFinite(da)||!Number.isFinite(db)||Math.min(da,db)<60)continue;
   // The weaker of the two relationships matters more than popularity.
   choices.push({id:w.id,name:w.short||w.name||w.id,weight:Math.min(x.confidence,y.confidence)+Math.min(da,db)/4});
  }
  choices.sort((x,y)=>y.weight-x.weight||(x.id<y.id?-1:x.id>y.id?1:0));
  return choices[0]||null;
 }
 // BP5: a finite joint proposal, never an imposed permanent pairing.
 const BP_MENTOR_WEEKS=4,BP_MENTOR_COOLDOWN=8;
 const bpWeek=s=>(s.season-1)*16+s.week;
 function bpActiveMentors(s,at=bpWeek(s)){
  const raw=s?.backstagePolitics?.version===BP_VERSION?s.backstagePolitics.mentors:null;
  if(!bpObject(raw)||!Array.isArray(s.roster)||!Number.isFinite(at))return [];
  const ids=new Set(s.roster.map(w=>w.id)),used=new Set(),out=[];
  for(const [id,m] of Object.entries(raw).sort(([a],[b])=>a<b?-1:a>b?1:0)){
   if(!bpObject(m)||id!==bpKey(m.mentor,m.pupil)||!ids.has(m.mentor)||!ids.has(m.pupil)||used.has(m.mentor)||used.has(m.pupil)||!Number.isInteger(m.start)||m.end!==m.start+BP_MENTOR_WEEKS||at<m.start||at>=m.end)continue;
   used.add(m.mentor);used.add(m.pupil);out.push({mentor:m.mentor,pupil:m.pupil,start:m.start,end:m.end});
  }
  return out;
 }
 function bpMentorEligible(s,mentor,pupil,at){
  if(s?.backstagePolitics?.version!==BP_VERSION||!bpKey(mentor,pupil)||!Array.isArray(s.roster))return false;
  const a=s.roster.find(w=>w.id===mentor),b=s.roster.find(w=>w.id===pupil);
  if(!a||!b||!Number.isFinite(a.age)||!Number.isFinite(b.age)||!Number.isFinite(a.psych)||!Number.isFinite(b.psych)||a.psych-b.psych<8)return false;
  if(a.injury||b.injury||a.program||b.program)return false;
  const experienced=a.age>=30&&a.age-b.age>=5||(a.matches??0)-(b.matches??0)>=15||a.psych>=65&&a.psych-b.psych>=12;
  if(!experienced)return false;
  if(bpActiveMentors(s,at).some(m=>[m.mentor,m.pupil].some(id=>id===mentor||id===pupil)))return false;
  const r=bpRead(s,pupil,mentor),v=bpRead(s,mentor,pupil);
  if(r.evidence.length<2||v.evidence.length<2||r.affinity<8||v.affinity<8||r.trust<50||v.trust<45||r.resentment>=15||v.resentment>=15||r.jealousy>=25||v.jealousy>=25)return false;
  const d=bpDisposition(s,a,pupil)?.scores.mentorship;
  return Number.isFinite(d)&&(d>=55&&(s.ambitions?.w?.[mentor]?.kind==='mentor'||(a.pro??0)>=75)||d>=48&&(a.pro??0)>=70&&r.respect>=6&&v.trust>=45);
 }
 function bpMentorOffer(s,at){
  if(s?.backstagePolitics?.version!==BP_VERSION||!Array.isArray(s.roster))return null;
  const rows=s.roster.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  for(const a of rows)for(const b of rows){
   const key=bpKey(a.id,b.id);if(!key)continue;
   const last=bpOwn(s.backstagePolitics.mentorOffers,key);
   if(Number.isFinite(last)&&at-last<BP_MENTOR_COOLDOWN)continue;
   if(!bpMentorEligible(s,a.id,b.id,at))continue;
   if(!bpObject(s.backstagePolitics.mentorOffers))s.backstagePolitics.mentorOffers={};
   s.backstagePolitics.mentorOffers[key]=at;
   return {from:a.name,subject:a.short+' offers to work with '+b.short,kind:'decision',dtype:'bond_mentor',args:[a.id,b.id],
    body:['“'+b.short+' and I have talked about working on the psychology of a match. We’d both like to give it a go.”','Road agent: four weeks of light or standard psychology training for '+b.short+'. No extra fee. Rest, fatigue, injury and other training take priority; the arrangement expires after four calendar weeks.'],
    options:[{id:'accept',label:'Agree to four weeks of mentoring',hint:'Modest extra psychology training progress when both are available.'},{id:'decline',label:'Keep their training separate',hint:'No penalty; they can continue their normal programmes.'}]};
  }
  return null;
 }
 function bpAcceptMentor(s,a,b,at,offeredAt){
  const key=bpKey(a,b);
  if(!key||!Number.isInteger(offeredAt)||at<offeredAt||at-offeredAt>2||bpOwn(s?.backstagePolitics?.mentorOffers,key)!==offeredAt||!bpMentorEligible(s,a,b,at))return false;
  if(!bpObject(s.backstagePolitics.mentors))s.backstagePolitics.mentors={};
  s.backstagePolitics.mentors[key]={mentor:a,pupil:b,start:at,end:at+BP_MENTOR_WEEKS};
  return true;
 }
 function bpMentorTraining(s,worker,stat,at=bpWeek(s)){
  if(stat!=='psych'||!worker||worker.training!=='psych'||worker.injury||worker.program||!['light','standard'].includes(worker.intensity||'light')||(worker.fatigue??0)>=65)return null;
  const m=bpActiveMentors(s,at).find(m=>m.pupil===worker.id);if(!m)return null;
  const a=s.roster.find(w=>w.id===m.mentor);
  if(!a||a.injury||a.program||(a.fatigue??0)>=65||!Number.isFinite(a.psych)||!Number.isFinite(worker.psych)||a.psych-worker.psych<5||worker.psych>=Math.min(99,worker.ceiling??99))return null;
  const r=bpRead(s,worker.id,a.id),v=bpRead(s,a.id,worker.id);
  if(r.trust<40||v.trust<40||r.resentment>=25||v.resentment>=25)return null;
  return {id:a.id,name:a.short||a.name||a.id,bonus:.25};
 }
 function bpPruneMentors(s,at=bpWeek(s),outgoing=null){
  const st=s?.backstagePolitics;
  if(st?.version!==BP_VERSION||!bpObject(st.mentors))return;
  const active=bpActiveMentors(s,at);
  st.mentors=Object.fromEntries(active.filter(m=>m.mentor!==outgoing&&m.pupil!==outgoing).map(m=>[bpKey(m.mentor,m.pupil),m]));
 }
 // BP6 — compare treatment over weeks in which both peers were available.
 // Snapshots precede weekly training, injury recovery, departures and ageing.
 function bpFairSnapshot(s,wk){
  const at=(wk.season-1)*16+wk.week;
  const rows={};
  for(const w of s.roster||[]){
   if(!bpId(w.id))continue;
   const worked=(s.history||[]).filter(h=>h.season===wk.season&&h.week===wk.week&&(h.members?.w||[h.wid]).includes(w.id));
   const rank=worked.reduce((best,h)=>Math.max(best,D.SLOTS[h.slot]?.rank??0),-1);
   const known=[w.ring,w.psych,w.heat].every(Number.isFinite);
   const amb=bpOwn(s.ambitions?.w,w.id);
   rows[w.id]={available:rank>=0||(!w.injury&&w.program?.type!=='camp'),rank,matchCount:worked.length,joined:Number.isFinite(w.joined)?w.joined:null,
    division:D.divisionOf?.(w)??null,ability:known?Math.round(w.ring*.4+w.psych*.25+w.heat*.35):null,
    wage:Number.isFinite(w.wage)?w.wage:null,ego:Number.isFinite(w.ego)?w.ego:50,
    goal:amb?.kind||null,satisfaction:Number.isFinite(amb?.sat)?amb.sat:null,promise:['push','title','stage'].includes(amb?.kind)&&Number.isFinite(amb?.promise?.by)?amb.promise.by:null};
  }
  return {at,rows};
 }
 function bpFairness(s,a,b){
  if(!bpKey(a,b)||s?.backstagePolitics?.version!==BP_VERSION||!Array.isArray(s.roster)||!s.roster.some(w=>w.id===a)||!s.roster.some(w=>w.id===b))return null;
  const log=s.backstagePolitics.fairWeeks;if(!Array.isArray(log)||!log.length)return null;
  const last=log.at(-1),x=bpOwn(last.rows,a),y=bpOwn(last.rows,b);
  if(!x||!y||!x.division||x.division!==y.division||!Number.isFinite(x.ability)||!Number.isFinite(y.ability)||y.ability-x.ability>12||x.goal==='body')return null;
  const rows=log.filter(w=>w.at>=last.at-3&&bpOwn(w.rows,a)?.available&&bpOwn(w.rows,b)?.available&&bpOwn(w.rows,a)?.joined===x.joined&&bpOwn(w.rows,b)?.joined===y.joined&&w.at>=(x.joined??0)&&w.at>=(y.joined??0));
  const feature=r=>r.rank>=2;
  const aFeatured=rows.filter(w=>feature(w.rows[a])).length,bFeatured=rows.filter(w=>feature(w.rows[b])).length;
  const aWorked=rows.filter(w=>w.rows[a].rank>=0).length,bWorked=rows.filter(w=>w.rows[b].rank>=0).length;
  const missed=rows.filter(w=>feature(w.rows[b])&&!feature(w.rows[a])).length;
  const opportunity=rows.length>=3&&missed>=2&&bFeatured-aFeatured>=2&&(x.ego>=65||['push','title','stage'].includes(x.goal));
  const wage=rows.length>=3&&Number.isFinite(x.wage)&&Number.isFinite(y.wage)&&x.wage>0&&y.wage-x.wage>=40&&y.wage>=x.wage*1.2;
  // Lower-billed talent can resent being left off ordinary cards, not just main events.
  const recognition=['push','title','stage','respect'].includes(x.goal)&&x.satisfaction!=null&&x.satisfaction<45;
  const aMatches=rows.reduce((n,w)=>n+(w.rows[a].matchCount??(w.rows[a].rank>=0?1:0)),0),bMatches=rows.reduce((n,w)=>n+(w.rows[b].matchCount??(w.rows[b].rank>=0?1:0)),0);
  const fewerCards=rows.filter(w=>(w.rows[b].matchCount??(w.rows[b].rank>=0?1:0))>(w.rows[a].matchCount??(w.rows[a].rank>=0?1:0))).length;
  const workload=rows.length>=3&&(bWorked-aWorked>=2&&recognition||bMatches-aMatches>=3&&fewerCards>=2&&(recognition||x.ego>=65));
  const payConcern=wage&&x.goal==='money'&&x.satisfaction!=null&&x.satisfaction<45&&rows.filter(w=>w.rows[b].wage-w.rows[a].wage>=40&&w.rows[b].wage>=w.rows[a].wage*1.2).length>=3;
  return {a,b,at:last.at,weeks:rows.length,aFeatured,bFeatured,aWorked,bWorked,aMatches,bMatches,opportunity,wage,workload,payConcern,aWage:x.wage,bWage:y.wage,
   promiseDue:x.promise!=null&&x.promise<=last.at+1};
 }
 function bpFairWeek(s,snapshot){
  if(!snapshot||!Number.isInteger(snapshot.at))return;
  const st=s.backstagePolitics==null?bpMigrate(s):s.backstagePolitics;
  if(st?.version!==BP_VERSION||!bpObject(st.relations))return;
  const previous=Array.isArray(st.fairWeeks)?st.fairWeeks.filter(w=>bpObject(w?.rows)&&Number.isInteger(w.at)): [];
  if(previous.some(w=>w.at>=snapshot.at))return;
  st.fairWeeks=[...previous.filter(w=>w.at>=snapshot.at-3),snapshot].slice(-4);
  if(!bpObject(st.fairLast))st.fairLast={};
  const ids=s.roster.map(w=>w.id).filter(bpId).sort();
  for(const a of ids){
   const comparisons=ids.filter(b=>b!==a).map(b=>bpFairness(s,a,b)).filter(Boolean);
   const currentGap=c=>{const x=bpOwn(snapshot.rows,a),y=bpOwn(snapshot.rows,c.b);return !!(x?.available&&y?.available&&x.rank<2&&y.rank>=2);};
   const candidates=comparisons.flatMap(c=>{
    const x=bpOwn(snapshot.rows,a),y=bpOwn(snapshot.rows,c.b);
    if(c.opportunity&&currentGap(c))return [{...c,kind:'opportunity_gap',severity:c.bFeatured-c.aFeatured+2}];
    if(c.workload&&x?.available&&y?.available&&(x.matchCount??0)<(y.matchCount??0))return [{...c,kind:'workload_gap',severity:Math.max(c.bWorked-c.aWorked,c.bMatches-c.aMatches)}];
    if(c.payConcern)return [{...c,kind:'pay_gap',severity:2}];
    return [];
   }).sort((x,y)=>y.severity-x.severity||(x.b<y.b?-1:1));
   // At most one peer-directed grievance per actor every three weeks.
   if(candidates.length&&snapshot.at-(bpOwn(st.fairLast,a)??-99)>=3){
    const c=candidates[0],x=s.roster.find(w=>w.id===a),y=s.roster.find(w=>w.id===c.b);
    const r=bpRead(s,a,c.b);
    if(r.jealousy<40){
     const reason=c.kind==='pay_gap'?x.short+' is unhappy about their pay: £'+c.aWage+' against '+y.short+'’s £'+c.bWage+' a week.':c.kind==='workload_gap'?x.short+' feels left out: worked '+c.aMatches+' matches against '+y.short+'’s '+c.bMatches+' across '+c.weeks+' comparable weeks.':x.short+' feels overlooked: '+c.aFeatured+' featured weeks against '+y.short+'’s '+c.bFeatured+' across '+c.weeks+' comparable weeks.';
     shift(a,c.b,-3,c.kind,reason,'fair:'+snapshot.at+':'+a);
     st.fairLast[a]=snapshot.at;
    }
   }
   // A fairer recent run reduces envy, without undoing unrelated hurt or betrayal.
   for(const c of comparisons){
    const x=bpOwn(snapshot.rows,a),y=bpOwn(snapshot.rows,c.b);
    const fairNow=x?.available&&y?.available&&x.rank>=2;
    const fairRun=!c.opportunity&&!c.workload&&!c.payConcern&&c.aFeatured>=c.bFeatured&&x?.available&&y?.available;
    if(c.weeks<3||c.payConcern||c.workload||(!fairNow&&!fairRun))continue;
    const r=bpRead(s,a,c.b),key=bpKey(a,c.b);
    if(r.jealousy>0&&bpOwn(st.relations,key)){
     r.jealousy=Math.max(0,r.jealousy-2);st.relations[key]=bpNormalise(r);
    }
   }
  }
  for(const id of Object.keys(st.fairLast))if(!ids.includes(id))delete st.fairLast[id];
 }
 function bpFairAdvice(s,a,b){
  const c=bpFairness(s,a,b);if(!c)return null;
  const parts=[];
  if(c.opportunity)parts.push('Recent billing: '+c.aFeatured+' featured weeks against '+c.bFeatured+' in '+c.weeks+' comparable weeks. That can feel unfair, even when the promoter makes the final call.');
  if(c.workload)parts.push('Recent workload: '+c.aMatches+' matches against '+c.bMatches+' in '+c.weeks+' comparable weeks.');
  if(c.wage)parts.push('Weekly pay is £'+c.aWage+' against £'+c.bWage+' for a broadly comparable colleague. That is a contract concern, not proof of favouritism.');
  if(c.promiseDue)parts.push('There is also a booking-related ambition promise due soon. Check the existing promise before making another.');
  return parts.length?parts.join(' '):null;
 }
 // BP7: information about a real private complaint, not a verified
 // allegation. A source, limited audience and short lifetime are explicit.
 const BP_GOSSIP_LIFE=4,BP_GOSSIP_CAP=12;
 function bpGossipRecords(s){
  const rows=s?.backstagePolitics?.version===BP_VERSION?s.backstagePolitics.gossip:null;
  return Array.isArray(rows)?rows.filter(r=>bpObject(r)&&bpKey(r.origin,r.subject)&&Number.isInteger(r.at)&&r.id==='complaint:'+r.origin+':'+r.subject+':'+r.at&&Array.isArray(r.holders)): [];
 }
 function bpGossipContact(s,from,excluded){
  const choices=[];
  for(const w of s.roster||[]){
   if(!bpKey(from,w.id)||excluded.has(w.id))continue;
   const r=bpRead(s,from,w.id);
   if(r.evidence.length<2||r.affinity<8||r.trust<45||r.resentment>=20||r.jealousy>=30)continue;
   choices.push({id:w.id,weight:r.trust+r.affinity});
  }
  choices.sort((a,b)=>b.weight-a.weight||(a.id<b.id?-1:a.id>b.id?1:0));
  return choices[0]?.id||null;
 }
 function bpStartGossip(s,origin,subject,at){
  if(!bpKey(origin,subject)||!Number.isInteger(at)||!Array.isArray(s.roster))return;
  const st=s?.backstagePolitics?.version===BP_VERSION?s.backstagePolitics:null;
  if(!st||!s.roster.some(w=>w.id===origin)||!s.roster.some(w=>w.id===subject))return;
  const id='complaint:'+origin+':'+subject+':'+at,rows=bpGossipRecords(s);
  if(rows.some(r=>r.id===id))return;
  const contact=bpGossipContact(s,origin,new Set([origin,subject]));
  if(!contact)return;
  st.gossip=[...rows,{id,origin,subject,at,last:at,closed:false,reported:false,holders:[
   {id:origin,from:null,at,confidence:100,depth:0},
   {id:contact,from:origin,at,confidence:80,depth:1}
  ]}].slice(-BP_GOSSIP_CAP);
 }
 // View from a named wrestler's perspective. Never return another person's
 // source trail or unseen audience, and never claim an allegation is proven.
 function bpGossipKnown(s,id,at=bpWeek(s)){
  if(!bpId(id)||!s?.roster?.some(w=>w.id===id))return [];
  return bpGossipRecords(s).filter(r=>at>=r.at&&at-r.at<BP_GOSSIP_LIFE).flatMap(r=>{
   const h=r.holders.find(h=>h?.id===id);
   if(!h)return [];
   return [{id:r.id,origin:r.origin,subject:r.subject,heardFrom:h.from,heardAt:h.at,confidence:h.confidence,
    status:h.depth===0?'own complaint':h.depth===1?'direct account':'hearsay',closed:!!r.closed}];
  });
 }
 function bpGossipWeek(s,at){
  const st=s?.backstagePolitics;
  if(st?.version!==BP_VERSION||!Array.isArray(st.gossip))return;
  const roster=new Map((s.roster||[]).map(w=>[w.id,w]));
  const rows=bpGossipRecords(s).filter(r=>at>=r.at&&at-r.at<BP_GOSSIP_LIFE);
  st.gossip=rows.slice(-BP_GOSSIP_CAP);
  // One private report per week globally; no extra mandatory inbox decision.
  let notified=false;
  for(const r of st.gossip){
   if(r.closed||r.last>=at)continue;
   r.last=at;
   const g=bpOwn(s.bonds?.grudges,pairKey(r.origin,r.subject));
   if(!roster.has(r.origin)||!roster.has(r.subject)||!g||g.origin!==r.origin||g.against!==r.subject||g.opened!==r.at||g.resolved){r.closed=true;continue;}
   const known=new Set(r.holders.map(h=>h.id));known.add(r.subject);
   const recipients=r.holders.filter(h=>h.depth>0&&h.at<at&&roster.has(h.id)).sort((a,b)=>b.depth-a.depth||(a.id<b.id?-1:1));
   let spread=false;
   for(const h of recipients){
    const worker=roster.get(h.id),d=bpDisposition(s,worker,r.origin)?.scores;
    if(!d||h.depth>=2||r.holders.length>=3)continue;
    // Discretion resists gossip; opportunism can overcome it. One hop at a
    // time, no recursive same-week propagation, no random career draws.
    if(!(Number.isFinite(d.discretion)&&d.discretion<60||Number.isFinite(d.opportunism)&&d.opportunism>=70))continue;
    const next=bpGossipContact(s,h.id,known);if(!next)continue;
    r.holders.push({id:next,from:h.id,at,confidence:Math.max(0,h.confidence-30),depth:h.depth+1});
    spread=true;break;
   }
   // RF6: a public leak is separate from a private report to Dennis.
   // Only a second-hand listener who held the rumour in an earlier
   // edition and has low discretion or high opportunism can speak to press.
   if(!r.publicAt){
    const leaker=recipients.find(h=>{
     if(h.depth!==2)return false;
     const w=roster.get(h.id),d=bpDisposition(s,w,r.origin)?.scores;
     return (w.pro??100)<65&&(Number.isFinite(d?.discretion)&&d.discretion<45||
      Number.isFinite(d?.opportunism)&&d.opportunism>=70);
    });
    if(leaker&&root.OfficeRingfax?.recordPublicRumour(s,{
     id:'press:'+Math.floor(bpHash(r.id)*4294967296).toString(36),week:at,
     kind:'grievance_hearsay',stable:root.OfficeGame.normaliseIdentity(s.identity).stable
    }))r.publicAt=at;
   }
   if(!r.reported&&!notified){
    // A professional intermediary may privately warn Dennis. A second-hop
    // listener may also report the story, but that is explicitly hearsay.
    const witness=recipients.find(h=>{
     const w=roster.get(h.id),d=bpDisposition(s,w,r.origin)?.scores;
     return h.depth===2||(w.pro??0)>=70&&Number.isFinite(d?.mediation)&&d.mediation>=60;
    });
    if(witness){
     const name=id=>roster.get(id)?.short||roster.get(id)?.name||id;
     G.msg?.({from:'Your road agent',subject:'A private grievance is getting around',kind:'info',
      body:[name(witness.id)+' has '+(witness.depth===1?'heard directly from ':'heard a second-hand account about ')+name(r.origin)+' being unhappy working with '+name(r.subject)+'.',
       'Dennis: that tells us the complaint has reached someone else. It does not establish who is at fault. Keep it private and check the facts before taking sides.']});
     r.reported=true;notified=true;
    }
   }
  }
 }
 // BP9: contextual replies from the other participant, not new allegations.
 // The opening complaint remains the original BP2 seeded voice.
 function bpDisputeExchange(s,a,b,at){
  if(!a||!b||!bpKey(a.id,b.id))return [];
  const d=bpDisposition(s,b,a.id)?.scores||{},r=bpRead(s,b.id,a.id),f=bpFairness(s,a.id,b.id);
  const q=k=>Number.isFinite(d[k])?d[k]:50;
  const choices=[
   {w:q('mediation'),text:'“I’m prepared to talk. We don’t have to like each other to do the job.”'},
   {w:q('confrontation'),text:'“I’ve got my own side of this. I’m not just going to take the blame.”'},
   {w:q('discretion'),text:'“I’d rather keep this between us. I don’t want the whole dressing room involved.”'},
   {w:q('advocacy'),text:'“I want a fair hearing too. Tell me exactly what needs to change.”'}
  ];
  if(f?.opportunity||f?.wage)choices.push({w:Math.max(q('advocacy'),q('mediation')),text:'“I can see why they’re unhappy. I don’t set the booking sheet or anyone else’s contract.”'});
  if(r.evidence.length&&r.trust>=60&&r.respect>=8)choices.push({w:85,text:'“We’ve done good work together before. I’d rather not throw that away over this.”'});
  const weights=choices.map(c=>Math.pow(Math.max(1,c.w-20),2));
  let pick=bpHash([s?.careerSeed??s?.seed??0,at,b.id,a.id,'bp9-reply'].join('|'))*weights.reduce((x,y)=>x+y,0);
  let reply=choices.at(-1).text;
  for(let i=0;i<choices.length;i++){pick-=weights[i];if(pick<0){reply=choices[i].text;break;}}
  return ['Dennis: I asked '+b.short+' for their side in private. No one else needs to be brought into it. '+b.short+' says:',b.short+': '+reply];
 }
 function bpTravelApart(s,a,b,at=bpWeek(s)){
  if(!bpKey(a,b)||s?.backstagePolitics?.version!==BP_VERSION)return false;
  const r=bpOwn(s.backstagePolitics.travelApart,pairKey(a,b));
  return !!(r&&Number.isInteger(r.start)&&r.end===r.start+3&&at>=r.start&&at<r.end&&s.roster?.some(w=>w.id===a)&&s.roster?.some(w=>w.id===b));
 }
 function bpTravelEligible(s,a,b,at){
  if(!bpKey(a,b)||s?.backstagePolitics?.version!==BP_VERSION||bpTravelApart(s,a,b,at))return false;
  const x=s.roster?.find(w=>w.id===a),y=s.roster?.find(w=>w.id===b);
  if(!x||!y||x.pro<72||y.pro<72||!Number.isFinite(x.pro)||!Number.isFinite(y.pro))return false;
  // Only propose a logistical solution when actual shared travel was recorded.
  const p=bpOwn(s.bonds?.pairs,pairKey(a,b));
  return !!p?.history?.some(h=>['travel','van'].includes(h.kind)&&at-h.week<=6&&at>=h.week);
 }
 function bpPruneTravel(s,at){
  const st=s?.backstagePolitics;
  if(st?.version!==BP_VERSION||!bpObject(st.travelApart))return;
  for(const k of Object.keys(st.travelApart)){
   const ids=k.split('|');if(ids.length!==2||!bpTravelApart(s,...ids,at))delete st.travelApart[k];
  }
 }
 // BP10: one directional consent effect, not an extra match modifier.
 function bpWorkingRelationship(s,a,b){
  const side=(from,to)=>{
   const r=bpRead(s,from,to);
   if(!r?.evidence.length)return {status:'unknown',delta:0};
   if(r.trust<=38)return {status:'caution',delta:-3};
   if(r.trust>=60&&r.respect>=6)return {status:'professional',delta:3};
   return {status:'neutral',delta:0};
  };
  return {w:side(a,b),f:side(b,a)};
 }
 // Keep the protective legacy refusal if actual professional evidence is
 // insufficient. The receiver's direction is the relevant one.
 function bpTagTurnCaution(s,receiver,actor){
  const status=bpWorkingRelationship(s,receiver,actor).w.status;
  if(status==='caution')return true;
  if(status==='professional')return false;
  return (bpOwn(s?.bonds?.pairs,pairKey(receiver,actor))?.score||0)<=-35;
 }

 // BP11: sustained dissatisfaction following an actual escalated dispute.
 // The existing bid and ownership systems remain authoritative.
 function bpRetentionConcern(s,id,at){
  const w=s?.roster?.find(x=>x.id===id);
  if(!w||!Number.isFinite(w.loyal)||!Number.isFinite(w.morale)||w.loyal>55||w.morale>60)return null;
  const candidates=Object.entries(s.bonds?.grudges||{}).filter(([key,g])=>g?.outcome==='escalated'&&Number.isInteger(g.closed)&&at>=g.closed&&at-g.closed<=6&&[g.origin,g.against].includes(id))
   .map(([key,g])=>({key,g,peer:g.origin===id?g.against:g.origin,score:bpOwn(s.bonds?.pairs,key)?.score||0}))
   .filter(c=>(c.score<=-35&&w.loyal<=45&&w.morale<=50||c.g.origin===id&&bpDirectionalConcern(s,id,c.peer,at))&&s.roster.some(x=>x.id===c.peer));
  candidates.sort((a,b)=>b.g.closed-a.g.closed||a.score-b.score||(a.key<b.key?-1:1));
  const c=candidates[0];return c?{id,peer:c.peer,episode:c.key+':'+c.g.opened}:null;
 }
 function bpRetentionBlocked(s,id){
  return (s.inbox||[]).some(m=>!m.answer&&['unhappy','poach','agent_bid','amb_ask','raise'].includes(m.dtype)&&m.args?.[0]===id);
 }
 function bpRetentionHear(s,a,b){
  const x=s.roster.find(w=>w.id===a),y=s.roster.find(w=>w.id===b);
  if(!x||!y)return false;
  return (x.pro??0)>=72&&(y.pro??0)>=72||!!bpMediator(s,a,b);
 }
 function bpRetentionInterest(s,id,at=bpWeek(s)){
  if(s?.backstagePolitics?.version!==BP_VERSION)return false;
  const r=bpOwn(s.backstagePolitics.retention,id);
  return !!(r?.status==='listening'&&Number.isInteger(r.until)&&at<r.until&&bpRetentionConcern(s,id,at)?.episode===r.episode);
 }
 function bpRetentionWeek(s,at){
  const st=s?.backstagePolitics;
  if(st?.version!==BP_VERSION)return;
  if(!bpObject(st.retention))st.retention={};
  const roster=new Set(s.roster.map(w=>w.id));
  for(const [id,r] of Object.entries(st.retention)){
   if(!roster.has(id)){
    for(const m of s.inbox||[])if(m.dtype==='bond_retention'&&!m.answer&&m.args?.[0]===id){m.answer='expired';m.read=true;m.outcome='The wrestler has left the stable.';}
    delete st.retention[id];continue;
   }
   const c=bpRetentionConcern(s,id,at);
   if(r.status==='asked'&&(!c||c.episode!==r.episode||at>=r.until)){
    for(const m of s.inbox||[])if(m.dtype==='bond_retention'&&!m.answer&&m.args?.[0]===id&&m.retentionAt===r.asked){m.answer='expired';m.read=true;m.outcome=c?'The request expired. They may now listen to outside offers.':'The immediate reason for leaving has eased.';}
    r.status=c&&c.episode===r.episode?'listening':'closed';r.until=at+4;
   }
   if(r.status==='listening'&&(!c||c.episode!==r.episode||at>=r.until))r.status='closed';
  }
  for(const id of [...roster].sort()){
   const c=bpRetentionConcern(s,id,at),old=bpOwn(st.retention,id);
   if(!c){if(old?.status==='watching')delete st.retention[id];continue;}
   if(old?.episode===c.episode){
    if(old.status==='watching'&&old.last!==at){old.weeks=old.last===at-1?old.weeks+1:1;old.last=at;}
    continue;
   }
   if(old?.status==='asked')continue;
   st.retention[id]={episode:c.episode,peer:c.peer,weeks:1,last:at,status:'watching'};
  }
 }
 function bpRetentionOffer(s,at){
  const st=s?.backstagePolitics;
  if(st?.version!==BP_VERSION||!bpObject(st.retention)||at-(st.lastRetention??-99)<4||
   (s.inbox||[]).some(m=>m.dtype==='bond_retention'&&!m.answer))return null;
  const choice=s.roster.filter(w=>{
   const r=bpOwn(st.retention,w.id);
   return r?.status==='watching'&&r.weeks>=2&&bpRetentionConcern(s,w.id,at)?.episode===r.episode&&!bpRetentionBlocked(s,w.id);
  }).sort((a,b)=>a.loyal-b.loyal||a.morale-b.morale||(a.id<b.id?-1:1))[0];
  if(!choice)return null;
  const r=st.retention[choice.id],peer=s.roster.find(w=>w.id===r.peer);
  r.status='asked';r.asked=at;r.until=at+3;st.lastRetention=at;
  return {from:choice.name,subject:choice.short+' is considering leaving',kind:'decision',dtype:'bond_retention',args:[choice.id,peer.id],retentionAt:at,
   body:['“After what happened with '+peer.short+', I’m not sure I want to stay here. I need this dealt with, or I’ll start listening to offers.”',
    'Dennis: this is about the real disagreement that escalated recently, not dressing-room gossip. They have been unhappy for at least two weekly reviews. There is no confirmed outside offer in this letter.'],
   options:[...(bpRetentionHear(s,choice.id,peer.id)?[{id:'hear',label:'Arrange a private reconciliation',hint:'A genuine attempt to settle the grievance. No fee or new booking promise.'}]:[]),
    {id:'release',label:'Agree to let them leave',hint:'Immediate mutual release; no transfer fee. Existing booking cancellation rules apply.'},
    {id:'refuse',label:'Keep the contract as it stands',hint:'Loyalty −6. They may be more receptive to rival bids.'}]};
 }
 function bpRetentionAnswer(s,m,opt,at){
  const [id,peer]=m.args,st=s?.backstagePolitics,r=bpOwn(st?.retention,id),w=s.roster.find(x=>x.id===id);
  const c=bpRetentionConcern(s,id,at);
  if(!w||r?.status!=='asked'||r.asked!==m.retentionAt||r.peer!==peer||c?.episode!==r.episode||at>=r.until){
   if(r?.status==='asked'&&r.asked===m.retentionAt)r.status='closed';
   return {text:'The request is no longer active. No contract change has been made.'};
  }
  if(opt==='hear'){
   if(!bpRetentionHear(s,id,peer))return {error:'A reconciliation is no longer suitable. Choose another response.'};
   const mediator=bpMediator(s,id,peer);
   shift(id,peer,20,'cleared','Held a private reconciliation after the retention request.','retention:'+m.id);
   w.loyal=G.clamp(w.loyal+4);r.status='closed';
   return {text:(mediator?mediator.name:'Dennis')+' heard both sides. '+w.short+' agrees to stay for now. No new promise or payment was made.'};
  }
  if(opt==='release'){
   r.status='closed';G.leave(w,0);
   return {text:w.short+' has left by mutual agreement and is now a free agent. No transfer fee was paid.'};
  }
  w.loyal=G.clamp(w.loyal-6);r.status='listening';r.until=at+4;
  return {text:w.short+' stays under the existing contract for now, but is open to rival offers. Loyalty −6.'};
 }
 // BP12: private AI stable politics derived from completed circuit receipts.
 // Explicit save argument: no G.S mutation or career RNG in this simulation.
 function bpCircuitPolitics(s,t,at){
  if(!Number.isInteger(at)||t?.lastResults?.week!==at||s?.worldV4?.version!==4)return;
  const st=s.backstagePolitics==null?bpMigrate(s):s.backstagePolitics;
  if(st?.version!==BP_VERSION||!bpObject(st.relations)||at<=(st.aiWeek??-1))return;
  st.aiWeek=at;
  const world=s.worldV4,owner=id=>{const c=bpOwn(world.contracts,id);return c?.owner==='ai'?c.agencyId:null;};
  const worked=new Map(),record=(id,pid,slot)=>{
   if(!owner(id))return;
   const old=worked.get(id),rank=D.SLOTS[slot]?.rank??-1;
   if(!old||rank>old.rank)worked.set(id,{pid,rank});
  };
  for(const m of t.lastResults.matches||[]){
   record(m.a,m.pid,m.slotA);record(m.b,m.pid,m.slotB);
   if(owner(m.a)&&owner(m.b)&&m.stars>=3.5&&bpKey(m.a,m.b))
    bpObserve(s,m.a,m.b,1,'match','ai-match:'+at+':'+pairKey(m.a,m.b));
  }
  for(const m of t.lastResults.tagMatches||[]){
   // Tag receipts prove attendance; without individual billing, don't
   // fabricate singles rank or compare them against a singles peer.
   for(const id of m.participants||[])record(id,m.pid,null);
  }
  const worker=id=>G.personnel(s,id),teams=t.teams||[];
  for(const team of teams){
   const agency=bpOwn(world.agencies,team.id);if(!agency)continue;
   const ids=[...new Set(team.roster.filter(id=>owner(id)===team.id&&bpId(id)))].sort();
   const old=bpObject(agency.politics)&&agency.politics.version===1?agency.politics:null;
   const history=(Array.isArray(old?.weeks)?old.weeks:[]).filter(x=>Number.isInteger(x.at)&&x.at>=at-3&&x.at<at);
   const rows={};
   for(const id of ids){
    const w=worker(id),m=worked.get(id),c=world.contracts[id];if(!w)continue;
    rows[id]={rank:m?.rank??-1,division:D.divisionOf(id),ability:[w.ring,w.psych,w.heat].every(Number.isFinite)?Math.round(w.ring*.4+w.psych*.25+w.heat*.35):null,joined:c.signedWeek??null};
   }
   const weeks=[...history,{at,rows}].slice(-4),cases={};
   for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
    const a=ids[i],b=ids[j],x=worked.get(a),y=worked.get(b);
    if(x&&y&&x.pid&&x.pid===y.pid)bpObserve(s,a,b,1,'ai_shared_show','ai-show:'+at+':'+pairKey(a,b));
   }
   for(const id of ids){
    const w=worker(id),x=rows[id],prior=bpOwn(old?.cases,id);
    if(!w||!x)continue;
    const choices=[];
    for(const peer of ids){
     const y=rows[peer];if(peer===id||!y||x.division!==y.division||x.ability==null||y.ability==null||y.ability-x.ability>12)continue;
     const comparable=weeks.filter(z=>{const a=bpOwn(z.rows,id),b=bpOwn(z.rows,peer);return a?.rank>=0&&b?.rank>=0&&a.joined===x.joined&&b.joined===y.joined;});
     const a=comparable.filter(z=>z.rows[id].rank>=2).length,b=comparable.filter(z=>z.rows[peer].rank>=2).length;
     if(comparable.length>=3&&b-a>=2&&(w.ego>=65||['push','title','stage'].includes(s.ambitions?.w?.[id]?.kind))&&x.rank>=0&&x.rank<2&&y.rank>=2)
      choices.push({peer,gap:b-a});
    }
    choices.sort((a,b)=>b.gap-a.gap||(a.peer<b.peer?-1:1));
    const c=choices[0];
    if(c){
     const same=prior?.peer===c.peer,first=same?prior.first:at;
     const d=bpDisposition(s,w,c.peer)?.scores;
     const urgent=Number.isFinite(d?.advocacy)&&d.advocacy>=60;
     cases[id]={peer:c.peer,first,last:at,level:Math.min(3,(same?prior.level:0)+1),status:'unresolved',urgent};
     if(!same||at-(prior.lastEvidence??-99)>=3){
      bpObserve(s,id,c.peer,-1,'opportunity_gap','ai-billing:'+at+':'+id+':'+c.peer);
      cases[id].lastEvidence=at;
     }else cases[id].lastEvidence=prior.lastEvidence;
    }else if(prior&&ids.includes(prior.peer)&&at-prior.last<=3&&x.rank<2){
     cases[id]={...prior};
    }else if(prior&&x.rank>=2){
     // A featured appearance is tangible progress, not a guaranteed title.
     const r=bpRead(s,id,prior.peer),key=bpKey(id,prior.peer);
     if(r&&bpOwn(st.relations,key)){r.jealousy=Math.max(0,r.jealousy-2);st.relations[key]=bpNormalise(r);}
    }
   }
   agency.politics={version:1,weeks,cases};
  }
 }
 function bpAIPressure(s,teamId,id,at){
  const c=bpOwn(s?.worldV4?.contracts,id);
  if(c?.owner!=='ai'||c.agencyId!==teamId)return 0;
  const p=bpOwn(s.worldV4.agencies,teamId)?.politics,r=bpOwn(p?.cases,id);
  return p?.version===1&&r?.status==='unresolved'&&Number.isInteger(r.last)&&at>=r.last&&at-r.last<=3?Math.min(3,r.level||0):0;
 }
 // Read-only validation of existing joint-training agreements, also used at
 // settlement. Legacy overlapping agreements keep the first eligible pair.
 function bpTrainingPairs(s){
  const ids=new Set((s?.roster||[]).map(w=>w.id)),used=new Set(),out=[];
  for(const key of Array.isArray(s?.bonds?.trainingPairs)?s.bonds.trainingPairs:[]){
   if(typeof key!=='string')continue;
   const [a,b,...rest]=key.split('|');
   if(rest.length||!bpKey(a,b)||key!==pairKey(a,b)||!ids.has(a)||!ids.has(b)||used.has(a)||used.has(b)||(bpOwn(s.bonds.pairs,key)?.score||0)<35)continue;
   out.push(key);used.add(a);used.add(b);
  }
  return out;
 }
 // BP13: manager-facing read model. Only current stable members and actual
 // received messages/arrangements. No hidden AI cases or gossip holder graph.
 function bpLockerBrief(s,at=bpWeek(s)){
  const roster=Array.isArray(s?.roster)?s.roster:[],ids=new Set(roster.map(w=>w.id)),known=id=>ids.has(id);
  const messages=(s?.inbox||[]).filter(m=>m.kind==='decision'&&!m.answer&&['bond_grudge','bond_retention','bond_mentor','bond_friends','bond_score','bond_vouch'].includes(m.dtype)&&known(m.args?.[0])&&(!['bond_grudge','bond_retention','bond_mentor','bond_friends'].includes(m.dtype)||known(m.args?.[1])));
  const disputes=bpDisputes(s).filter(d=>known(d.origin)&&known(d.against)&&(d.status==='open'||Number.isInteger(d.closed)&&at>=d.closed&&at-d.closed<=4));
  const arrangements=bpActiveMentors(s,at).map(m=>({kind:'mentoring',a:m.mentor,b:m.pupil,end:m.end}));
  for(const key of bpTrainingPairs(s)){const [a,b]=key.split('|');const paused=[a,b].some(id=>{const w=roster.find(w=>w.id===id);return w.injury||w.program;});arrangements.push({kind:'joint_training',a,b,paused:!!paused});}
  const pairs=[];
  for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++){
   const a=roster[i].id,b=roster[j].id;
   if(!bpKey(a,b))continue;
   const p=bpOwn(s?.bonds?.pairs,pairKey(a,b)),n=p?.score||0,work=bpPlanningAdvice(s,a,b,roster[i].short,roster[j].short);
   if(bpTravelApart(s,a,b,at))arrangements.push({kind:'travel',a,b,end:s.backstagePolitics.travelApart[pairKey(a,b)].end});
   // Qualitative assessment only; no numeric private axes or invented alliances.
   const regard=label(n)||(n>=15?'Getting on':n<=-15?'Some friction':null);
   if(regard||work)pairs.push({a,b,regard,work:work?.text||null,reason:p?.history?.[0]?.text||null});
  }
  const circles=bpCircles(s).map(c=>c.members.slice());
  const support=roster.flatMap(w=>{const supporters=bpInfluence(s,w.id)?.supporters||[];return supporters.length>=2?[{id:w.id,peers:supporters.map(p=>p.id)}]:[];});
  const retention=roster.flatMap(w=>{
   const r=s?.backstagePolitics?.version===BP_VERSION?bpOwn(s.backstagePolitics.retention,w.id):null;
   if(r?.status==='asked'&&at<r.until&&bpRetentionConcern(s,w.id,at)?.episode===r.episode)return [{id:w.id,status:'Considering leaving — decision needed',end:r.until}];
   return bpRetentionInterest(s,w.id,at)?[{id:w.id,status:'Listening to outside offers',end:r.until}]:[];
  });
  const reports=(s?.inbox||[]).filter(m=>m.kind==='info'&&m.subject==='A private grievance is getting around'&&Number.isInteger(m.season)&&Number.isInteger(m.week)&&at-((m.season-1)*16+m.week)>=0&&at-((m.season-1)*16+m.week)<4).slice(0,3).map(m=>({id:m.id,subject:m.subject,at:(m.season-1)*16+m.week}));
  return {messages:messages.map(m=>({id:m.id,subject:m.subject,from:m.from})),disputes,arrangements,pairs,circles,support,retention,reports};
 }
 // Directional data is collected only for recognised, sourced events.
 root.OfficeBackstagePolitics=Object.freeze({VERSION:BP_VERSION,AXES:BP_AXES,key:bpKey,read:bpRead,migrate:bpMigrate,planningAdvice:bpPlanningAdvice,disposition:bpDisposition,complaint:bpComplaint,circles:bpCircles,circleAdvice:bpCircleAdvice,influence:bpInfluence,mediator:bpMediator,mentors:bpActiveMentors,mentorTraining:bpMentorTraining,pruneMentors:bpPruneMentors,fairness:bpFairness,fairAdvice:bpFairAdvice,gossipKnown:bpGossipKnown,disputes:bpDisputes,disputeExchange:bpDisputeExchange,travelApart:bpTravelApart,workingRelationship:bpWorkingRelationship,tagTurnCaution:bpTagTurnCaution,retentionInterest:bpRetentionInterest,circuitPolitics:bpCircuitPolitics,aiPressure:bpAIPressure,lockerBrief:bpLockerBrief});

 root.OfficeBonds={state,get,score,label,shift,list,pairKey};
})(typeof window!=='undefined'?window:globalThis);
