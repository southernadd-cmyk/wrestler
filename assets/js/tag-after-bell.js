/* THE OFFICE — after the bell, for tag teams (Phase E2).
   Once a tag match is settled, your team can stage an angle, then optionally speak: celebrate together, credit a partner,
   stare down the other team, protect the partner who took the fall, blame them, or jump the
   other team. A turn agreed in the team meeting plays out instead; a partnership gone sour can
   end on its own, without anybody agreeing to it. The two leave different consequences.
   The singles after-bell is built around one pair; this is the four-person scene beside it,
   using the same bonds, memories, feuds, heat, morale and promoter trust.
   Deterministic: every outcome is read from the save and hashed from the fixture id, and each
   scene settles once. */
(function installTagAfterBell(root){'use strict';
 if(!root.OfficeFeatures?.tagTeams)return;
 const G=root.OfficeGame,D=root.OfficeData;
 if(!G)return;
 function hash(text){let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return ((h>>>0)%10007)/10007;}
 const clamp=(n,a=0,b=100)=>Math.max(a,Math.min(b,Math.round(n)));
 const bondOf=(a,b)=>root.OfficeBonds?.score?.(a,b)||0;
 const bond=(a,b,d,kind,text,src)=>root.OfficeBonds?.shift?.(a,b,d,kind,text,src);
 const remember=(wid,kind,text,rid,shift,src)=>root.OfficeMemory?.remember?.(wid,kind,text,rid,shift,0,src);
 const likesTrouble=p=>['aggressive','showman'].includes(p?.personality);
 // The team's own trust and commitment (Phase F): what happened after the bell is
 // something each partner remembers about the other. An agreed turn moves none of it.
 function partners(s,x,change,text,kind){const TT=root.OfficeTagTeams,t=TT?.get?.(s,x.c.a);if(t)TT.relate(s,t,change,text,x.c.id+':after:'+kind);}

 // Persist visual instructions by narrative index; old saves without cues remain readable.
 function cue(st,id,actors=[],extra={}){(st.cues??=[]).push({index:st.log.length,id,actors:actors.filter(Boolean),...extra});}
 function state(s=G.S){if(!s?.tagBookings)return null;s.tagBookings.after??={};return s.tagBookings.after;}

 // Capture only witnessed match facts, including named participants from
 // earlier legal pairings. Unknown old-save fields remain unknown.
 function capture(c,r,h){
  const ids=[...c.aMembers,...c.bMembers],tape=Array.isArray(r.events)?r.events:null;
  const condition=Object.fromEntries(ids.map(id=>{const q=r.condition?.[id];return [id,{injured:q&&typeof q.injury==='number'?q.injury>0:typeof q?.injury==='boolean'?q.injury:null,part:q?.injuryPart||null,stamina:Number.isFinite(q?.stamina)?q.stamina:null}];}));
  const fouls=(tape||[]).flatMap(e=>{
   const side=e.id==='illegal_interference'?e.side:e.graph&&e.id==='cheap_shot'?e.preControl:null;
   if(!['w','f'].includes(side))return [];
   const by=e.id==='illegal_interference'?e.by:e.participants?.[side],on=e.id==='illegal_interference'?e.on:e.participants?.[side==='w'?'f':'w'];
   const own=side==='w'?c.aMembers:c.bMembers,other=side==='w'?c.bMembers:c.aMembers;
   return own.includes(by)&&other.includes(on)?[{id:e.id,seq:e.seq??null,side,by,on}]:[];
  });
  if(['w','f'].includes(r.terminalDirty)){
   const side=r.terminalDirty,by=r.legalAtBell?.[side],on=r.legalAtBell?.[side==='w'?'f':'w'];
   if((side==='w'?c.aMembers:c.bMembers).includes(by)&&(side==='w'?c.bMembers:c.aMembers).includes(on))
    fouls.push({id:'terminal_dirty',seq:null,side,by,on});
  }
  const corner=k=>k?{second:k.second||null,secondName:k.secondName||null,job:k.job||null,fired:!!k.fired,ok:!!k.ok,ejected:!!k.ejected,dq:!!k.dq,hurtRef:!!k.hurtRef}:null;
  return {v:1,finish:r.finish||null,route:r.route||null,winner:r.winner||null,scorer:r.scorer||null,loser:r.loser||null,
   legal:{w:c.aMembers.includes(r.legalAtBell?.w)?r.legalAtBell.w:null,f:c.bMembers.includes(r.legalAtBell?.f)?r.legalAtBell.f:null},condition,
   dirty:{w:fouls.some(e=>e.side==='w')?true:tape?false:null,f:fouls.some(e=>e.side==='f')?true:tape?false:null},fouls,ringside:corner(h?.ringside),rivalCorner:corner(h?.rivalCorner)};
 }
 // What the scene works from: the fixture, its settled result, who scored and who took the fall.
 function ctx(s,cid){
  const c=(s.tagBookings?.fixtures||[]).find(c=>c.id===cid&&c.status==='complete');
  const r=(s.tagCircuit?.results||[]).find(r=>r.id===cid);
  if(!c||!r)return null;
  const ours=c.aMembers.slice(),w=ours.map(id=>G.W(id));if(w.some(x=>!x))return null;
  const won=!!r.winner&&r.winner===c.a,lost=!!r.winner&&r.winner!==c.a;
  const scorer=won&&ours.includes(r.scorer)?r.scorer:null,fallen=lost&&ours.includes(r.loser)?r.loser:null;
  const refusal=r.events?.findLast(e=>e.id==='tag_refused'&&e.side==='w'&&e.from!==e.to&&ours.includes(e.from)&&ours.includes(e.to));
  const mate=id=>ours.find(m=>m!==id);
  const theirs=c.bMembers.map(id=>root.OfficeTagCircuit.worker(s,id)||G.F(id)||G.W(id)||{id,short:id,name:id});
  const facts=s.tagBookings?.after?.[cid]?.facts||capture(c,r,s.history?.find(h=>h.cid===cid));
  const hurt=ids=>ids.some(id=>facts.condition[id]?.injured===true);
  // Fixture ids restart in every career, so outcomes hash on the id and the match's own seed.
  return {key:c.id+'|'+(c.seed??''),c,r,ours,w,won,lost,scorer,fallen,refusal,mate,theirs,p:G.P(c.pid),stars:Number(r.stars)||0,crowd:Number(r.crowd)||0,
   facts,hurt,anyHurt:hurt([...ours,...c.bMembers]),saves:id=>r.condition?.[id]?.saves||0,injured:id=>facts.condition[id]?.injured===true,
   short:id=>G.W(id)?.short||G.F(id)?.short||theirs.find(f=>f.id===id)?.short||id};
 }
 function teamFeud(s,x,d,target=x.c.b){
  const k=x.c.a+':'+target,fd=s.feuds[k]||(s.feuds[k]={wid:x.c.a,rid:target,format:'tag',heat:0,matches:0,closed:false,since:G.abs()});
  if(fd.closed&&d>0){fd.closed=false;fd.matches=Math.max(1,fd.matches);}
  fd.heat=clamp(fd.heat+d);return fd.heat;
 }

 // Optional observed openings: one shared deterministic budget, never
 // change the match result or create a physical attack. Candidate actors
 // are the named participants in the tape, not today's team roster.
 const interfered=k=>!!(k?.fired&&k.ok&&['runin','argue','distract','refbump'].includes(k.job));
 const bounded=n=>Math.max(.12,Math.min(.88,n));
 function responseChance(x,from,to,kind){
  const f=x.theirs.find(w=>w.id===to),w=x.w.find(w=>w.id===from);
  if(!f||!w)return .5;
  const b=bondOf(from,to),hostility=kind==='apologise'||kind==='answer_protest';
  return bounded(.52+((f.pro??50)-50)*.004-((f.ego??50)-50)*.002+b*.003-(hostility?.12:0));
 }
 function openingCandidates(s,x){
  const e=x.facts,{from,to}=handshakePair(x),out=[];
  const add=(id,actor,target,weight,line,extra={})=>out.push({id,actor,target,weight,line,...extra});
  const ownHurt=x.ours.find(id=>x.injured(id)),rivalHurt=x.c.bMembers.find(id=>x.injured(id));
  if(ownHurt)add('own_assistance',ownHurt,null,.22,x.short(ownHurt)+' signals to the referee for assistance.');
  if(rivalHurt)add('official_space',null,rivalHurt,.26,'The referee asks both teams to give the officials room to attend to '+x.short(rivalHurt)+'.');
  if(x.anyHurt)return out;
  const foul=e.fouls.findLast(q=>q.side==='w');
  if(foul)add('rival_protest',foul.on,foul.by,.16+.12*(1-responseChance(x,foul.by,foul.on,'answer_protest')),x.short(foul.on)+' demands an explanation from '+x.short(foul.by)+' for the cheap shot.');
  const corner=e.rivalCorner;
  if(interfered(corner)&&!corner.ejected&&corner.second&&corner.secondName&&![...x.ours,...x.c.bMembers].includes(corner.second))
   add('corner_protest',corner.second,from,.22,corner.secondName+' calls towards the ring, defending their involvement.',{actorName:corner.secondName,role:'corner'});
  if(e.legal.w&&e.legal.f&&e.dirty.w===false&&e.dirty.f===false&&!interfered(e.ringside)&&!interfered(corner)&&e.winner&&x.stars>=3.5&&Object.values(e.condition).every(q=>q.injured===false))
   add('respect_offer',to,from,.20*responseChance(x,from,to,'acknowledge'),x.short(to)+' gestures for '+x.short(from)+' to join them in acknowledging the crowd.');
  return out;
 }
 function selectOpening(s,x){
  const cs=openingCandidates(s,x),sum=cs.reduce((n,q)=>n+q.weight,0),total=Math.min(.35,sum);
  let roll=hash(x.key+'|p8c|opening');if(!sum||roll>=total)return null;
  roll=roll/total*sum;const chosen=cs.find(q=>(roll-=q.weight)<0)||cs.at(-1);
  const {weight,...event}=chosen;return {v:1,...event};
 }
 // Choices are generated from the very same evidence used to perform them.
 // No extra physical contact; the named wrestler in a grievance is retained.
 function contextOptions(s,x,st){
  const e=x.facts,{from,to}=handshakePair(x),o=st.intervention,out=[];
  const add=(id,label,hint,a,b,good,bad,kind,extra={})=>{
   const p=bad?responseChance(x,a,b,id):1;
   out.push({id,label,hint,from:a,to:b,good,bad,kind,chance:p,...extra,tags:[...(bad?['Positive response: '+Math.round(p*100)+'%']:[]),...((good.bond||bad?.bond)?['Bond may change']:[]),...((good.feud||bad?.feud)?['Team feud heat may change']:[]),...(good.trust?['Promoter trust ▲']:[]), 'No contact']});
  };
  const ownInjured=x.ours.find(id=>x.injured(id));
  if(o?.id==='own_assistance'||o?.id==='official_space'||ownInjured){
   const injured=o?.id==='own_assistance'||o?.id==='official_space'?o.actor||o.target:ownInjured,own=x.ours.includes(injured);
   add('give_space','Give the officials room','Let the officials attend to '+x.short(injured)+'.',own?x.mate(injured):from,injured,{id:'officials_attend',trust:1},null,'care');
  }
  for(const injured of x.c.bMembers.filter(id=>x.injured(id)))
   add('check_injury:'+injured,'Check on '+x.short(injured),'Ask the referee to attend to the injured opponent.',from,injured,{id:'appreciate',bond:8,trust:1},{id:'space',bond:2},'care');
  if(x.anyHurt)return out;
  if(o?.id==='respect_offer')add('join_respect','Join the opponent in acknowledging the crowd','Answer the gesture without contact.',o.target,o.actor,{id:'shared_respect',bond:8,morale:2},{id:'brief_respect',bond:3},'respect');
  if(o?.id==='rival_protest')add('answer_protest','Answer '+x.short(o.actor)+'’s protest','Respond to the witnessed grievance.',o.target,o.actor,{id:'hear_explanation',bond:2},{id:'reject_explanation',bond:-3,feud:6},'dispute');
  if(o?.id==='corner_protest')add('address_corner','Respond to '+o.actorName,'Answer the protest from inside the ring.',from,to,{id:'corner_ignored',bond:1},{id:'corner_backed',bond:-3,feud:6},'dispute',{corner:o.actor,cornerName:o.actorName});
  if(e.legal.w&&e.legal.f&&x.stars>=3&&e.winner&&e.dirty.w===false&&!interfered(e.ringside))
   add('acknowledge','Applaud the other team','Recognise the match without insisting on a handshake.',from,to,{id:'reciprocate',bond:7,morale:2},{id:'dismiss',bond:-2,feud:3},'respect');
  const foul=e.fouls.findLast(q=>q.side==='w');
  if(foul)add('apologise','Apologise for '+x.short(foul.by)+'’s cheap shot','The wrestler who actually committed it offers an apology.',foul.by,foul.on,{id:'accept_apology',bond:8,feud:-5},{id:'reject_apology',bond:-3,feud:5},'respect');
  const opposing=e.fouls.findLast(q=>q.side==='f');
  if(['dq','countout','nc'].includes(e.finish)||opposing||interfered(e.rivalCorner))
   add('protest','Ask the referee to explain the finish','The decision stands, regardless of the response.',opposing?.on||from,opposing?.by||to,{id:'disengage',morale:1},{id:'argue_back',bond:-3,feud:7},'dispute');
  if(interfered(e.rivalCorner)&&e.rivalCorner.second&&e.rivalCorner.secondName)
   add('confront_corner','Call out the ringside interference','Raise the witnessed interference without entering the aisle.',from,to,{id:'distance_corner',bond:3,feud:2},{id:'defend_corner',bond:-4,feud:8},'dispute',{corner:e.rivalCorner.second,cornerName:e.rivalCorner.secondName});
  return out;
 }
 // One additional decision per confrontation. The original angle and
 // microphone receipts are never replayed, nor does proposing a rematch
 // create a second offer. The follow-up records only its own consequences.
 const unresolved=new Set(['reject_explanation','corner_backed','reject_apology','argue_back','defend_corner']);
 function followOptions(s,x,st){
  const f=st.follow;if(!f||f.choice)return [];
  if(f.type==='partner')return [
   {id:'partner_ack',label:'Acknowledge '+x.short(f.to)+'’s point',hint:'Give their disagreement room without undoing the public statement.',tags:['Bond +4','Partner trust +4']},
   {id:'partner_insist',label:'Stand by '+x.short(f.from)+'’s statement',hint:'Make clear whose view it was. Your partner may resent being dismissed.',tags:['Bond −3','Partner trust −4']},
   {id:'partner_private',label:'Discuss it backstage',hint:'Close the public exchange without taking sides.',tags:['No further escalation']}
  ];
  const p=responseChance(x,f.from,f.to,'defuse'),pct=Math.round(p*100)+'%';
  return [
   {id:'follow_leave',label:'Leave it there',hint:'The referee separates them without another argument.',tags:['Safe']},
   {id:'follow_defuse',label:'Try to calm things down',hint:'Give '+x.short(f.to)+' an opportunity to let it go.',tags:['Calm reply: '+pct,'Bond +4 / Feud heat +2']},
   {id:'follow_press',label:'Stand your ground',hint:'Insist on your position without physical contact.',tags:['Backs off: '+pct,'Feud heat +3 or +7','Bond risk']},
   {id:'follow_challenge',label:'Suggest settling it in another match',hint:'Test their interest; a formal offer still requires a separate microphone request.',tags:['Interested: '+pct,'Feud heat +5 or +2']}
  ];
 }
 function resolveFollow(s,st,x,id){
  const f=st.follow,a=x.short(f.from),b=x.short(f.to),src=st.cid+':after:follow';
  let reaction,line,delta=0,feud=0,trust=0,kind='resolved';
  if(f.type==='partner'){
   if(id==='partner_ack'){reaction='acknowledged';line=a+' acknowledges '+b+'’s point. They agree to discuss it together backstage.';delta=4;trust=4;kind='respect';}
   else if(id==='partner_insist'){reaction='dismissed';line=a+' stands by the statement. '+b+' makes clear that they do not speak for both partners.';delta=-3;trust=-4;kind='dispute';}
   else{reaction='private';line='The manager ends the public exchange. '+a+' and '+b+' agree to discuss their disagreement backstage.';}
  }else{
   const p=responseChance(x,f.from,f.to,'defuse'),ok=hash(x.key+'|p8d|'+f.origin+'|'+id)<p;
   if(id!=='follow_leave')f.chance=Math.round(p*100);
   if(id==='follow_leave'){reaction='ended';line=a+' steps away. The referee ushers both teams apart.';}
   else if(id==='follow_defuse'){reaction=ok?'calmed':'unresolved';line=ok?b+' accepts '+a+'’s gesture and backs away.':b+' refuses to drop the argument. The referee separates the teams.';delta=ok?4:0;feud=ok?-4:2;kind=ok?'respect':'dispute';}
   else if(id==='follow_press'){reaction=ok?'backs_off':'heated';line=ok?b+' backs away rather than prolong the dispute.':b+' answers angrily before the referee ends the exchange.';delta=ok?0:-4;feud=ok?3:7;kind=ok?'resolved':'dispute';}
   else{reaction=ok?'interested':'rebuffed';line=ok?b+' signals interest in another match with '+x.c.aName+'.':b+' dismisses the suggestion and turns away.';delta=ok?0:-2;feud=ok?5:2;kind=ok?'challenge':'dispute';}
  }
  f.choice=id;f.reaction=reaction;f.kind=kind;f.line=line;
  cue(st,'followResponse',[f.from,f.to],{choice:id,reaction});st.log.push(line);
  if(delta){bond(f.from,f.to,delta,delta>0?'respect':'grudge',line,src);st.cons.push({text:a+' / '+b+' bond '+(delta>0?'+':'')+delta+'.',tone:Math.sign(delta)});}
  if(trust){partners(s,x,{trust:{[f.to]:trust}},line,'mic-follow');st.cons.push({text:b+' trust '+(trust>0?'+':'')+trust+'.',tone:Math.sign(trust)});}
  if(feud){const fd=s.feuds[x.c.a+':'+x.c.b];if(feud>0||fd&&!fd.closed)st.cons.push({text:'Team feud heat '+teamFeud(s,x,feud)+'.',tone:Math.sign(feud)});}
  st.stage=f.type==='partner'?'done':'postAngle';record(s,st,x);G.save();return true;
 }
 function performContext(s,st,x,n){
  const a=x.short(n.from),b=x.short(n.to),good=!n.bad||hash(x.key+'|p8c|'+n.id)<n.chance,r=good?n.good:n.bad;
  const lines={
   give_space:[a+' signals for the officials to take over.', 'The officials attend to '+b+'. Both teams give them room.'],
   check_injury:[a+' asks the referee to check on '+b+' and steps back.',good?b+' acknowledges the gesture.':b+' signals for space. The officials take over.'],
   join_respect:[a+' joins '+b+' in acknowledging the crowd.',good?b+' applauds as they turn to the audience.':b+' gives a brief nod and steps away.'],
   answer_protest:[a+' stops and answers '+b+' from a distance.',good?b+' hears the explanation and backs away.':b+' shakes their head and continues the argument.'],
   address_corner:[a+' answers '+n.cornerName+' from inside the ring.',good?b+' gestures for their corner to leave it there.':b+' backs their corner and keeps arguing.'],
   acknowledge:[a+' applauds '+x.c.bName+'.',good?b+' applauds in return.':b+' turns away without applauding.'],
   apologise:[a+' gestures an apology to '+b+' for the cheap shot.',good?b+' accepts the apology and backs away.':b+' shakes their head. An apology is not enough tonight.'],
   protest:[a+' asks the referee to explain the decision.',good?b+' leaves the discussion to the referee. The decision stands.':b+' argues their side. The referee refuses to reopen the match.'],
   confront_corner:[a+' points towards ringside, protesting the interference.',good?b+' refuses to defend the interference.':b+' defends their corner’s actions.']
  }[n.id.split(':')[0]];
  st.choice=n.id;st.angle=n.id;st.stage=n.kind==='care'?'done':'postAngle';
  st.contextAngle={id:n.id,from:n.from,to:n.to,reaction:r.id,chance:Math.round(n.chance*100),kind:!good&&r.feud>0?'dispute':n.kind,opening:st.intervention?.id||null,...(n.corner?{corner:n.corner}:{})};
  cue(st,'contextAction',[n.from,n.to],{action:n.id});st.log.push(lines[0]);
  cue(st,'contextReaction',[n.to,n.from],{reaction:r.id});st.log.push(lines[1]);st.publicLine=lines.join(' ');
  const add=(text,tone)=>st.cons.push({text,tone}),src=st.cid+':after:context';
  if(r.bond){bond(n.from,n.to,r.bond,r.bond>0?'respect':'grudge',st.publicLine,src);add(a+' / '+b+' bond '+(r.bond>0?'+':'')+r.bond+'.',Math.sign(r.bond));}
  if(r.feud){const fd=s.feuds[x.c.a+':'+x.c.b];if(r.feud>0||fd&&!fd.closed)add('Team feud heat '+teamFeud(s,x,r.feud)+'.',Math.sign(r.feud));}
  if(r.morale){const w=G.W(n.from);w.morale=clamp(w.morale+r.morale);add(a+' morale +'+r.morale+'.',1);}
  if(r.trust){x.p.trust=clamp(x.p.trust+r.trust);add(x.p.name+' trust +'+r.trust+'.',1);}
  if(!x.anyHurt&&unresolved.has(r.id)){st.follow={type:'rival',origin:r.id,from:n.from,to:n.to,choice:null};st.stage='follow';}
  record(s,st,x);G.save();return true;
 }

 // The call your team can make, from what actually happened.
 const ACTIONS={
  handshake:{label:'Offer a handshake',hint:'A gesture of respect to the opposing team. They may not accept.'},
  celebrate:{label:'Celebrate together',hint:'Both partners go round the barrier. It works if the crowd is still with them.'},
  credit:{label:'Credit your partner',hint:'The one who scored gives their partner the credit.'},
  staredown:{label:'A four-way stare-down',hint:'Nobody leaves. The crowd can see this is not finished.'},
  protect:{label:'Protect your partner',hint:'Stand by the one who took the fall. Leave for treatment if anyone is injured; otherwise choose whether to speak.'},
  blame:{label:'Blame your partner',hint:'In front of everyone. The one who took the fall may not stand there and take it.'},
  beatdown:{label:'Attack after the bell',hint:'Both of you jump the other team. Big heat if they agreed; a real fight if they did not.'},
  challenge:{label:'Call for another match',hint:'Take the microphone and challenge the opposing team to settle it.'},
  none:{label:'Leave without an angle or speech',hint:'End the scene safely. Choose a microphone option instead if you want to speak.'}
 };
 function handshakePair(x){
  const from=x.facts.legal.w||x.scorer||x.fallen||x.ours[0],to=x.facts.legal.f||x.c.bMembers[0];
  return {from,to};
 }
 function handshakeChance(s,x){
  const {from,to}=handshakePair(x),f=x.theirs.find(w=>w.id===to),b=bondOf(from,to);
  const feud=s.feuds[x.c.a+':'+x.c.b],dirty=x.facts.dirty.w===true||x.facts.ringside?.fired&&x.facts.ringside.ok&&['runin','argue','distract','refbump'].includes(x.facts.ringside.job);
  // Respect and hostility change the odds, not a guarantee of consent.
  return Math.max(.08,Math.min(.94,.56+((f?.pro??50)-50)*.004-((f?.ego??50)-50)*.002+b*.003-(feud&&!feud.closed?(feud.heat||0)*.002:0)-(dirty?.22:0)));
 }
 function beatdownChance(s,x){
  const fd=s.feuds[x.c.a+':'+x.c.b],ego=x.theirs.reduce((n,f)=>n+(f.ego??50),0)/x.theirs.length,pro=Math.min(...x.theirs.map(f=>f.pro??50));
  return Math.max(.15,Math.min(.8,.4+(fd&&!fd.closed&&fd.heat>=40?.15:0)+(x.stars>=3?.1:0)-(ego>=65?.1:0)+(pro-50)*.003));
 }
 function walkChance(x,blamer){
  const ego=Math.max(G.W(x.fallen).ego||0,G.W(blamer).ego||0);
  return ego>=70?Math.min(.75,.25+(ego-70)/40):0;
 }
 const replies=[
  {id:'support',label:'Back the fallen partner',hint:'Stand beside them and take their answer seriously.',tags:['Trust ▲']},
  {id:'settle',label:'Bring them back together',hint:'Bring the team backstage for a quiet conversation.',tags:['Morale ▲']},
  {id:'handmic',label:'Give them the microphone',hint:'Let the fallen partner decide what to say, or hand it back without a speech.',tags:['Post-match promo']}
 ];
 const copy=v=>JSON.parse(JSON.stringify(v));
 function storyOf(s,h){
  const a=h?.after;
  if(!a||a.terminal===false)return null;
  // Legacy saves may contain a provisional story; trust the retained stage.
  const st=s?.tagBookings?.after?.[h.cid];
  if(st&&st.stage!=='done')return null;
  return a.story?.v===1&&a.story.cid===h.cid?a.story:null;
 }
 function record(s,st,x){
  const h=s.history.find(row=>row.cid===st.cid);if(!h)return;
  const terminal=st.stage==='done',prior=h.after?.effects||[];
  const angleKind=st.turn?'attack':st.contextAngle?.kind||({handshake:st.handshake?.accepted?'respect':'dispute',beatdown:st.worked?'attack':'scuffle',staredown:'dispute',blame:'dispute',confront:'dispute',micRespect:'respect',micGloat:'dispute',micConcede:'respect',micRematch:'challenge',protect:'care',credit:'respect',celebrate:'respect',challenge:'challenge'})[st.choice];
  const micKind=st.mic?.kind;
  const kind=st.turn?angleKind:st.demand?'challenge':st.follow?.choice&&st.follow.type==='rival'?st.follow.kind:angleKind||micKind||({respect_offer:'respect',own_assistance:'care',official_space:'care',rival_protest:'dispute',corner_protest:'dispute'})[st.intervention?.id];
  const angleText=st.turn?x.short(st.turn.by)+(st.turn.agreed?' performed the agreed attack on ':' attacked ')+x.short(st.turn.on)+'. '+x.c.aName+' split up.':st.publicLine||(!st.mic||st.angle?st.log[st.intervention?2:1]:null);
  // Public reporting must not expose private consent or the simulation roll.
  const publicAngle=st.turn?x.short(st.turn.by)+' turned on '+x.short(st.turn.on)+'. '+x.c.aName+' split up.':angleText;
  const text=[st.intervention?.line,publicAngle,st.mic?.text,st.mic?.partnerReaction?.report,st.mic?.outcome?.line,st.demand?.line,st.follow?.line].filter(Boolean).join(' ');
  const actors=[...new Set((st.cues||[]).filter(q=>q.id!=='opening').flatMap(q=>q.actors||[]))];
  const story=terminal&&kind&&text?{v:1,cid:st.cid,wid:h.wid,rid:h.rid,pid:x.c.pid,format:'tag',teams:{w:x.c.a,f:x.c.b},actors,kind,text}:null;
  const receipt={v:2,terminal,stage:st.stage,plan:st.choice||null,teams:{w:x.c.a,f:x.c.b},actors,
   ...(story?{story}:{}),...(st.turn?{turn:copy(st.turn),split:!!st.split}:{}),...(st.angle?{angle:st.angle}:{}),
   ...(st.freshness?{freshness:copy(st.freshness)}:{}),...(st.handshake?{handshake:copy(st.handshake)}:{}),
   ...(st.intervention?{intervention:copy(st.intervention)}:{}),...(st.contextAngle?{contextAngle:copy(st.contextAngle)}:{}),
   ...(st.follow?{follow:copy(st.follow)}:{}),...(st.mic?{mic:copy(st.mic)}:{}),...(st.demand?{demand:copy(st.demand)}:{}),
   ...(st.talker?{talker:st.talker}:{}),...(st.refusal?{refusal:copy(st.refusal)}:{}),...(st.reply?{response:st.reply}:{}),
   ...(typeof st.worked==='boolean'?{worked:st.worked}:{}),effects:st.cons.map(c=>c.text),log:st.log.slice(),cues:copy(st.cues||[])};
  h.after=receipt;
  h.notes??=[];for(const line of receipt.effects)if(!prior.includes(line)&&!h.notes.includes('After the bell: '+line))h.notes.push('After the bell: '+line);
  // Weekly summary and result desk consume the same paid consequences.
  const weekly=s.tagBookings?.week?.results?.find(r=>r.cid===st.cid);
  if(weekly){weekly.baseConsequences??=(weekly.consequences||[]).slice();weekly.consequences=[...new Set([...weekly.baseConsequences,...receipt.effects])];}
  if(story&&['attack','scuffle','dispute','challenge'].includes(story.kind)&&!s.inbox.some(m=>m.afterStory===st.cid))
   G.msg({from:x.p.name,subject:'After the bell · '+x.c.aName,kind:'info',body:[text,'The recorded match result stands. Any further booking must be agreed through the usual offers.'],afterStory:st.cid});
 }
 function reply(s,st,x,id){
  if(!replies.some(o=>o.id===id))return false;
  const fallen=x.short(x.fallen),mate=x.short(x.mate(x.fallen));
  if(id==='support'){
   st.publicLine=mate+' blamed '+fallen+' for the loss. Their manager stood beside '+fallen+' as they left.';
   partners(s,x,{trust:{[x.fallen]:4}},'Their manager backed them after the fall.','reply');
   st.cons.push({text:fallen+' regained 4 trust.',tone:1});
  }else if(id==='settle'){
   st.publicLine='The manager stepped between '+fallen+' and '+mate+' and took both partners backstage.';
   for(const w of x.w)w.morale=clamp(w.morale+2);
   st.cons.push({text:'Both partners recovered 2 morale.',tone:1});
  }else{
   if(x.injured(x.fallen))return false;
   st.publicLine=mate+' blamed '+fallen+' for the loss. '+fallen+' was given the chance to answer.';
   st.reply=id;st.angle='blame';st.talker=x.fallen;st.stage='mic';
   cue(st,'takeMic',[x.fallen,x.mate(x.fallen)],{speaker:x.fallen});st.log.push(fallen+' takes the microphone.');record(s,st,x);G.save();return true;
  }
  cue(st,id,[x.fallen,x.mate(x.fallen)]);st.log.push(st.publicLine);
  st.reply=id;st.stage='done';record(s,st,x);G.save();return true;
 }
 function refusalOptions(x,event){
  const from=x.short(event.from),to=x.short(event.to);
  return [
   {id:'hear',label:'Hear '+to+' out',hint:'Give the partner who turned away the microphone.',tags:['Partners’ bond ▲']},
   {id:'back',label:'Back '+from,hint:'Stand with the wrestler who reached for the tag.',tags:[from+' trust ▲',to+' trust ▼']},
   {id:'backstage',label:'Take it backstage',hint:'End the public argument and bring both partners through the curtain.',tags:['No public escalation']}
  ];
 }
 function resolveRefusal(s,st,x,id){
  const {from,to}=st.refusal,a=x.short(from),b=x.short(to);
  let ending;
  if(id==='hear'){
   cue(st,'hear',[to,from],{speaker:to});st.log.push(b+': “I saw your hand. I turned away. You deserved to hear that from me.”');
   ending=b+' acknowledged the refusal on the microphone.';
   bond(from,to,3,'respect',ending,st.cid+':refusal-reply');
   st.cons.push({text:'Both partners had their say. Bond +3.',tone:1});
  }else if(id==='back'){
   ending='Their manager backed '+a+' in front of the crowd.';
   partners(s,x,{trust:{[from]:4,[to]:-3}},ending,'refusal-reply');
   st.cons.push({text:a+' trust +4, '+b+' trust −3.',tone:0});
  }else{
   ending='Their manager took both partners backstage.';
  }
  if(id==='hear')st.talker=to;
  cue(st,id==='hear'?'hearEnd':id,[from,to]);st.log.push(ending);st.publicLine=a+' confronted '+b+' over the refused tag. '+ending;
  st.reply=id;st.stage='done';record(s,st,x);G.save();return true;
 }
 function talkOptions(x,quick='none'){
  return [...x.ours.filter(id=>!x.injured(id)).map(id=>({id:'talk:'+id,label:'Give '+x.short(id)+' the microphone',hint:'Let this partner address the result or issue a challenge.',tags:['Post-match promo']})),
   {id:quick,label:'Back through the curtain',hint:'Finish the segment without another speech.',tags:['Safe']}];
 }
 // Freshness is a team-level audience effect over its previous three
 // matches, regardless of opponent or which partner held the microphone.
 // Only completed scenes count. Missing old-save evidence is not a repeat.
 const FRESH_WINDOW=3;
 function repeats(s,x,id,mic=false){
  return (s.tagCircuit?.results||[]).filter(r=>r.id!==x.c.id&&r.week<=x.c.week&&[r.a,r.b].includes(x.c.a)).slice(0,FRESH_WINDOW).filter(r=>{
   const a=s.tagBookings?.after?.[r.id];
   if(a)return a.stage==='done'&&(mic?a.mic?.id===id:a.choice===id);
   const h=s.history?.find(h=>h.cid===r.id);
   return !!h?.after?.terminal&&(mic?h.after.mic?.id===id:h.after.plan===id);
  }).length;
 }
 const freshMul=n=>n>=2?.40:n===1?.70:1;
 function freshness(s,x,id,mic=false){
  const n=repeats(s,x,id,mic);return {repeats:n,multiplier:freshMul(n)};
 }
 function angleRewards(s,x,id){
  const f=freshness(s,x,id),scale=n=>Math.round(n*f.multiplier);
  return {...f,heat:id==='celebrate'?scale(3):id==='beatdown'?scale(2):0,morale:scale(3),bond:scale(4),
   feud:scale(id==='staredown'?(x.stars>=2?10:4):12),partnerTrust:scale(2)};
 }
 function speechOutcomes(s,x,st,id){
  const w=G.W(st.talker),mate=x.mate(st.talker),to=x.facts.legal.f||x.c.bMembers[0],f=freshness(s,x,id,true);
  const score=((w?.mic??50)-50)*.005+((w?.heat??50)-50)*.002+(x.crowd-50)*.004+(x.stars-2.5)*.045;
  const grievance=x.facts.dirty.f===true||interfered(x.facts.rivalCorner),contested=['dq','countout','nc'].includes(x.facts.finish);
  const two=(p,ok,bad)=>({chance:Math.max(.08,Math.min(.90,p)),ok,bad,repeats:f.repeats,mate,to});
  const one=ok=>({chance:1,ok,bad:null,repeats:0,mate,to});
  if(id==='micGloat')return two(.60+score-f.repeats*.10,{heat:Math.round(3*f.multiplier),feud:Math.round(8*f.multiplier),bond:-4},{morale:-2});
  if(id==='micDispute')return two((grievance?.62:contested?.38:.18)+score,{heat:2,feud:8},{heat:-2});
  if(id==='micUnresolved')return two(.54+score,{heat:2,feud:6},{morale:-1});
  if(id==='micRespect')return one({bond:6,feud:s.feuds[x.c.a+':'+x.c.b]&&!s.feuds[x.c.a+':'+x.c.b].closed?-4:0,morale:1,trust:['traditional','cold'].includes(x.p?.personality)?1:0,rep:x.stars>=3?1:0});
  if(id==='micConcede')return one({bond:4,morale:3,heat:-1,trust:likesTrouble(x.p)?0:1});
  if(id==='micBelts')return one({morale:3,mateMorale:1});
  return null;
 }
 function speechTags(o){
  const p=o.chance,fx=o.ok,bad=o.bad,t=[];
  if(bad)t.push('Crowd buys it: '+Math.round(p*100)+'%');
  const labels={heat:'Speaker heat',morale:'Speaker morale',mateMorale:'Partner morale',bond:'Rival bond',feud:'Team feud heat',trust:'Promoter trust',rep:'Reputation'};
  for(const [k,label] of Object.entries(labels)){
   const a=fx[k]||0,b=bad?.[k]||0;
   if(a||b)t.push(label+' '+(a>0?'▲':a<0?'▼':'–')+(bad&&a!==b?' / '+(b>0?'▲':b<0?'▼':'–'):''));
  }
  if(o.repeats)t.push('Seen recently ×'+o.repeats);
  return t.length?t:['Safe'];
 }
 function applySpeech(s,st,x,id){
  const o=speechOutcomes(s,x,st,id);if(!o)return;
  const ok=!o.bad||hash(x.key+'|p8e|'+st.talker+'|'+id)<o.chance,fx=ok?o.ok:o.bad;
  const speaker=G.W(st.talker),mate=G.W(o.mate),name=x.short(st.talker),src=st.cid+':after:mic';
  const lines={
   micGloat:ok?'The boos grow louder. The speech landed.':'The boast falls flat. A few people laugh, and not with '+name+'.',
   micDispute:ok?'The crowd backs the complaint. The decision still stands.':'The complaint falls flat. The decision still stands.',
   micUnresolved:ok?'The crowd wants a resolution.':'The audience is already drifting towards the exits.',
   micRespect:'The gesture of respect is on the record.',
   micConcede:'The crowd hears '+name+' take responsibility.',
   micBelts:'The championship moment belongs to both partners.'
  };
  const line=lines[id],add=(text,tone)=>st.cons.push({text,tone});
  cue(st,'micCrowd',[st.talker],{landed:ok,topic:id});st.log.push(line);
  st.mic.outcome={ok,chance:Math.round(o.chance*100),repeats:o.repeats,speaker:st.talker,partner:o.mate,rival:o.to,fx:{...fx},line};
  const stat=(w,k,d)=>{if(!d)return;const old=w[k];w[k]=clamp(old+d);const actual=w[k]-old;if(actual)add(w.short+' '+k+' '+(actual>0?'+':'')+actual+'.',Math.sign(actual));};
  stat(speaker,'heat',fx.heat);stat(speaker,'morale',fx.morale);stat(mate,'morale',fx.mateMorale);
  if(fx.bond){bond(st.talker,o.to,fx.bond,fx.bond>0?'respect':'gloat',st.mic.text,src);add(name+' / '+x.short(o.to)+' bond '+(fx.bond>0?'+':'')+fx.bond+'.',Math.sign(fx.bond));}
  if(fx.feud){const fd=s.feuds[x.c.a+':'+x.c.b];if(fx.feud>0||fd&&!fd.closed)add('Team feud heat '+teamFeud(s,x,fx.feud)+'.',Math.sign(fx.feud));}
  if(fx.trust){x.p.trust=clamp(x.p.trust+fx.trust);add(x.p.name+' trust +'+fx.trust+'.',1);}
  if(fx.rep){s.rep=clamp(s.rep+fx.rep);add('Reputation +'+fx.rep+'.',1);}
  if(o.repeats)add('The crowd has heard this before. Recent repetitions: '+o.repeats+'.',0);
 }
 // Public demand acceptance and actual booking availability are separate.
 // A crowd reaction never signs a contract or changes a title holder.
 function demandPreview(s,x,st,id){
  const q=id==='micRematch'?{target:x.c.b}:root.OfficeTagBookings.challengeTargets(s,x.c).find(q=>q.id===id);
  if(!q)return null;
  const w=G.W(st.talker),rows=root.OfficeTagCircuit.rank(s,x.c.pid),own=rows.find(r=>r.id===x.c.a),target=rows.find(r=>r.id===q.target);
  const mood={showman:.08,aggressive:.04,traditional:-.04,cold:-.08}[x.p?.personality]||0;
  const score=((w?.mic??50)-50)*.004+((w?.heat??50)-50)*.002+(x.crowd-50)*.004+(x.stars-2.5)*.055+(x.won?.06:0)+mood;
  const fd=s.feuds[x.c.a+':'+q.target],rivalry=fd&&!fd.closed?(fd.heat||0)*.0015:0;
  const rank=own&&target?Math.max(0,own.position-target.position)*.025:0;
  const base=id==='micTitle'?.55:id==='micSlot'?.52:id==='micRematch'?(x.won?.54:.65):.57;
  const chance=Math.max(.08,Math.min(.94,base+score+rivalry-rank));
  return {id,target:q.target,slot:q.slot||null,chance,trustLoss:id==='micTitle'?(x.p?.personality==='cold'?5:3):id==='micSlot'?2:0};
 }
 function demandTags(p){
  return ['Crowd backs demand: '+Math.round(p.chance*100)+'%','If backed: promoter reviews availability','If flat: speaker heat −2, morale −2',...(p.trustLoss?['Promoter trust −'+p.trustLoss+' if flat']:[])];
 }
 function performDemand(s,st,x,id){
  const p=demandPreview(s,x,st,id);if(!p)return;
  const ok=hash(x.key+'|p8f|'+st.talker+'|'+id)<p.chance,w=G.W(st.talker);
  const receipt={id,speaker:st.talker,target:p.target,requestedSlot:p.slot,ok,chance:Math.round(p.chance*100),booking:null};
  const add=(text,tone)=>st.cons.push({text,tone});
  if(ok){
   const line='The crowd backs '+x.short(st.talker)+'’s demand.';
   cue(st,'micCrowd',[st.talker],{landed:true,topic:id});st.log.push(line);
   if(id!=='micSlot')add('Team feud heat '+teamFeud(s,x,id==='micRematch'?8:10,p.target)+'.',1);
   const booking=root.OfficeTagBookings.publicRequest(s,x.c,id,st.talker);receipt.booking=booking;
   add(booking.line,booking.status==='unavailable'?0:1);st.log.push(booking.line);
   receipt.line=line+' '+booking.line;
   if(id==='micSlot'&&booking.status!=='unavailable'){
    const row=s.tagCircuit?.promotions?.[x.c.pid]?.standings?.[x.c.a];
    if(row){const before=row.score;row.score=clamp(before+8);receipt.cardScoreGain=row.score-before;
     if(receipt.cardScoreGain){const note=x.c.aName+' card standing +'+receipt.cardScoreGain+'.';add(note,1);receipt.line+=' '+note;}}
   }
  }else{
   const line='The crowd does not take up the demand. The promoter leaves the card as it is.';
   cue(st,'micCrowd',[st.talker],{landed:false,topic:id});st.log.push(line);
   w.heat=clamp(w.heat-2);w.morale=clamp(w.morale-2);add(x.short(st.talker)+' heat −2, morale −2.',-1);
   if(p.trustLoss){x.p.trust=clamp(x.p.trust-p.trustLoss);add(x.p.name+' trust −'+p.trustLoss+'.',-1);}
   receipt.line=line;
  }
  st.demand=receipt;if(st.mic)st.mic.demand=receipt;
 }
 function micOptions(s,x,st){
  const opts=[{id:'micRespect',label:'Put the other team over',hint:'Give the opponents credit in front of the crowd.',tags:['Team rivalry cools']}];
  if(x.won)opts.push({id:'micGloat',label:'Rub in the win',hint:'Make the other team listen to the winners.',tags:['Team feud heat ▲']});
  if(x.lost)opts.push({id:'micConcede',label:'Own the loss',hint:'Take responsibility for the team.',tags:['Team morale ▲']});
  if(x.lost)
   opts.push({id:'micDispute',label:'Dispute the finish',hint:x.facts.dirty.f===true||interfered(x.facts.rivalCorner)?'There is evidence behind the complaint; the recorded result stands.':['dq','countout'].includes(x.facts.finish)?'Question the decision without claiming the opponent cheated.':'No witnessed foul supports the complaint. Risk of sour grapes.',tags:['Team feud heat ▲']});
  if(x.r.titleChanged)opts.push({id:'micBelts',label:x.won?'Address the new championship':'Address losing the championship',hint:'Speak about the title change.',tags:[x.won?'Team morale ▲':'Team morale ▲']});
  if(!x.won&&!x.lost)opts.push({id:'micUnresolved',label:'Address the no contest',hint:'Acknowledge that neither team won.',tags:['Team feud heat ▲']});
  opts.push({id:'micRematch',label:'Demand a rematch',hint:'Ask the promoter to find another date for these four.',tags:['Subject to availability']});
  for(const q of root.OfficeTagBookings.challengeTargets?.(s,x.c)||[])
   opts.push({id:q.id,label:q.label,hint:q.hint,tags:['Subject to availability']});
  opts.push({id:'micWalk',label:'Hand the microphone back',hint:'Leave together without a speech.',tags:['Safe']});
  return opts.map(o=>{const outcome=speechOutcomes(s,x,st,o.id);const demand=demandPreview(s,x,st,o.id);return outcome?{...o,tags:speechTags(outcome)}:demand?{...o,tags:demandTags(demand)}:o;});
 }
 // The second partner reacts in their own right. Only refer to the speech
 // just made, and never create a second public promise or booking request.
 function partnerReaction(s,st,x,id){
  const mate=x.mate(st.talker),p=!x.injured(mate)&&root.OfficeTagTeams?.portrait?.(s,x.c.a,mate);
  if(!p)return null;
  const name=x.short(mate),speaker=x.short(st.talker),challenge=st.mic.kind==='challenge'&&id!=='micSlot';
  const tense=p.mode==='strained',guarded=p.mode==='uneasy'||p.mode==='reunited';
  let line,stance;
  if(tense){
   stance='disagree';
   line=challenge?'That is '+speaker+' speaking. We need to talk before we take another date.':
    id==='micConcede'?'There is more to that loss than what you just said.':
    id==='micGloat'?'Enjoy the result. Do not speak for both of us.':'I have my own view of that match.';
  }else if(guarded){
   stance='guarded';
   line=challenge?'We need to discuss the next match together first.':
    p.mode==='reunited'?'We are back together. We still have work to do.':'I want us to talk it through when we get backstage.';
  }else if(p.mode==='established'){
   stance='support';
   line=challenge?'We know what preparing together takes. We will talk about the date when it comes.':
    x.won?'We know how much goes into a result like that. Both of us.':
    x.lost?'We have worked together long enough to review a bad night together.':'We know what we need to look at before the next match.';
  }else if(p.mode==='new'){
   stance='guarded';
   line=challenge?'We are still finding our feet as a team. Let us see what date comes back.':
    'We are still learning to work together. There is plenty to take from tonight.';
  }else return null;
  const report=name+(stance==='disagree'?' publicly disagreed with '+speaker:stance==='guarded'?' answered cautiously after '+speaker+' spoke':' backed '+speaker+' in front of the crowd')+'.';
  const index=st.log.length;cue(st,'partnerReaction',[mate,st.talker],{speaker:mate,stance});st.log.push(name+': “'+line+'”');
  return {id:mate,mode:p.mode,stance,line,report,index};
 }
 function postMatchMic(s,st,x,id){
  const name=x.short(st.talker),team=x.c.aName,rival=x.c.bName,partner=x.short(x.mate(st.talker));
  const worker=G.W(st.talker),voice=root.OfficeRoom?.VOICE?.[st.talker]||({aggressive:'gruff',showman:'grand',cold:'precise',loyal:'earnest'})[worker?.personality]||'stoic',bold=['gruff','grand','slippery','sermon'].includes(voice),saved=x.saves(st.talker)>0;
  const pick=(xs,key)=>xs[Math.floor(hash(x.key+'|'+st.talker+'|'+id+'|'+key)*xs.length)];
  const role=x.scorer===st.talker?pick(x.r.finish==='pinfall'?['I got the pin. '+partner+' helped get us there.','The last count was mine, but this was a tag match.']:x.r.finish==='submission'?['I got the submission. '+partner+' did their share.','That tap ended the match. It took both of us to get there.']:['The decision went our way. '+partner+' was part of it.','We got the result together.'],'score'):
   saved?pick(x.won?['I broke up the count. '+partner+' did the rest.','I kept us in it when the count was coming. '+partner+' brought it home.']:['I broke up a count, but it was not enough to get the win.','I got there in time once. That did not settle the match.'],'save'):
   x.fallen===st.talker?pick(['I was the one who took the fall.','I was legal when it ended. That is on the record.'],'fall'):
   pick(['I was out there with '+partner+'.','There were two of us working that match.'],'partner');
  const close={
   gruff:['No more talk than that.','There it is.'],stoic:['That is all I have to say.','We can leave it there.'],precise:['That is the distinction I wanted to make.','That is the result as I see it.'],eager:['That is what this means to me!','I wanted to say that while we are still here.'],earnest:['I mean that.','It matters to me that people know that.'],grand:['Let the record show it.','There is your headline for the evening.'],sermon:['Remember what happened here.','That is the lesson of this evening.'],slippery:['Make of it what you like.','I think that is fair enough.']
  };
  if(id==='micWalk'){
   cue(st,'micWalk',[st.talker]);st.log.push(name+' hands the microphone back.');if(!st.angle)st.choice='none';
  }else{
   const target=root.OfficeTagBookings.challengeTargets?.(s,x.c).find(q=>q.id===id);
   const lines={
    micRespect:[bold?'You gave us a fight. I’ll give you that.':'Give them a hand, too. It takes four of us to have that match.',name+' gave '+rival+' credit on behalf of '+team+'.','respect'],
    micGloat:[bold?'Take a good look before you leave. These are the hands the referee raised.':'We did our job. That is what a winning team looks like.',name+' rubbed in '+team+'’s win over '+rival+'.','dispute'],
    micConcede:[bold?'We got beat. Next time they won’t get away with it.':'We came up short. Nobody is leaving here carrying that alone.',name+' took responsibility for '+team+'’s loss to '+rival+'.','respect'],
    micDispute:[bold?'You call that a fair finish? Not a chance.':'We accept the record, but that finish deserves another look.',name+' disputed the finish against '+rival+'.','dispute'],
    micRematch:[pick(bold?['Same four. Get back in here and prove it.','Put those four names on another bill. This is not finished.']:['Same four, one more time. Find us another date.','We have more to settle with '+rival+'. Give us another date.'],'rematch'),name+' challenged '+rival+' to another tag match.','challenge'],
    micBelts:[x.won?(bold?'Look at those belts. Two names, two champions.':'Those championships belong to both of us. We have a responsibility to defend them.'):(bold?'Those belts are gone. The team is still standing.':'Losing the titles hurts, but we have to work out the next step together.'),name+' addressed '+team+'’s '+(x.won?'championship victory':'championship defeat')+'.','respect'],
    micUnresolved:[bold?'Nobody gets to call themselves the winners tonight.':'There was no decision. We still have something to settle.',name+' addressed the unresolved match with '+rival+'.','dispute']
   };
   const [said,publicLine,kind]=target?[target.speech,name+' '+target.report+'.','challenge']:lines[id];
   const speech=role+' '+said+' '+pick(close[voice]||close.stoic,'voice');
   cue(st,id,[st.talker,x.mate(st.talker)],{speaker:st.talker});st.log.push(name+': “'+speech+'”');st.mic={id,talker:st.talker,text:publicLine,kind,speech,voice,...(target?{target:target.target}:{...(id==='micRematch'?{target:x.c.b}:{})})};
   const reaction=partnerReaction(s,st,x,id);if(reaction)st.mic.partnerReaction=reaction;
   if(!st.angle)st.choice=id;
   applySpeech(s,st,x,id);
   if(id==='micRematch'||target)performDemand(s,st,x,id);
  }
  st.stage='done';
  const reaction=st.mic?.partnerReaction;
  if(id!=='micWalk'&&!x.anyHurt&&reaction?.stance==='disagree'&&!st.follow){st.follow={type:'partner',origin:id,from:st.talker,to:reaction.id,choice:null};st.stage='follow';}
  record(s,st,x);G.save();return true;
 }
 function options(s,st){
  if(st?.stage==='reply'){const x=ctx(s,st.cid);return x?replies.filter(o=>o.id!=='handmic'||!x.injured(x.fallen)):[];}
  if(!['choose','refusal','mic','postAngle','follow'].includes(st?.stage))return [];
  const x=ctx(s,st.cid);if(!x)return [];
  if(st.stage==='follow')return followOptions(s,x,st);
  if(st.stage==='mic')return micOptions(s,x,st);
  if(st.stage==='postAngle')return talkOptions(x,'endAngle');
  if(st.stage==='refusal')return refusalOptions(x,st.refusal);
  const ids=x.won?[...(!x.hurt(x.ours)?['celebrate']:[]),...(x.scorer?['credit']:[])]:x.lost?[...(x.fallen?['protect','blame']:[])]:x.ours.some(id=>!x.injured(id))?['challenge']:[];
  if(!x.anyHurt)ids.push('staredown','beatdown','handshake');
  ids.push('none');
  const opts=ids.map(id=>({id,...ACTIONS[id],...(id==='handshake'?{label:x.short(handshakePair(x).from)+' offers '+x.short(handshakePair(x).to)+' a handshake'}:{}),tags:tags(s,x,id)}));
  opts.splice(opts.length-1,0,...x.ours.filter(id=>!x.injured(id)).map(id=>({id:'talk:'+id,label:'Give '+x.short(id)+' the microphone',hint:'Let this partner address the result or ask for another match.',tags:['Post-match promo']})));
  opts.splice(opts.length-1,0,...contextOptions(s,x,st).map(({id,label,hint,tags})=>({id,label,hint,tags})));
  if(x.refusal)opts.unshift({id:'confront',label:'Ask '+x.short(x.refusal.to)+' about the refused tag',hint:x.short(x.refusal.from)+' reached out. Their partner turned away.',tags:['Partners face each other']});
  return opts;
 }
 // What each option can lead to, from the same numbers the scene applies.
 function tags(s,x,id){
  const pct=p=>Math.round(p*100)+'%';
  if(id==='handshake')return ['Acceptance odds: '+pct(handshakeChance(s,x)),'Bond ▲ or ▼','Team feud heat may cool or rise'];
  if(id==='celebrate'){const q=angleRewards(s,x,id);return x.stars>=3&&x.crowd>=55?['Heat +'+q.heat+' each','Morale +'+q.morale+' each','Partners’ bond +'+q.bond,...(q.repeats?['Seen recently ×'+q.repeats]:[])]:['Morale +1 (the crowd has gone quiet)'];}
  if(id==='credit')return ['Partners’ bond ▲'+(x.saves(x.mate(x.scorer))?'▲':''),x.short(x.mate(x.scorer))+' morale ▲'];
  if(id==='staredown'){const q=angleRewards(s,x,id);return ['Team feud heat +'+q.feud,...(q.repeats?['Seen recently ×'+q.repeats]:[])];}
  if(id==='protect')return ['Partners’ bond ▲'+(x.injured(x.fallen)?'▲':''),x.short(x.fallen)+' morale ▲','Heat ▲'];
  if(id==='challenge')return demandTags(demandPreview(s,x,{talker:x.ours.find(id=>!x.injured(id))},'micRematch'));
  if(id==='blame'){const w=walkChance(x,x.mate(x.fallen));return ['Partners’ bond ▼▼',x.short(x.fallen)+' morale ▼',...(w?['Walk-out risk: '+pct(w)]:[])];}
  if(id==='beatdown'){const q=angleRewards(s,x,id);return ['Odds they were told: '+pct(beatdownChance(s,x)),'Worked: team feud +'+q.feud+', heat +'+q.heat+' each','Risk: real fight, £200 fine',...(q.repeats?['Seen recently ×'+q.repeats]:[])];}
  return ['Safe'];
 }

 function beginScene(s,cid){
  const a=state(s);if(!a)return null;
  if(a[cid])return a[cid];
  const x=ctx(s,cid);if(!x)return null;
  const h=s.history.find(h=>h.cid===cid),saved=h?.after;
  // If the scene cache is missing but a completed receipt survived, never
  // replay its career changes. Legacy completed scenes without a cache are
  // recovered only when the terminal marker exists, not inferred from prose.
  if(saved?.terminal===true)return a[cid]={v:1,cid,stage:'done',choice:saved.plan,log:saved.log||[],cons:(saved.effects||[]).map(text=>({text,tone:0})),cues:saved.cues||[],facts:x.facts,...Object.fromEntries(['turn','split','angle','freshness','handshake','intervention','contextAngle','follow','mic','demand','talker','refusal','worked'].filter(k=>saved[k]!=null).map(k=>[k,copy(saved[k])]))};
  const st=a[cid]={v:1,cid,stage:'choose',choice:null,log:[],cons:[],cues:[],facts:x.facts};
  cue(st,'opening',x.won?x.ours:x.lost?x.c.bMembers:[],{fallen:x.fallen||x.r.loser||null});
  const line=text=>st.log.push(text);
  line(x.won?'The referee raises '+x.short(x.ours[0])+'’s and '+x.short(x.ours[1])+'’s arms. '+x.c.aName+' win.':
   x.lost?x.c.bName+' have their hands raised.'+(x.fallen?' '+x.short(x.fallen)+' is still down.':''):'Nobody’s hand is raised.');
  // A turn agreed in the team meeting has already decided what happens.
  const turn=x.c.plan?.turn;
  if(turn&&x.ours.includes(turn)){agreedTurn(s,st,x,turn);record(s,st,x);G.save();return st;}
  // A partnership gone sour can end on its own after a loss.
  if(x.fallen){const t=x.mate(x.fallen);if(soured(x,t)&&hash(x.key+'|betray')<.35){line(x.short(t)+' looks down at '+x.short(x.fallen)+' for a long second.');genuineTurn(s,st,x,t,x.fallen);record(s,st,x);G.save();return st;}}
  const event=selectOpening(s,x);if(event){st.intervention=event;cue(st,'contextOpening',[event.actor,event.target].filter(id=>[...x.ours,...x.c.bMembers].includes(id)),{opening:event.id});line(event.line);}
  G.save();return st;
 }
 const soured=(x,turner)=>bondOf(turner,x.mate(turner))<=-40&&(G.W(turner).ego||0)>=70||
  // A grievance left to become a crisis, with trust gone, can end the team too.
  root.OfficeTagGrievances?.refusing?.(G.S,x.c.a)===turner&&(root.OfficeTagTeams?.get?.(G.S,x.c.a)?.trust?.[turner]??100)<=20;

 function chooseScene(s,cid,id){
  const st=state(s)?.[cid];if(!st||!options(s,st).some(o=>o.id===id))return false;
  const x=ctx(s,cid);if(!x)return false;
  if(st.stage==='follow')return resolveFollow(s,st,x,id);
  if(st.stage==='mic')return postMatchMic(s,st,x,id);
  if(st.stage==='postAngle'&&id==='endAngle'){cue(st,'endAngle',x.ours);st.log.push(x.c.aName+' leave through the curtain.');st.stage='done';record(s,st,x);G.save();return true;}
  if(id.startsWith('talk:')){
   st.talker=id.slice(5);st.stage='mic';cue(st,'takeMic',[st.talker,x.mate(st.talker)]);st.log.push(x.short(st.talker)+' asks for the microphone.');G.save();return true;
  }
  if(st.stage==='refusal')return resolveRefusal(s,st,x,id);
  if(st.stage==='reply')return reply(s,st,x,id);
  const contextual=contextOptions(s,x,st).find(n=>n.id===id);if(contextual)return performContext(s,st,x,contextual);
  st.choice=id;st.stage='done';
  const line=text=>st.log.push(text),add=(text,tone=0)=>st.cons.push({text,tone}),src=cid+':after';
  const [a,b]=x.ours,wa=G.W(a),wb=G.W(b),both=x.short(a)+' and '+x.short(b);
  if(id==='confront'){
   const {from,to}=x.refusal;st.refusal={from,to};st.stage='refusal';
   st.publicLine=x.short(from)+' confronted '+x.short(to)+' over the refused tag.';
   cue(st,'confront',[from,to],{speaker:from});line(x.short(from)+': “I was looking right at you. Why did you leave my hand hanging?”');
   cue(st,'answerRefusal',[to,from],{speaker:to});line(x.short(to)+': “You want to have this out here, in front of everybody?”');
  }else if(id==='celebrate'){
   const hot=x.stars>=3&&x.crowd>=55,q=angleRewards(s,x,id);st.freshness=q;
   cue(st,'celebrate',x.ours);line(both+' go round the barrier together, slapping every hand they can reach.');
   if(hot){for(const w of [wa,wb]){w.heat=clamp(w.heat+q.heat);w.morale=clamp(w.morale+q.morale);}bond(a,b,q.bond,'team','Celebrated a win together.',src);
    cue(st,'lapReturn',x.ours,{cheered:true});line(q.repeats?'The crowd still cheers, but they have seen this celebration before.':'The crowd will not let them go.');add(both+' soaked it up together: heat +'+q.heat+' and morale +'+q.morale+' each, bond +'+q.bond+'.',1);
    partners(s,x,{trust:{[a]:q.partnerTrust,[b]:q.partnerTrust}},'Celebrated a win together in front of a hot crowd.','celebrate');}
   else{for(const w of [wa,wb])w.morale=clamp(w.morale+1);cue(st,'lapReturn',x.ours,{cheered:false});line('About half the hall is already queuing at the bar.');add('A lap of honour to a half-empty hall. Morale +1 each.',0);}
  }else if(id==='credit'){
   const m=x.mate(x.scorer),wm=G.W(m),saved=x.saves(m)>0,d=saved?10:8;
   const hurt=x.hurt(x.ours);cue(st,hurt?'creditVerbal':'credit',[x.scorer,m]);line((hurt?x.short(x.scorer)+' gestures towards '+x.short(m)+' and asks the crowd to acknowledge their partner.':x.short(x.scorer)+' grabs '+x.short(m)+'’s wrist and raises it high.')+(saved?' Everyone saw who broke up that count.':''));
   bond(x.scorer,m,d,'respect',x.short(x.scorer)+' gave them the credit after a win.',src);wm.morale=clamp(wm.morale+4);
   remember(m,'respect',x.short(m)+' remembers '+x.short(x.scorer)+' giving them the credit.',x.scorer,2,src);
   add(x.short(x.scorer)+' shared the moment: bond +'+d+', '+x.short(m)+' morale +4.',1);
   partners(s,x,{trust:{[m]:6}},x.short(x.scorer)+' gave '+x.short(m)+' the credit.','credit');
   if(['traditional','cold'].includes(x.p?.personality)){x.p.trust=clamp(x.p.trust+1);add(x.p.name+' liked the respect. Trust +1.',1);}
  }else if(id==='handshake'){
   const {from,to}=handshakePair(x),a=x.short(from),b=x.short(to),w=G.W(from),chance=handshakeChance(s,x),accepted=hash(x.key+'|shake')<chance;
   st.handshake={from,to,accepted,chance:Math.round(chance*100)};
   cue(st,'handshake',[from,to]);line(a+' holds out a hand to '+b+'. Their partners watch.');
   if(accepted){
    st.publicLine=a+' and '+b+' shook hands after the bell, with both partners watching.';
    cue(st,'handshakeAccepted',[from,to]);line(b+' accepts the handshake. Both teams acknowledge the crowd.');
    bond(from,to,12,'respect',st.publicLine,src);w.morale=clamp(w.morale+3);
    const fd=s.feuds[x.c.a+':'+x.c.b];if(fd&&!fd.closed){fd.heat=clamp(fd.heat-8);add('Team feud heat '+fd.heat+'.',0);}
    if(!likesTrouble(x.p)){x.p.trust=clamp(x.p.trust+2);add(x.p.name+' liked the respect. Trust +2.',1);}
    if(x.stars>=3){s.rep=clamp(s.rep+1);add('Reputation +1.',1);}
    remember(from,'respect',st.publicLine,to,2,src);add(a+' and '+b+': bond +12, '+a+' morale +3.',1);
   }else{
    st.publicLine=b+' refused '+a+'’s handshake after the bell.';
    cue(st,'handshakeRefused',[to,from]);line(b+' looks at the offered hand, shakes their head and turns away.');
    bond(from,to,-6,'snub',st.publicLine,src);w.heat=clamp(w.heat+2);
    remember(from,'snub',st.publicLine,to,-1,src);add(a+' heat +2, bond −6, team feud heat '+teamFeud(s,x,10)+'.',0);
   }
  }else if(id==='staredown'){
   const q=angleRewards(s,x,id),h=teamFeud(s,x,q.feud);st.freshness=q;
   cue(st,'staredown',[...x.ours,...x.c.bMembers]);line('All four stand in the middle of the ring. The referee gives up trying to separate them.');
   add(x.stars>=2?(q.repeats?'The familiar stare-down earns less of a reaction. Team feud heat ':'The stare-down says it is not finished. Team feud heat ')+h+'.':'Nobody was invested enough to care. Team feud heat '+h+'.',x.stars>=2?1:0);
  }else if(id==='protect'){
   const m=x.mate(x.fallen),wf=G.W(x.fallen),hurt=x.injured(x.fallen);
   cue(st,'protect',[m,x.fallen]);line(x.short(m)+' slides in, kneels beside '+x.short(x.fallen)+' and waves the other team away.');
   if(x.anyHurt){cue(st,'escort',[m,x.fallen],{hurt});line(hurt?x.short(m)+' helps '+x.short(x.fallen)+' all the way to the back, one arm over the shoulder.':'They walk out together, '+x.short(m)+'’s hand on '+x.short(x.fallen)+'’s back.');}
   else{cue(st,'support',[m,x.fallen]);line(x.short(m)+' helps '+x.short(x.fallen)+' to their feet and stands beside them. Both stay in the ring.');st.publicLine=x.short(m)+' stood beside '+x.short(x.fallen)+' after the loss.';}
   const d=hurt?12:8;bond(m,x.fallen,d,'loyalty','Stood by them after a loss.',src);wf.morale=clamp(wf.morale+(hurt?5:3));
   for(const w of [wa,wb])w.heat=clamp(w.heat+1);
   remember(x.fallen,'loyalty',x.short(x.fallen)+' remembers '+x.short(m)+' standing by them after the loss.',m,2,src);
   add(x.short(m)+' stood by their partner: bond +'+d+', '+x.short(x.fallen)+' morale +'+(hurt?5:3)+', heat +1 each.',1);
   partners(s,x,{trust:{[x.fallen]:hurt?10:8},commitment:{[x.fallen]:3}},x.short(m)+' stood by '+x.short(x.fallen)+' after the loss.','protect');
  }else if(id==='blame'){
   const m=x.mate(x.fallen),wf=G.W(x.fallen),wm=G.W(m);
   cue(st,'blame',[m,x.fallen]);line(x.short(m)+' points at '+x.short(x.fallen)+' and shouts something the front row can hear.');
   bond(m,x.fallen,-10,'blame','Blamed them for the loss in front of everyone.',src);wf.morale=clamp(wf.morale-5);
   remember(x.fallen,'grievance',x.short(x.fallen)+' remembers '+x.short(m)+' blaming them for the loss.',m,-2,src);
   add(x.short(m)+' blamed '+x.short(x.fallen)+' for the loss: bond −10, '+x.short(x.fallen)+' morale −5.',-1);
   partners(s,x,{trust:{[x.fallen]:-10},commitment:{[x.fallen]:-4}},x.short(m)+' blamed '+x.short(x.fallen)+' for the loss in front of everyone.','blame');
   const walked=hash(x.key+'|walk')<walkChance(x,m);
   if(walked){
    cue(st,'walkout',[x.fallen,m]);line(x.short(x.fallen)+' does not stand there and take it. They walk out and leave '+x.short(m)+' alone in the ring.');
    bond(m,x.fallen,-8,'walkout','Walked out and left them in the ring.',src+':walk');wm.morale=clamp(wm.morale-3);
    add(x.short(x.fallen)+' walked out on their partner: bond −8, '+x.short(m)+' morale −3.',-1);
    partners(s,x,{trust:{[m]:-8}},x.short(x.fallen)+' walked out and left '+x.short(m)+' in the ring.','walkout');
   }
   // Blame on top of a sour partnership can end it there and then.
   if(soured(x,m)&&hash(x.key+'|blame-turn')<.3){line(x.short(m)+' is not finished.');genuineTurn(s,st,x,m,x.fallen);}
   if(!st.turn&&!walked){
    const answer=x.injured(x.fallen)?'I got hurt out there. You saw it.':x.saves(x.fallen)?'Who broke up the count when you needed saving?':'I took the fall. You can tell me what I did wrong in the back.';
    cue(st,'answerBlame',[x.fallen,m],{speaker:x.fallen});line(x.short(x.fallen)+': “'+answer+'”');st.stage='reply';
   }else if(walked)st.publicLine=x.short(x.fallen)+' walked out after '+x.short(m)+' blamed them for the loss.';
  }else if(id==='challenge'){
   st.talker=x.ours.find(id=>!x.injured(id));cue(st,'challenge',x.ours,{speaker:st.talker});line(x.c.aName+' take the microphone and demand a decision in another match against '+x.c.bName+'.');performDemand(s,st,x,'micRematch');
  }else if(id==='beatdown'){
   const ok=hash(x.key+'|jump')<beatdownChance(s,x),them=x.theirs.map(f=>f.short).join(' and ');
   st.worked=ok;const q=angleRewards(s,x,id);st.freshness=q;
   cue(st,'beatdown',[...x.ours,...x.c.bMembers]);line(both+' hit '+them+' from behind as '+(x.lost?'they celebrate':'they prepare to leave')+'.');
   if(ok){
    cue(st,'workedExit',x.c.bMembers);line(them+' sell it all the way to the back. The booing goes on for a minute.');
    for(const w of [wa,wb])w.heat=clamp(w.heat+q.heat);const h=teamFeud(s,x,q.feud),dt=likesTrouble(x.p)?3:-3;x.p.trust=clamp(x.p.trust+dt);
    add((q.repeats?'The crowd has seen this attack before. ':'The attack got real heat: ')+'Heat +'+q.heat+' each, team feud heat '+h+'.',1);
    add(dt>0?x.p.name+' loved it. Trust +3.':x.p.name+' does not want that on the show. Trust −3.',Math.sign(dt));
   }else{
    cue(st,'fightback',[...x.c.bMembers,...x.ours]);line(them+' were not told. They turn round swinging, and suddenly it is not a show.');
    st.publicLine=x.c.aName+' jumped '+x.c.bName+' and the locker room had to separate them.';
    cue(st,'security',[...x.ours,...x.c.bMembers]);line('It takes most of the locker room to pull them apart.');
    const h=teamFeud(s,x,25);x.p.trust=clamp(x.p.trust-6);G.S.cash-=200;for(const w of [wa,wb])w.morale=clamp(w.morale-3);
    for(const f of x.theirs)for(const w of [wa,wb])bond(w.id,f.id,-15,'grudge','Jumped after a tag match without warning.',src);
    add(them+' had not agreed to it. A real fight: £200 fine, '+x.p.name+' trust −6, morale −3 each. Team feud heat '+h+'.',-1);
   }
  }else{
   cue(st,'endAngle',x.ours);line(both+' leave through the curtain together.');
  }
  if(st.stage==='done'&&!st.turn&&(['celebrate','credit','staredown','handshake'].includes(id)||(id==='protect'&&!x.anyHurt)||(id==='beatdown'&&st.worked))){
   st.angle=id;st.stage='postAngle';
   if(id==='credit'){const m=x.mate(x.scorer);st.publicLine=x.short(x.scorer)+(x.hurt(x.ours)?' acknowledged ':' raised ')+x.short(m)+(x.hurt(x.ours)?'':'’s hand')+(x.saves(m)>0?' after '+x.short(m)+' broke up a count': '')+'.';}
  }
  record(s,st,x);G.save();return true;
 }

 // The team splits. Its other signed dates fall through, as when a partner leaves.
 function breakUp(s,st,x,reason,trustCost){
  const B=root.OfficeTagBookings,rest=(s.tagBookings.fixtures||[]).filter(c=>c.status==='signed'&&[c.a,c.b].includes(x.c.a));
  for(const c of rest){c.status='cancelled';c.reason=reason;root.OfficeNegotiationCareer?.cancelled?.(c.id);
   if(trustCost){const p=G.P(c.pid);if(p)p.trust=clamp(p.trust-trustCost);}}
  if(rest.length)st.cons.push({text:rest.length+' signed tag date'+(rest.length>1?'s':'')+' fell through with the team.'+(trustCost?' Promoter trust −'+trustCost+' each.':''),tone:-1});
  const out=root.OfficeTagTeams.split(s,x.c.a,'player');
  // The team's history says why it ended, not that the manager ended it.
  if(!out.error){out.team.reason=reason+'.';const last=out.team.history.at(-1);if(last?.kind==='split')last.text=reason+'.';}
  st.split=!out.error;return st.split;
 }
 // Agreed: a story both of them signed up to. The team splits; the crowd turns on the heel and
 // behind the one left lying; the working relationship stays professional.
 function agreedTurn(s,st,x,turner){
  const v=x.mate(turner),wt=G.W(turner),wv=G.W(v),src=x.c.id+':turn';
  st.stage='done';st.choice='turn';st.turn={by:turner,on:v,agreed:true};
  // The opening line may have left the turner down: they get up first.
  cue(st,'turn',[turner,v],{agreed:true});st.log.push(x.fallen===turner?x.short(v)+' helps '+x.short(turner)+' up. '+x.short(turner)+' thanks them, then drops them with a shot to the back of the head.'
   :x.short(turner)+' offers '+x.short(v)+' a hand up, then drops them with a shot to the back of the head.',
   'The crowd cannot believe it. '+x.short(turner)+' stands over '+x.short(v)+' and soaks up the booing.');
  wt.heat=clamp(wt.heat+6);wv.heat=clamp(wv.heat+4);wv.morale=clamp(wv.morale+2);
  bond(turner,v,-4,'angle','The agreed turn after the bell.',src);
  remember(v,'angle',x.short(v)+' remembers the turn they agreed with '+x.short(turner)+'. It was the story.',turner,0,src);
  st.cons.push({text:'The agreed turn landed: '+x.short(turner)+' heat +6, '+x.short(v)+' heat +4 from the sympathy. They are still on speaking terms (bond −4).',tone:1});
  breakUp(s,st,x,'The team split after an agreed turn',0);
  st.cons.push({text:x.c.aName+' are finished as a team.',tone:0});
 }
 // Genuine: nobody agreed. The bond collapses, both remember it, the promoter is not pleased.
 function genuineTurn(s,st,x,turner,v){
  const wt=G.W(turner),wv=G.W(v),src=x.c.id+':betrayal';
  st.stage='done';st.choice=st.choice||'betrayal';st.turn={by:turner,on:v,agreed:false};
  cue(st,'turn',[turner,v],{agreed:false});st.log.push(x.short(turner)+' attacks '+x.short(v)+'. This was not in anybody’s plan.','Security hit the ring. '+x.short(v)+' is helped out; '+x.short(turner)+' walks up the aisle alone.');
  st.cues.push({index:st.log.length-1,id:'betrayalExit',actors:[turner,v]});
  bond(turner,v,-30,'betrayal','Turned on their partner after a loss. Nobody agreed to it.',src);
  partners(s,x,{trust:{[v]:-40}},x.short(turner)+' turned on '+x.short(v)+' for real.','betrayal');
  remember(v,'grievance',x.short(v)+' remembers '+x.short(turner)+' turning on them for real.',turner,-4,src);
  remember(turner,'grievance',x.short(turner)+' remembers ending the partnership with '+x.short(v)+'.',v,-2,src);
  wv.morale=clamp(wv.morale-6);wt.morale=clamp(wt.morale-2);wt.heat=clamp(wt.heat+3);
  if(x.p){x.p.trust=clamp(x.p.trust-3);}
  st.cons.push({text:x.short(turner)+' turned on '+x.short(v)+' for real: bond −30, '+x.short(v)+' morale −6. '+(x.p?.name||'The promoter')+' trust −3.',tone:-1});
  breakUp(s,st,x,'The team split after a betrayal',2);
  st.cons.push({text:x.c.aName+' are finished as a team.',tone:-1});
 }
 // A single career transaction covers the stage, public record and every
 // downstream effect (including nested booking and relationship saves).
 // A failed write keeps the complete in-memory image exportable, as singles.
 function transaction(s,work){return s===G.S?G.atomicSettlement(work):work();}
 function begin(s,cid){
  const existing=s?.tagBookings?.after?.[cid];if(existing)return existing;
  return transaction(s,()=>{const terminal=s.history?.find(h=>h.cid===cid)?.after?.terminal===true;const st=beginScene(s,cid);if(st&&!terminal){const x=ctx(s,cid);if(x)record(s,st,x);}return st;});
 }
 function choose(s,cid,id){
  const st=s?.tagBookings?.after?.[cid];
  if(!st||!options(s,st).some(o=>o.id===id))return false;
  return transaction(s,()=>{const ok=chooseScene(s,cid,id);if(ok){const live=state(s)[cid],x=ctx(s,cid);if(x)record(s,live,x);}return ok;});
 }
 // Every completed tag match of yours still waiting for its after-bell call.
 const waiting=(s=G.S)=>(s?.tagBookings?.fixtures||[]).filter(c=>c.status==='complete'&&c.week===G.abs()&&state(s)&&(!state(s)[c.id]||state(s)[c.id].stage!=='done')&&!s.history?.find(h=>h.cid===c.id)?.after?.terminal&&ctx(s,c.id));
 function view(s,cid){
  const st=state(s)?.[cid],x=ctx(s,cid);if(!st||!x)return null;
  return {stage:st.stage,title:st.stage==='follow'?'The argument is not over':st.stage==='choose'?'The bell has gone':'After the bell',ask:st.stage==='follow'?'How does '+x.short(st.follow.from)+' respond to '+x.short(st.follow.to)+'?':st.stage==='mic'?'What does '+x.short(st.talker)+' say for the team?':st.stage==='postAngle'?'Does an available partner want to speak, or should the team leave?':st.stage==='refusal'?'Both partners are looking to you. Who gets the next word?':st.stage==='reply'?'Your partner has answered. What do you do?':st.stage==='choose'?(st.intervention?'What does '+x.c.aName+' do in response?':'The crowd is watching '+x.c.aName+'. What do they do now?'):'',
   log:st.log.slice(),cues:(st.cues||[]).map(q=>({...q,actors:q.actors.slice()})),cons:st.cons.slice(),options:options(s,st),turn:st.turn?{...st.turn}:null,split:!!st.split,choice:st.choice,
   facts:st.facts||x.facts,freshness:st.freshness?{...st.freshness}:null,intervention:st.intervention?{...st.intervention}:null,contextAngle:st.contextAngle?{...st.contextAngle}:null,follow:st.follow?{...st.follow}:null,demand:st.demand?{...st.demand}:null,handshake:st.handshake?{...st.handshake}:null,worked:st.worked,angle:st.angle||null,mic:st.mic?{...st.mic}:null,cast:{talker:st.talker||null,...(st.refusal?{refusal:{...st.refusal}}:{}),ours:x.ours.slice(),theirs:x.c.bMembers.slice(),scorer:x.scorer,fallen:x.fallen}};
 }
 root.OfficeTagAfter={state,begin,options,choose,view,waiting,storyOf,ACTIONS,capture,demandPreview:(s,cid,speaker,id)=>{const x=ctx(s,cid);return x&&x.ours.includes(speaker)?demandPreview(s,x,{talker:speaker},id):null;},openingCandidates:(s,cid)=>{const x=ctx(s,cid);return x?openingCandidates(s,x):[];},selectOpening:(s,cid)=>{const x=ctx(s,cid);return x?selectOpening(s,x):null;},handshakeChance,beatdownChance,walkChance,soured:(s,cid,id)=>{const x=ctx(s,cid);return !!x&&soured(x,id);}};
})(typeof window!=='undefined'?window:globalThis);
