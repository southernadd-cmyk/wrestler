/* Tag match night: the team meeting, the promo, the match on BETA-VISION (or as
   commentary when the broadcast cannot run), the result and the after-bell call. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const C=root.OfficeTagCircuit,B=root.OfficeTagBookings,E=root.OfficeTagMatch,G=root.OfficeGame,D=root.OfficeData;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const period=n=>'S'+(Math.floor((n-1)/16)+1)+' W'+((n-1)%16+1);
 const money=n=>'£'+n;
 const $=id=>document.getElementById(id);
 let session=null;
 // Match-night presentation is saved with the career, including stages where
 // there is no active match engine yet (or where the match has been paid).
 function remember(id,stage,extra={}){
  const b=G.S.tagBookings;if(!b)return;
  b.resume={cid:id,week:G.abs(),stage,...extra};G.save();
 }
 function resumeId(s=G.S){
  const b=s?.tagBookings,now=(s.season-1)*16+s.week;
  const valid=(id,status)=>b?.fixtures.find(c=>c.id===id&&c.week===now&&c.status===status);
  if(b?.active?.engine&&valid(b.active.cid,'signed'))return b.active.cid;
  const r=b?.resume;
  if(r?.week===now&&valid(r.cid,['result','after','summary'].includes(r.stage)?'complete':'signed'))return r.cid;
  // Older saves already contain their promo/aftermath states.
  return b?.fixtures.find(c=>c.week===now&&c.status==='signed'&&c.promoState)?.id||
   root.OfficeTagAfter?.waiting(s)?.find(c=>b?.after?.[c.id])?.id||null;
 }
 function dismissSummary(id){
  const b=G.S?.tagBookings;if(b?.resume?.cid!==id||b.resume.stage!=='summary')return false;
  delete b.resume;G.save();return true;
 }
 function programmePanel(s,id=null){
  const rows=B.programmeView(s).filter(p=>!id||p.a===id);
  if(!rows.length)return '';
  return '<section class="tt-programmes" aria-label="Tag programmes"><h3 class="section-h">Tag programmes</h3>'+rows.slice().reverse().map(p=>'<details '+(p.status==='active'?'open':'')+' data-programme-id="'+esc(p.id)+'"><summary><b>'+esc(p.name)+' · '+esc(p.aName)+' v '+esc(p.bName)+'</b> · '+p.chapters.filter(q=>q.status==='complete').length+'/'+p.total+' · '+esc(p.status)+'</summary><ul class="notes">'+p.chapters.map(q=>'<li>Chapter '+(q.step+1)+' · '+period(q.week)+' · '+esc(D.FINISHES[q.finish]?.name||q.finish)+(q.stip?' · '+esc(root.OfficeStips.name(q.stip)):'')+(q.minutes?' · '+q.minutes+' min':'')+' · '+money(q.purse)+' · '+esc(q.status)+(q.stars!=null?' · '+esc(q.stars)+'★':'')+(q.honoured===true?' · Finish honoured':q.honoured===false?' · Finish broken':'')+(q.reason?' · '+esc(q.reason):'')+'</li>').join('')+'</ul>'+(p.reason?'<p>'+esc(p.reason)+'</p>':'')+'</details>').join('')+'</section>';
 }
 function bookingPanel(s,id){
  const fixtures=(s.tagBookings?.fixtures||[]).filter(c=>c.a===id&&c.status==='signed');
  const offers=B.offers(s,id);
  const now=(s.season-1)*16+s.week;
  const terms=x=>'Booked finish: '+esc(D.FINISHES[x.finish]?.name||x.finish)+(x.stip?' · '+esc(root.OfficeStips.name(x.stip)):'')+(x.title?' · Tag title match':'')+(x.tag&&!x.title?' · '+esc(x.tag):'');
  const after=(root.OfficeTagAfter?.waiting(s)||[]).filter(c=>c.a===id).map(c=>'<article class="tt-date"><b>'+esc(c.aName)+' v '+esc(c.bName)+'</b><span>The match is over. The crowd is still watching.</span><div class="tt-actions"><button class="btn go" data-go="tagmatch" data-id="'+esc(c.id)+'">After the bell</button></div></article>').join('');
  const signed=after+fixtures.map(c=>'<article class="tt-date"><b>'+esc(c.aName)+' v '+esc(c.bName)+'</b><span>'+esc(D.PROMOS.find(p=>p.id===c.pid)?.name)+' · '+period(c.week)+' · '+esc(D.SLOTS[c.slot]?.name||c.slot)+' · '+c.minutes+' min · '+money(c.purse)+' for the team</span><span>'+terms(c)+'</span><div class="tt-actions">'+(c.week===now?'<button class="btn go" data-go="tagmatch" data-id="'+esc(c.id)+'">'+(s.tagBookings.active?.cid===c.id?'Resume tag match':'Play tag match')+'</button>':'<span>Signed for '+esc(period(c.week))+'</span>')+(!s.tagBookings.active||s.tagBookings.active.cid!==c.id?'<button class="btn" data-tag-cancel="'+esc(c.id)+'">'+(c.tagProgramme?'Withdraw programme (−15 trust)':'Withdraw (−6 trust)')+'</button>':'')+'</div></article>').join('');
  return '<section class="tt-dates"><h4>Tag bookings</h4>'+programmePanel(s,id)+signed+(offers.length?offers.map(o=>'<article class="tt-date"><b>'+esc(D.PROMOS.find(p=>p.id===o.pid).name)+' · '+period(o.week)+'</b><span>v '+esc(o.bName)+' · '+esc(D.SLOTS[o.slot]?.name||o.slot)+' · '+(o.tagProgramme?.beats?o.tagProgramme.beats.length+' matches · '+money(o.purse)+' total':o.minutes+' min · '+money(o.purse)+' for the team')+'</span><span>'+terms(o)+'</span><span class="tt-read">'+(o.expiresAbs<=now?'Reply this week.':'Reply by '+esc(period(o.expiresAbs))+'.')+'</span><button class="btn" data-tag-book="'+esc(o.key)+'">'+(o.tagProgramme?.beats?'Sign all '+o.tagProgramme.beats.length+' dates':'Accept tag booking')+'</button></article>').join(''):!fixtures.length?'<p class="tt-read">No tag offers at the moment. Promoters make offers in the weekly round; both partners need to be fit and free on the date.</p>':'')+'</section>';
 }
 function dispose(){
  if(session){release(session);clearTimeout(session.timer);session=null;}
  root.OfficeUI?.closeTagNight();
 }
 const showInfo=id=>root.OfficeUI.tagNightInfo(id);
 const matchCount=id=>{const n=showInfo(id);return n?'<span class="r">Match '+n.matchNumber+' of '+n.matchTotal+'</span>':'';};
 const nextLabel=id=>showInfo(id)?.more?'Next match':'Finish show';
 function surface(kind=''){
  const tv=root.OfficeUI.openTagNight();
  tv.className='tv tag-night'+(kind?' '+kind:'');
  return tv;
 }
 function nightPage(html,kind=''){
  const tv=surface(kind);tv.innerHTML=html;tv.scrollTop=0;return tv;
 }
 function save(){
  if(!session)return false;
  session.T.M.rState=session.T.M.r.getState();
  const ok=G.save();if($('tag-save'))$('tag-save').textContent=ok?'Progress saved':'Save failed — keep this page open and export your career.';
  return ok!==false;
 }
 // The team meeting before the bell, shown until a plan is agreed.
 const RHYTHM_TEXT={quick:['Quick tags','Tag often to keep both fresh. Fewer long stories in the ring.'],
  normal:['Normal','Tag when tired or after a fair stint.'],long:['Long stints','Leave one partner in longer to build sympathy. Tiring.']};
 const TALK_TEXT={none:['Say nothing','Let them work their own match.'],calm:['Keep them calm','Steadier, less likely to lose their heads.'],
  fire:['Fire them up','More aggression, and a referee who may lose patience.']};

 // Use the singles planning desk's visual grammar: a stage rail, a persistent
 // match sheet and a decision pane. Tag decisions stay on the tag plan contract.
 function arrangePlan(c,P,against,initialStep=0,draftState={}){
  const form=$('tt-plan'),win=form.closest('.win'),screen=win.parentElement;
  screen.classList.add('tag-planning-desk');
  const make=(tag,cls,html='')=>{const el=document.createElement(tag);el.className=cls;el.innerHTML=html;return el;};
  const fields=Array.from(form.querySelectorAll('fieldset'));
  const byName=new Map(fields.map(el=>[el.querySelector('input,select')?.name,el]));
  const oldActions=form.lastElementChild,objections=form.querySelector('.tt-objections');
  const stages=[
   {name:'Approach',heading:'How should they work?',help:'Choose a tag-specific story and wrestling approach. The agreed layout and called spots guide the wrestlers.',keys:['layout','objectiveTarget','game']},
   {name:'Teamwork',heading:'How do they work together?',help:'Choose the legal starter and how often the partners change over.',keys:['starter','tags']},
   {name:'Finish & spots',heading:'Agree the finish and called spots',help:'The booked result is locked. Call individual moves or a tandem move for each phase. These are intentions, not guaranteed landings.',keys:['finisher','finishOpponent','finishRoute','fallPattern']},
   {name:'Backstage',heading:'Before and after the bell',help:'Agree the entrance, microphone, ringside support and what happens after the match.',keys:['talk','entranceIdea','speaker','corner','turn']},
   {name:'Sign',heading:'Review the match',help:'Check the team instructions before signing the layout.',keys:[]}
  ];
  const body=make('div','wbody tag-plan-body'),rail=make('nav','desk-rail');rail.setAttribute('aria-label','Planning stage');
  const desk=make('div','match-desk'),sheet=make('aside','paper match-desk-sheet','<h3 class="desk-title">Match sheet</h3><details class="sheet-mobile"><summary>Match sheet · booked result locked</summary></details><div class="sheet-body"></div>');
  const room=make('section','match-desk-room','<h3 class="desk-title">Team meeting</h3>');
  const name=id=>C.worker(G.S,id)?.name||G.W(id)?.name||id;
  const side=(ids,title)=>'<section><b>'+esc(title)+'</b>'+ids.map(id=>{
   const w=C.worker(G.S,id)||G.W(id);
   return '<div class="tag-plan-person">'+(root.OfficePortraits?.avatar({key:'wrestler:'+id,type:'wrestler',name:name(id)},null,'portrait')||'')+'<div><b>'+esc(name(id))+'</b>'+(w?'<small>Mic '+esc(w.mic??'–')+' · Psy '+esc(w.psych??'–')+' · Safe '+esc(w.safe??'–')+' · Ego '+esc(w.ego??'–')+'</small>':'')+'</div></div>';
  }).join('')+'</section>';
  const result=D.FINISHES[c.finish]?.name||c.finish;
  const matchup=make('div','tag-plan-matchup',side(c.aMembers,c.aName)+'<div class="tag-plan-result"><b>'+esc(result)+'</b><small>Booked result · locked</small></div>'+side(c.bMembers,c.bName));
  const context=make('div','tag-plan-context');
  const briefing=make('details','tag-plan-briefing','<summary>Booking context and opposition scouting</summary>');
  for(const el of Array.from(win.children).filter(el=>el.tagName==='P'||el.tagName==='DETAILS'))briefing.append(el);
  context.append(briefing);
  const team=T=>root.OfficeTagTeams?.get(G.S,T),own=team(c.a),rel=own&&root.OfficeTagTeams.rel(own);
  const facts=make('div','match-brief tag-plan-facts',
   '<div><small>Team identity</small><b>'+esc(P.identity?.name||'Not established')+'</b></div>'+
   '<div><small>Partnership</small><b>'+esc(rel?'Chemistry '+rel.chemistry:'Not established')+'</b></div>'+
   '<div><small>Opponents</small><b>'+esc(P.oppositionScout?.confidence||'Not scouted')+'</b></div>'+
   '<div><small>Team purse</small><b>'+money(c.purse)+'</b></div>');
  context.prepend(facts);
  const panels=stages.map((stage,i)=>{
   const panel=make('section','tag-plan-stage decide2','<h3 class="section-h" tabindex="-1">'+esc(stage.heading)+'</h3><p class="lede">'+esc(stage.help)+'</p>');
   panel.id='tag-plan-stage-'+i;
   for(const key of stage.keys){const field=byName.get(key);if(field)panel.append(field);}
   return panel;
  });
  const board=form.querySelector('.tag-spots-board');
  const finishField=byName.get('finisher');
  if(finishField){
   finishField.classList.add('tag-finish-choice');
   const table=make('table','grid finish-table','<thead><tr><th scope="col">'+(P.winning?'Scores the fall':'Takes the fall')+'</th><th scope="col">Needs in the ring</th></tr></thead><tbody></tbody>');
   for(const label of [...finishField.querySelectorAll('label.tt-choice')]){
    const input=label.querySelector('input'),row=table.tBodies[0].insertRow(),cell=row.insertCell(),requirement=row.insertCell();
    cell.append(label);row.classList.toggle('chosen',input.checked);
    requirement.textContent=input.value?'Legal wrestler at the finish':'Either partner may be legal';
   }
   finishField.append(table);
   const heading=make('div','rorder-heading','<b>1 How does it end?</b><span>'+esc(result)+' either way</span>');
   panels[2].insertBefore(heading,finishField);
  }
  panels[2].classList.add('tag-finish-stage');panels[2].append(board);
  // No control is disabled when moving between stages: native FormData must
  // continue to contain every choice, including those on hidden stages.
  const tactical=make('section','well tag-objective-brief','<h4>Match objectives</h4><p class="dim">Choose a tactical priority for each phase. The booked result stays locked.</p><div data-tag-objective-brief><div data-tag-objective-choices></div></div>');panels[0].append(tactical);
  const review=make('div','tag-plan-review');panels[4].append(review);
  if(objections)panels[4].append(objections);
  const actions=make('div','tag-plan-actions');
  const button=(label,cls)=>{const b=make('button',cls);b.type='button';b.textContent=label;return b;};
  const previous=button('Previous','btn'),next=button('Next','btn go');
  const submit=oldActions.querySelector('[type=submit]'),back=oldActions.querySelector('[data-go]');
  submit.textContent='Sign this layout';
  actions.append(back,previous,next,submit);
  oldActions.remove();form.append(...panels,actions);room.append(matchup,context,form);desk.append(sheet,room);body.append(rail,desk);win.append(body);
  let step=against.length?4:Math.max(0,Math.min(4,Number(initialStep)||0));
  const tabs=stages.map((stage,i)=>{const b=button((i+1)+' '+stage.name,'');b.setAttribute('aria-controls',panels[i].id);b.onclick=()=>show(i);rail.append(b);return b;});
  const rows=[['layout','Tag layout'],['game','Approach'],['starter','Starts'],['tags','Tag rhythm'],['talk','Team talk'],['entranceIdea','Entrance'],['speaker','Microphone'],['corner','In the corner'],['turn','After the bell']];
  const overrides=E.CALL_WINDOWS.map((_,i)=>!!draftState.spotOverrides?.[i]);
  const sequenceDraft=E.CALL_WINDOWS.map((_,i)=>draftState.sequences?.[i]||null),sequenceCache=new Map();
  const sequenceKey=q=>JSON.stringify([q.scope,q.from||null,q.to||null,q.opponent,q.actions,q.start.control,q.start.position,q.start.down]);
  const sequenceType=q=>q.from?(q.steps.at(-1)?.kind==='tandem'?'Double-team':'Solo handover'):'Same wrestler';
  const sequenceLabel=q=>sequenceType(q)+' · '+(q.from?name(q.from)+' → '+name(q.to):name(q.actor))+' vs '+name(q.opponent)+' · '+q.actions.map(id=>E.sequenceLabel(q,id)).join(' → ');
  const sequenceFit=(q,i)=>{
   const graph=root.OfficeMatch.GRAPH,starter=form.elements.starter.value,entry=q.start;
   const cost=q.steps.reduce((sum,x)=>sum+Math.max(0,x.cost||0),0),risk=q.steps.some(x=>x.risk),grip=q.steps.some(x=>graph.PHYSICAL_GRIP_MOVES[x.move]);
   const starterFit=i===0&&(q.from||q.actor)===starter;
   const score=(starterFit?4:0)+(entry.position==='standing'?4:entry.position==='mat'?1:0)+(entry.control==='w'?2:0)-(risk?4:0)-(grip?2:0)-cost*.3;
   const entryText=({standing:'Both standing',mat:'On the mat',top:'On the top rope',corner:'In the corner',ropes:'At the ropes',outside:'Outside the ring'})[entry.position]||entry.position;
   return {score,cost,risk,grip,starterFit,entryText};
  };
  const sequenceOptions=(i,call)=>{
   const key=i+'|'+call;
   if(!sequenceCache.has(key))sequenceCache.set(key,call?E.sequenceCandidates(P.members,P.rivals,i,call):[]);
   const candidates=sequenceCache.get(key),saved=sequenceDraft[i];
   if(saved&&saved.call===call&&!candidates.some(q=>sequenceKey(q)===sequenceKey(saved))){
    const evidence=E.sequenceEvidence(P.members,P.rivals,i,call,saved);
    if(evidence.eligible)return [...candidates,evidence];
   }
   return candidates;
  };
  const rankedSequences=(i,call)=>sequenceOptions(i,call).slice().sort((a,b)=>sequenceFit(b,i).score-sequenceFit(a,i).score||sequenceKey(a).localeCompare(sequenceKey(b)));
  let proposalContext=null,objectiveLayout=null,objectiveChoices=E.cleanObjectives(form.elements.layout.value,draftState.objectives);
  const objectiveControls=tactical.querySelector('[data-tag-objective-choices]');
  objectiveControls.addEventListener('change',e=>{if(!e.target.matches('[data-tag-objective]'))return;objectiveChoices[Number(e.target.dataset.tagObjective)]=e.target.value||null;});
  const routeField=byName.get('finishRoute');
  let availableFinishes=P.finishOptions;
  function refreshFinishes(){
   const performer=form.elements.finisher.value,opponent=form.elements.finishOpponent.value,previous=form.elements.finishRoute.value;
   availableFinishes=E.finishOptions(c.finish,P.members,P.rivals,{finisher:performer||null,opponent:opponent||null,stip:c.stip});
   const options=new Map(availableFinishes.map(q=>[q.id,q]));
   for(const label of routeField.querySelectorAll('label.tt-choice')){
    const input=label.querySelector('input');if(!input.value)continue;
    const route=options.get(input.value);
    label.hidden=!route;input.disabled=!route;
    if(route){label.querySelector('b').textContent=route.label;label.querySelector('span').textContent=route.condition+' Legal pairs: '+route.pairs.map(pair=>name(pair.w)+' / '+name(pair.f)).join('; ')+'.';}
   }
   if(previous&&!options.has(previous))form.elements.finishRoute.value='';
   routeField.querySelector('[data-tag-finish-availability]').textContent=availableFinishes.length+' available methods for '+(performer?name(performer):'either partner')+' against '+(opponent?name(opponent):'either opponent')+'.'+(previous&&!options.has(previous)?' Previous method cleared: it does not fit this pairing.':'');
  }
  function summary(){
   refreshFinishes();
   const layoutId=E.cleanLayout(form.elements.layout.value),layout=E.LAYOUTS[layoutId],targetField=byName.get('objectiveTarget');
   targetField.hidden=layoutId!=='isolate';targetField.disabled=targetField.hidden;
   if(objectiveLayout!==layoutId){
    objectiveChoices=E.cleanObjectives(layoutId,objectiveChoices);objectiveLayout=layoutId;
    const choices=E.objectiveSpecs(layoutId,c.aMembers,c.bMembers,form.elements.starter.value,form.elements.objectiveTarget.value,objectiveChoices);
    objectiveControls.innerHTML=choices.map((spec,i)=>'<div class="tag-objective-row"><label><b>'+esc(E.CALL_WINDOWS[i].label)+'</b><select aria-label="'+esc(E.CALL_WINDOWS[i].label)+' tactical objective" aria-describedby="tag-obj-detail-'+i+'" data-tag-objective="'+i+'">'+spec.options.map(o=>'<option value="'+esc(o.value)+'" '+((objectiveChoices[i]||'')===o.value?'selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select></label><div id="tag-obj-detail-'+i+'" class="tag-objective-detail" data-tag-objective-detail="'+i+'"></div></div>').join('');
   }
   const specs=E.objectiveSpecs(layoutId,c.aMembers,c.bMembers,form.elements.starter.value,form.elements.objectiveTarget.value,objectiveChoices);
   const context=[layoutId,form.elements.starter.value,form.elements.tags.value,form.elements.finishRoute.value,form.elements.finisher.value,specs[0].target,...specs.map(x=>x.id)].join('|');
   if(proposalContext!==context){
    if(proposalContext!==null||!Array.isArray(draftState.calledSpots)){
     const proposed=teamProposals(P,form.elements.layout.value,form.elements.starter.value,form.elements.tags.value,form.elements.finishRoute.value,form.elements.finisher.value,overrides.map((locked,i)=>locked?form.elements['spot'+i].value:undefined),specs);
     for(let i=0;i<3;i++)if(!overrides[i])form.elements['spot'+i].value=proposed[i]||'';
    }
    proposalContext=context;
   }
   for(let i=0;i<3;i++){
    const value=form.elements['spot'+i].value,o=P.calledOptions.find(x=>x.key===value);
    const trigger=board.querySelector('[data-tag-spot-toggle="'+i+'"]');
    trigger.textContent=(o?.actor?(o.kind==='reversal'?'Counter: ':'')+(root.OfficeMatch.GRAPH.A[o.move]?.name||o.move):o?o.move.replace(/^a /,''):'Leave open')+' ▾';
    board.querySelector('[data-spot-lead="'+i+'"]').textContent=o?.actor?G.W(o.actor)?.short||o.actor:o?'Both partners':'Open';
    for(const choice of board.querySelectorAll('[data-tag-spot="'+i+'"]')){const active=choice.dataset.value===value;choice.classList.toggle('selected',active);choice.setAttribute('aria-pressed',String(active));}
    board.querySelector('[data-tag-proposal="'+i+'"]').textContent=overrides[i]?'Manager’s choice':o?(o.actor?(G.W(o.actor)?.short||o.actor)+' proposes':'Team proposes'):'Leave open · no suitable named move';
   }
   const entries=rows.filter(([key])=>byName.has(key)).map(([key,label])=>{
    const selected=byName.get(key).querySelector('input:checked');
    return '<div><dt>'+esc(label)+'</dt><dd>'+esc(selected?.closest('label')?.querySelector('b')?.textContent||'No preference')+'</dd></div>';
   }).join('');

   const actorNames=spec=>spec.role==='both teams'?'Both teams':spec.role==='our legal wrestler'?'Either legal partner':spec.actors.map(name).join(' / ');
   for(const spec of specs){
    const row=objectiveControls.querySelector('[data-tag-objective-detail="'+spec.phase+'"]');
    row.innerHTML='<b>'+esc(actorNames(spec))+(spec.target?' · Target: '+esc(name(spec.target)):'')+'</b><small>'+esc(spec.requires)+(spec.dependency?' · '+esc(spec.dependency):'')+'</small>';
   }
   const chosen=E.CALL_WINDOWS.map((x,i)=>({phase:x,beat:specs[i].label+(specs[i].target?' · '+name(specs[i].target):''),option:P.calledOptions.find(o=>o.key===form.elements['spot'+i].value)}));
   for(let i=0;i<3;i++){
    const call=chosen[i].option?.key||null,seq=sequenceDraft[i];
    if(seq&&seq.call!==call)sequenceDraft[i]=null;
    const holder=board.querySelector('[data-tag-sequence-holder="'+i+'"]');
    if(holder){
     const candidates=rankedSequences(i,call),current=sequenceDraft[i],key=current?sequenceKey(current):'';
     if(current&&!candidates.some(q=>sequenceKey(q)===key))sequenceDraft[i]=null;
     holder.hidden=!call;
     holder.querySelector('[data-sequence-empty]').hidden=!!candidates.length;
     holder.querySelector('label').hidden=!candidates.length;
     const select=holder.querySelector('select');
     const signature=JSON.stringify([call,candidates.map(sequenceKey)]);
     if(select.dataset.signature!==signature){
      select.replaceChildren(new Option('Single called move only',''));
      for(const type of ['Same wrestler','Solo handover','Double-team']){const group=document.createElement('optgroup');group.label=type;candidates.forEach((q,index)=>{if(sequenceType(q)===type)group.append(new Option((index===0?'Suggested · ':'')+sequenceLabel(q),String(index+1)));});if(group.children.length)select.append(group);}
      select.dataset.signature=signature;
     }
     const index=sequenceDraft[i]?candidates.findIndex(q=>sequenceKey(q)===sequenceKey(sequenceDraft[i])):-1;
     select.value=index<0?'':String(index+1);
     const detail=holder.querySelector('[data-sequence-detail]');
     if(index<0)detail.textContent=candidates.length?'Choose a setup and follow-through, or leave the single move. Suggested means easier on paper, not a predicted success rate.':'';
     else{
      const q=candidates[index],fit=sequenceFit(q,i);
      const steps=q.steps.map((x,n)=>'<li>'+esc(x.kind==='tag'?name(q.from)+' tags '+name(q.to):x.kind==='tandem'?name(q.from)+' & '+name(q.to)+': '+E.sequenceLabel(q,x.move):name(x.actor||q.actor)+': '+E.sequenceLabel(q,x.move))+'</li>').join('');
      detail.innerHTML='<ol class="tag-sequence-steps">'+steps+'</ol><span>'+esc('Against '+name(q.opponent)+' · '+fit.entryText+' · '+(q.start.control==='w'?'Our wrestler has control':'Opponent has control')+' · Base move stamina cost '+fit.cost.toFixed(1)+(fit.risk?' · High risk':'')+(fit.grip?' · Requires a legal grip':'')+(fit.starterFit?' · Agreed starter leads':'')+(i===0&&!fit.starterFit?' · Requires a rotation before the setup':''))+'</span><small>Legal pairing and position must hold. A counter, missed tag or fatigue can interrupt this plan.</small>';
     }
    }
    const spec=specs[i],recs=dennisSpots(P,layoutId,form.elements.starter.value,i,spec);
    for(const row of board.querySelectorAll('[data-tag-spot-group="'+i+'"] [data-tag-spot]')){
     const o=P.calledOptions.find(x=>x.key===row.dataset.value),fit=E.objectiveMoveFit(spec,o,P.members,P.rivals);
     row.dataset.objectiveFit=fit.fits?'yes':'no';
     const note=row.querySelector('[data-objective-fit-note]');if(note)note.textContent=fit.reason;
    }
    const chosenFit=chosen[i].option&&E.objectiveMoveFit(spec,chosen[i].option,P.members,P.rivals);
    const fitNote=board.querySelector('[data-tag-fit-note="'+i+'"]');if(fitNote)fitNote.textContent=chosenFit?chosenFit.reason:'Leave open — wrestlers call the action live';
    filterMoves(i);
    const panel=board.querySelector('[data-tag-dennis="'+i+'"]');
    if(panel)panel.innerHTML='<b>Dennis recommends</b><p class="dim">'+esc(spec.label)+'</p>'+(recs.length?'':'<p>Leave this phase open: '+esc(spec.requires)+'. No suitable named move can guarantee it.</p>')+recs.map(({o,reason})=>'<div><button type="button" class="btn sm" data-tag-spot="'+i+'" data-value="'+esc(o.key)+'" data-dennis-choice aria-pressed="'+(form.elements['spot'+i].value===o.key)+'">'+esc(o.label)+'</button> <small>'+esc(reason)+'</small></div>').join('');
    const hint=board.querySelector('[data-tag-dennis-hint="'+i+'"]');
    if(hint)hint.textContent=recs.length?'Dennis: '+recs[0].o.label:'Dennis: leave open';
   }
   const named=chosen.filter(x=>x.option).length;
   const running=full=>'<ol class="desk-objectives tag-running-order">'+chosen.map(({phase,beat,option},i)=>'<li><b>'+esc(phase.label)+'</b><span>'+esc(beat)+'</span><small>'+esc(actorNames(specs[i]))+'</small><small><b>Called move:</b> '+esc(option?.label||'Leave open')+'</small>'+(sequenceDraft[i]?'<small><b>Sequence (planned):</b> '+esc(sequenceLabel(sequenceDraft[i]))+'</small>':'')+(full?'<small>'+esc(specs[i].requires)+(specs[i].dependency?' · '+esc(specs[i].dependency):'')+'</small>':'')+'</li>').join('')+'</ol>';
   const timing='<svg class="tag-timing-shape" viewBox="0 0 240 48" role="img" aria-label="Planned timing windows">'+chosen.map(({phase,option},i)=>'<rect x="'+(5+230*phase.from)+'" y="'+(3+i*15)+'" width="'+(230*(phase.to-phase.from))+'" height="10" fill="var(--gold)" opacity="'+(option?1:.35)+'"/>').join('')+'</svg>';
   const falls=c.stip==='falls'?root.OfficeStips.normalizeFallPlan({pattern:form.elements.fallPattern.value,methods:[form.elements.fallMethod0.value,form.elements.fallMethod1.value]}):null;
   if(falls)form.querySelector('[data-second-fall]').hidden=falls.pattern==='sweep';
   const fallSummary=falls?'<p data-tag-fall-summary><b>Fall order:</b> '+esc(root.OfficeStips.FALL_PATTERNS[falls.pattern])+' · '+esc(falls.methods.slice(0,falls.pattern==='sweep'?1:2).map(m=>root.OfficeStips.FALL_METHODS[m]).join(' / '))+'</p>':'';
   const details=fallSummary+'<dl class="tag-plan-summary">'+entries+'</dl>';
   const finish=finishField?.querySelector('input:checked')?.closest('label')?.querySelector('b')?.textContent||'No preference';
   const selectedFinish=availableFinishes.find(x=>x.id===form.elements.finishRoute.value),finishMove=selectedFinish?.label||'Leave open',finishOpponent=form.elements.finishOpponent.value?name(form.elements.finishOpponent.value):'Either opponent',finishDetail=finishOpponent+(selectedFinish?' · '+selectedFinish.condition:'');
   sheet.querySelector('.sheet-mobile summary').textContent=named+' of 3 named · '+stages[step].name;
   sheet.querySelector('.sheet-body').innerHTML='<small>Booked by '+esc(D.PROMOS.find(p=>p.id===c.pid)?.name||'Promoter')+' (locked)</small><h3>'+esc(result)+'</h3><p>'+esc(D.SLOTS[c.slot]?.name||c.slot)+' · '+esc(c.minutes)+' minutes · '+period(c.week)+'</p><b>Match objectives and called spots · '+named+' of 3 named</b>'+timing+running(false)+'<p class="desk-finish"><b>Fall:</b> '+esc(finish)+'</p><p><b>Agreed finish:</b> '+esc(finishMove)+'</p><p><b>Opposing fall participant:</b> '+esc(finishDetail)+'</p>'+details;
   review.innerHTML='<h4>Agreed instructions (draft)</h4>'+running(true)+'<p><b>Fall:</b> '+esc(finish)+'</p><p><b>Agreed finish:</b> '+esc(finishMove)+'</p><p><b>Opposing fall participant:</b> '+esc(finishDetail)+'</p>'+details+'<div class="row"><button type="button" class="btn" data-tag-revise-objectives>Revise objectives</button><button type="button" class="btn" data-tag-revise>Revise finish &amp; spots</button></div>';
   review.querySelector('[data-tag-revise]').onclick=()=>show(2);
   review.querySelector('[data-tag-revise-objectives]').onclick=()=>show(0);
   for(const row of finishField.querySelectorAll('tbody tr'))row.classList.toggle('chosen',!!row.querySelector('input:checked'));
   board.querySelector('[data-tag-finish-lead]').textContent=finishField?.querySelector('input:checked')?.value?finish:'Either';
   board.querySelector('[data-tag-finish-move]').textContent=finishMove;
   const f=new FormData(form),draft={};for(const key of ['layout','objectiveTarget','game','talk','starter','tags','finisher','finishOpponent','finishRoute','corner','speaker','turn'])draft[key]=f.get(key)||null;
   if(falls)draft.fallPlan=falls;
   draft.entranceIdea=f.get('entranceIdea')==='yes';draft.calledSpots=E.CALL_WINDOWS.map((_,i)=>f.get('spot'+i)||null);draft.spotOverrides=overrides.slice();form.spotOverrides=overrides.slice();draft.objectives=objectiveChoices.slice();form.objectives=objectiveChoices.slice();draft.sequences=sequenceDraft.slice();form.sequences=sequenceDraft.slice();
   remember(c.id,'plan',{draft,step,against});
  }
  function show(i,focus=true){
   step=i;panels.forEach((p,n)=>{p.hidden=n!==step;tabs[n].className=n===step?'active':n<step?'complete':'';if(n===step)tabs[n].setAttribute('aria-current','step');else tabs[n].removeAttribute('aria-current');});
   previous.hidden=step===0;next.hidden=step===4;submit.hidden=step!==4||!!objections;
   next.textContent=step===3?'Review the match':'Next: '+(stages[step+1]?.name||'');
   summary();
   if(focus){
    const heading=panels[step].querySelector('h3');
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start',inline:'nearest'});
   }
  }
  previous.onclick=()=>show(step-1);next.onclick=()=>show(step+1);
  form.addEventListener('change',e=>{
   if(e.target.matches('[data-tag-sequence]')){
    const i=Number(e.target.dataset.tagSequence),call=form.elements['spot'+i].value;
    sequenceDraft[i]=rankedSequences(i,call)[Number(e.target.value)-1]||null;
    overrides[i]=true;
   }
   summary();
  });
  const toggle=(i,open)=>{
   const btn=board.querySelector('[data-tag-spot-toggle="'+i+'"]'),row=board.querySelector('#tag-spot-options-'+i);
   btn.setAttribute('aria-expanded',String(open));row.hidden=!open;
  };
  const filterMoves=i=>{
   const query=board.querySelector('[data-tag-spot-search="'+i+'"]').value.trim().toLowerCase(),kind=board.querySelector('[data-tag-spot-kind="'+i+'"]').value,fitOnly=board.querySelector('[data-tag-spot-fit="'+i+'"]').checked;
   let count=0;
   for(const group of board.querySelectorAll('[data-tag-spot-group="'+i+'"]'))for(const row of group.querySelectorAll('[data-tag-spot]')){
    row.hidden=(fitOnly&&row.dataset.objectiveFit!=='yes')||(kind!=='all'&&kind!==row.dataset.kind)||!row.textContent.toLowerCase().includes(query);
    if(!row.hidden&&!group.hidden)count++;
   }
   board.querySelector('[data-tag-spot-count="'+i+'"]').textContent=count+' available';
  };
  const filter=(i,group)=>{
   for(const btn of board.querySelectorAll('[data-tag-spot-filter="'+i+'"]')){const active=btn.dataset.group===group;btn.classList.toggle('on',active);btn.setAttribute('aria-pressed',String(active));}
   for(const el of board.querySelectorAll('[data-tag-spot-group="'+i+'"]'))el.hidden=el.dataset.group!==group;
   board.querySelector('[data-tag-spot-kind="'+i+'"]').value='all';filterMoves(i);
  };
  board.addEventListener('input',e=>{if(e.target.hasAttribute('data-tag-spot-search'))filterMoves(e.target.dataset.tagSpotSearch);});
  board.addEventListener('change',e=>{if(e.target.hasAttribute('data-tag-spot-kind'))filterMoves(e.target.dataset.tagSpotKind);if(e.target.hasAttribute('data-tag-spot-fit'))filterMoves(e.target.dataset.tagSpotFit);});
  board.onclick=e=>{
   const btn=e.target.closest('button');if(!btn)return;
   if(btn.hasAttribute('data-tag-spot-toggle')){
    const i=btn.dataset.tagSpotToggle,open=btn.getAttribute('aria-expanded')!=='true';
    for(let n=0;n<3;n++)toggle(n,open&&String(n)===i);
    if(open){const chosen=P.calledOptions.find(o=>o.key===form.elements['spot'+i].value);filter(i,chosen?String(chosen.actor?c.aMembers.indexOf(chosen.actor):2):'0');}
   }else if(btn.hasAttribute('data-tag-spot-filter'))filter(btn.dataset.tagSpotFilter,btn.dataset.group);
   else if(btn.hasAttribute('data-tag-spot')){
    const i=btn.dataset.tagSpot,value=btn.dataset.value,o=P.calledOptions.find(x=>x.key===value);
    overrides[Number(i)]=true;if(form.elements['spot'+i].value!==value)sequenceDraft[Number(i)]=null;form.elements['spot'+i].value=value;
    const trigger=board.querySelector('[data-tag-spot-toggle="'+i+'"]');
    const name=o?.actor?(o.kind==='reversal'?'Counter: ':'')+(root.OfficeMatch.GRAPH.A[o.move]?.name||o.move):o?o.move.replace(/^a /,''):'Leave open';
    trigger.textContent=name+' ▾';
    board.querySelector('[data-spot-lead="'+i+'"]').textContent=o?.actor?G.W(o.actor)?.short||o.actor:o?'Both partners':'Open';
    for(const choice of board.querySelectorAll('[data-tag-spot="'+i+'"]')){const active=choice.dataset.value===value;choice.classList.toggle('selected',active);choice.setAttribute('aria-pressed',String(active));}
    toggle(i,false);trigger.focus();summary();
   }
  };
  show(step,false);
  return ()=>step===4;
 }
 // Recommendations use the existing phase-filtered repertoire, never
 // change the draft, and remain intentions rather than guaranteed moves.
 function dennisSpots(P,layout,starter,slot,spec){
  const Gph=root.OfficeMatch.GRAPH,options=E.optionsForSlot(P.calledOptions||[],slot).filter(o=>E.objectiveMoveFit(spec,o,P.members,P.rivals).fits),members=P.fixture.aMembers;
  const preferred=layout==='comeback'&&slot===2?members.find(m=>m!==starter):starter;
  const rank=o=>{
   if(!o.actor)return (o.key===P.identity?.signature?.key?10:0)+(o.style===P.identity?.focus?5:0)+(o.effect?.crowd||0)-.5*(o.effect?.cost||0);
   const n=Gph.A[o.move],cost=Gph.costOf(o.move),w=G.W(o.actor),signature=D.PROFILES?.[o.actor]?.signature?.includes(o.move)||w?.learned?.includes(o.move);
   const control=['chain','ground','submission','corner','neck'].includes(o.family),fast=['strike','running','lucha','chain'].includes(o.family);
   return (signature?4:0)+(n.focus||0)+(n.crowd||0)*(slot===2?1.5:.5)-Math.max(0,cost)*.55-(n.risk?5:0)-(o.after>E.CALL_WINDOWS[slot].from?2:0)
    +(layout==='isolate'&&control?6:0)+(layout==='sprint'&&fast?5:0)+(layout==='comeback'&&slot===2&&fast?5:0)
    +(o.kind==='reversal'?(layout==='struggle'||layout==='comeback'&&slot===1?5:-6):0);
  };
  const pick=group=>group.slice().sort((a,b)=>rank(b)-rank(a)||a.key.localeCompare(b.key))[0];
  const order=[preferred,...members.filter(m=>m!==preferred)];
  const recommendations=order.map(id=>pick(options.filter(o=>o.actor===id))).filter(Boolean);
  const tandem=pick(options.filter(o=>!o.actor));
  if(tandem)layout==='tandem'?recommendations.unshift(tandem):recommendations.push(tandem);
  return recommendations.map(o=>({o,reason:E.objectiveMoveFit(spec,o,P.members,P.rivals).reason+' '+(!o.actor?(o.key===P.identity?.signature?.key?'Established team trademark.':'Fits the team’s style; needs a controlled legal tag.'):o.kind==='reversal'?'A defensive answer if the opponent offers the right setup.':layout==='isolate'?'Useful for working over the opponent.':layout==='sprint'?'Suited to quick exchanges.':layout==='comeback'&&slot===2&&o.actor===preferred?'A move for the returning partner’s comeback.':'Fits this wrestler’s repertoire and the phase.')}));
 }
 // The partners' proposals favour their own repertoire, familiar combinations
 // and plausible phases. Dennis's independent advice remains available.
 function teamProposals(P,layout,starter,rhythm,finishRoute,finisher,locked=[],specs=[]){
  const Gph=root.OfficeMatch.GRAPH,members=P.fixture.aMembers,partner=members.find(id=>id!==starter)||members[1];
  const own=root.OfficeTagTeams?.get(G.S,P.fixture.a),chemistry=own?root.OfficeTagTeams.rel(own).chemistry:50;
  const used=new Set(locked.filter(Boolean)),result=[];
  for(let i=0;i<3;i++){
   if(locked[i]!==undefined){result.push(locked[i]||null);continue;}
   const preferred=i===0?starter:i===2?(layout==='comeback'?partner:P.winning&&finisher?finisher:partner):layout==='comeback'||rhythm==='long'?starter:partner;
   const options=E.optionsForSlot(P.calledOptions,i).filter(o=>!used.has(o.key)&&E.objectiveMoveFit(specs[i],o,P.members,P.rivals).fits);
   const rank=o=>{
    if(!o.actor)return (layout==='tandem'&&i>0?32:0)+(layout==='comeback'||layout==='struggle'?-16:0)+(i===0?-18:0)+(chemistry-50)*.18+(o.key===P.identity?.signature?.key?9:0)+(o.style===P.identity?.focus?4:0)+(o.effect?.crowd||0)-(o.effect?.cost||0)*.5;
    const n=Gph.A[o.move],w=G.W(o.actor),known=D.PROFILES?.[o.actor]?.signature?.includes(o.move)||w?.learned?.includes(o.move);
    const control=['chain','ground','submission','corner','neck'].includes(o.family),fast=['strike','running','lucha','chain'].includes(o.family);
    return (o.actor===preferred?13:0)+(known?9:0)+(n.focus||0)+(n.crowd||0)*(i===2?1.2:.4)-Math.max(0,Gph.costOf(o.move))*.55-(n.risk?9:0)-(o.after>E.CALL_WINDOWS[i].from?5:0)
     +(layout==='isolate'&&control?5:0)+(layout==='sprint'&&fast?5:0)+(layout==='comeback'&&i===2&&fast?6:0)
     +(o.kind==='reversal'?(layout==='struggle'||layout==='comeback'&&i===1?8:-12):0)
     +(P.winning&&finishRoute==='limb_finish'&&n.focus?4:0)+(P.winning&&finishRoute==='reversal_finisher'&&o.kind==='reversal'?5:0);
   };
   const chosen=options.slice().sort((a,b)=>rank(b)-rank(a)||a.key.localeCompare(b.key))[0];
   result.push(chosen?.key||null);if(chosen)used.add(chosen.key);
  }
  return result;
 }
 function renderPlan(id,draft=null,against=[],initialStep=0){
  const P=B.planFor(G.S,id);if(!P){nightPage('<div class="stage screen s-full"><section class="win"><h2>Tag booking unavailable</h2><button class="btn" data-go="tagteams">Back to tag teams</button></section></div>');return;}
  const c=P.fixture,d=draft||P.current||{layout:'balanced',game:P.base.game,talk:'none',starter:c.aMembers[0],tags:P.identity?.rhythm||'normal',finisher:null};
  // Older drafts had no override metadata; preserve their explicit choices.
  if(!d.spotOverrides&&Array.isArray(d.calledSpots))d.spotOverrides=d.calledSpots.map(()=>true);
  const radio=(name,value,label,hint,on,disabled=false)=>'<label class="tt-choice"><input type="radio" name="'+name+'" value="'+esc(value)+'"'+(on?' checked':'')+(disabled?' disabled':'')+'><b>'+esc(label)+'</b><span>'+esc(hint)+'</span></label>';
  const who=m=>esc(G.W(m)?.name||m);
  const X=root.OfficeStips,falls=c.stip==='falls'?X.normalizeFallPlan(d.fallPlan):null;
  const selectFall=(name,choices,value)=>'<select name="'+name+'">'+Object.entries(choices).map(([id,label])=>'<option value="'+esc(id)+'"'+(value===id?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
  const fallFields=falls?'<fieldset><legend>Two out of three falls</legend><p class="dim">'+esc(P.winning?c.aName:c.bName)+' is booked to win. Choose the order and preliminary methods; the deciding fall uses the agreed finish above. Preliminary falls are taken by the legal wrestlers.</p><label>Fall order '+selectFall('fallPattern',X.FALL_PATTERNS,falls.pattern)+'</label><label>First fall method '+selectFall('fallMethod0',X.FALL_METHODS,falls.methods[0])+'</label><label data-second-fall'+(falls.pattern==='sweep'?' hidden':'')+'>Second fall method '+selectFall('fallMethod1',X.FALL_METHODS,falls.methods[1])+'</label></fieldset>':'';
  const opts=P.calledOptions||[],graph=root.OfficeMatch.GRAPH;
  const selectedSpot=i=>opts.find(x=>x.key===d.calledSpots?.[i]);
  const lead=o=>o?.actor?G.W(o.actor)?.short||o.actor:o?'Both partners':'Open';
  const moveName=o=>o?.actor?(o.kind==='reversal'?'Counter: ':'')+(graph.A[o.move]?.name||o.move):o?o.move.replace(/^a /,'')+(o.key===P.identity?.signature?.key?' · Trademark':''):'Leave open';
  const spotRow=(o,i)=>{
   const n=o?.actor?graph.A[o.move]:null,team=o&&!o.actor;
   const risk=n?.risk?'High risk':team?'Referee warning':n?.reverse?'Defensive opening':n?'Standard risk':'';
   const detail=n?[n.reverse?'Reversal':null,o.parent?'Counters '+(graph.A[o.parent]?.name||o.parent):null,n.part?'Target: '+n.part:null,'Position: '+(graph.A[o.parent]?.requires||n.requires),n.focus?'Focused damage +'+n.focus:null].filter(Boolean).join(' · '):team?'Opponent stamina −'+o.effect.stamina+' · damage +'+o.effect.damage:'';
   const cost=n?graph.costOf(o.move):null;
   const stamina=n?(cost>0?'−'+cost:cost<0?'+'+Math.abs(cost):'0'):team?'−'+o.effect.cost+' each':'';
   const crowd=n?(n.crowd<0?'Negative':!n.crowd?'Neutral':n.crowd>=4?'High':n.crowd>=2?'Medium':'Low'):team?(o.effect.crowd>=4?'High':'Medium'):'';
   const active=(o?.key||'')===(selectedSpot(i)?.key||'');
   return '<button type="button" class="spot-choice-row'+(active?' selected':'')+(!o?' open-choice':'')+'" data-tag-spot="'+i+'" data-value="'+esc(o?.key||'')+'" data-kind="'+esc(o?.kind||'tandem')+'" data-family="'+esc(o?.family||'team')+'" aria-pressed="'+active+'"><span class="spot-choice-name">'+esc(moveName(o))+'</span>'+(o?'<span class="spot-choice-detail">'+esc(detail||'Standard offence')+'<small data-objective-fit-note></small></span><span class="spot-choice-stamina"><small>Stamina </small>'+esc(stamina)+'</span><span class="spot-choice-crowd"><small>Crowd </small>'+esc(crowd)+'</span><span class="spot-choice-meta">'+esc(risk)+'</span>':'')+'</button>';
  };
  const spotFields='<section class="tag-spots-board runorder" aria-label="Called spots"><div class="rorder-heading"><b>2 Called spots</b><span>Review the proposed moves or change them</span></div><table class="grid spots-table"><thead><tr><th scope="col">Spot</th><th scope="col">Leads</th><th scope="col">Called move</th></tr></thead><tbody>'+E.CALL_WINDOWS.map((phase,i)=>{
   const chosen=selectedSpot(i),groups=[...c.aMembers.map(id=>({label:G.W(id)?.name||id,items:E.optionsForSlot(opts,i).filter(x=>x.actor===id)})),{label:'Double-team moves',items:opts.filter(x=>!x.actor)}];
   return '<tr class="tag-spot-line"><td><b>'+(i+1)+' '+esc(phase.label)+'</b><small>'+Math.round(phase.from*c.minutes)+'–'+Math.round(phase.to*c.minutes)+' min</small></td><td data-spot-lead="'+i+'">'+esc(lead(chosen))+'</td><td><button type="button" class="spot-select" data-tag-spot-toggle="'+i+'" aria-expanded="false" aria-controls="tag-spot-options-'+i+'">'+esc(moveName(chosen))+' ▾</button><small data-tag-proposal="'+i+'"></small><small data-tag-dennis-hint="'+i+'" class="dim"></small><small data-tag-fit-note="'+i+'"></small><div data-tag-sequence-holder="'+i+'" hidden><label>Linked sequence <select style="width:100%;max-width:100%;min-width:0" data-tag-sequence="'+i+'" aria-label="'+esc(phase.label)+' linked sequence" aria-describedby="tag-sequence-detail-'+i+'"></select></label><small data-sequence-empty hidden>No validated linked sequence for this move and phase.</small><div id="tag-sequence-detail-'+i+'" data-sequence-detail style="overflow-wrap:anywhere"></div></div><input type="hidden" name="spot'+i+'" value="'+esc(chosen?.key||'')+'"></td></tr><tr class="spot-expanded" id="tag-spot-options-'+i+'" hidden><td colspan="3"><div class="spot-choice-list"><div class="spot-choice-heading"><b>Choose a move</b><span>Base move attributes</span></div><div class="tag-dennis-advice" data-tag-dennis="'+i+'"></div><div class="tag-spot-filters" role="group" aria-label="Filter by performer">'+groups.map((g,j)=>'<button type="button" class="btn'+(j===0?' on':'')+'" data-tag-spot-filter="'+i+'" data-group="'+j+'" aria-pressed="'+(j===0)+'">'+esc(g.label)+'</button>').join('')+'</div><div class="tag-spot-tools"><label>Find a move <input type="search" data-tag-spot-search="'+i+'" placeholder="Move, target or counter"></label><label>Type <select data-tag-spot-kind="'+i+'"><option value="all">All moves</option><option value="offence">Offence</option><option value="reversal">Reversals / counters</option><option value="tandem">Double-team</option></select></label><label><input type="checkbox" data-tag-spot-fit="'+i+'"> Fits objective only</label><small data-tag-spot-count="'+i+'" role="status"></small></div>'+spotRow(null,i)+'<div class="spot-choice-columns" aria-hidden="true"><span>Move</span><span>Target / tactical detail</span><span>Stamina</span><span>Crowd</span><span>Risk</span></div>'+groups.map((g,j)=>'<div class="tag-spot-group" data-tag-spot-group="'+i+'" data-group="'+j+'"'+(j===0?'':' hidden')+'>'+g.items.map(o=>spotRow(o,i)).join('')+'</div>').join('')+'</div></td></tr>';
  }).join('')+'<tr class="finish-fixed"><td>4 The finish</td><td data-tag-finish-lead>'+esc(d.finisher?G.W(d.finisher)?.short||d.finisher:'Either')+'</td><td data-tag-finish-move>Leave open</td></tr></tbody></table><p class="rorder-verdict">Called moves are intentions, not guaranteed landings. Solo moves require the named wrestler to be legal; tandem moves require a legal tag and sufficient stamina.</p></section>';


  nightPage('<div class="strip"><b>'+esc(D.PROMOS.find(p=>p.id===c.pid)?.name||'')+' · Team meeting</b><span>'+esc(c.aName)+' v '+esc(c.bName)+'</span>'+matchCount(c.id)+'</div><div class="stage screen s-full s-meeting"><section class="win"><h2 class="tbar">Team meeting · '+esc(c.aName)+' v '+esc(c.bName)+'</h2>'+
   '<p class="tt-read">'+esc(D.PROMOS.find(p=>p.id===c.pid)?.name)+' · '+period(c.week)+' · booked finish: <b>'+esc(D.FINISHES[c.finish]?.name||c.finish)+'</b>. The promoter decided the result; you decide how the team gets there.</p>'+
   (P.identity?'<p class="tt-read"><b>Team identity: '+esc(P.identity.name)+'</b> · '+(P.identity.signature?'Trademark: '+esc(P.identity.signature.move)+' ('+P.identity.signature.bouts+' bouts)':'No established trademark yet. Repeat a combination in three bouts and build chemistry to 45.')+'</p>':'')+
   (P.rival?'<p class="tt-read">Across the ring: '+esc(P.rival.manager)+' manages '+esc(c.bName)+'. The rival’s actual starter and instructions are not known before the bell.</p>':'')+'<details><summary>Opposition scouting</summary>'+(root.OfficeTagTeamsUI?.scoutPanel(G.S,c.b,c.a,{compact:true})||'')+'</details>'+
   '<form id="tt-plan" class="tt-plan">'+
   '<fieldset><legend>Tag match layout</legend>'+P.layouts.map(id=>radio('layout',id,E.LAYOUTS[id].name,E.LAYOUTS[id].description,E.cleanLayout(d.layout)===id)).join('')+'</fieldset>'+
   '<fieldset><legend>Who should be isolated?</legend>'+radio('objectiveTarget','','Either opponent','Take opportunities as they arise.',!d.objectiveTarget)+c.bMembers.map(id=>radio('objectiveTarget',id,C.worker(G.S,id)?.name||id,'Focus the isolation plan on this wrestler when legal. Never force an opponent to tag.',d.objectiveTarget===id)).join('')+'</fieldset>'+
   '<fieldset><legend>Wrestling approach</legend>'+P.games.map(g=>radio('game',g,D.PLANS[g]?.name||g,g===P.base.game?'Suits this team':'',d.game===g)).join('')+'</fieldset>'+
   '<fieldset><legend>Before they go out</legend>'+Object.entries(TALK_TEXT).map(([k,[l,h]])=>radio('talk',k,l,h,d.talk===k)).join('')+'</fieldset>'+
   '<fieldset><legend>Who starts</legend>'+c.aMembers.map(m=>radio('starter',m,G.W(m)?.name||m,'',d.starter===m)).join('')+'</fieldset>'+
   (P.entrances.length?'<fieldset><legend>Entrance idea</legend>'+radio('entranceIdea','no','Normal team entrance','Both walk out together.',!d.entranceIdea)+
    radio('entranceIdea','yes','Approve the starter’s idea','They perform it while their partner accompanies them. It could go wrong.',!!d.entranceIdea)+
    P.entrances.map(x=>'<p class="tt-read"><b>'+who(x.id)+':</b> '+esc(x.pitch)+'</p>').join('')+'</fieldset>':'')+
   '<fieldset><legend>Tag rhythm</legend>'+Object.entries(RHYTHM_TEXT).map(([k,[l,h]])=>radio('tags',k,l,h,d.tags===k)).join('')+'</fieldset>'+
   '<fieldset><legend>'+(P.winning?'Who scores the winning fall':'Who takes the fall')+'</legend>'+radio('finisher','','No preference','Whoever is legal at the end.',!d.finisher)+
    c.aMembers.map(m=>radio('finisher',m,G.W(m)?.name||m,'',d.finisher===m)).join('')+'</fieldset>'+
   '<fieldset><legend>'+(P.winning?'Who takes the fall for them':'Who scores for them')+'</legend>'+radio('finishOpponent','','No preference','Either opponent may be legal at the finish.',!d.finishOpponent)+c.bMembers.map(m=>radio('finishOpponent',m,C.worker(G.S,m)?.name||m,'Aim for this legal pairing; their tag decisions remain their own.',d.finishOpponent===m)).join('')+'</fieldset>'+
   '<fieldset class="tag-finish-method"><legend>Agreed finishing move / method</legend>'+radio('finishRoute','','Leave open','Let the wrestlers choose a suitable ending.',!P.finishOptions.some(x=>x.id===d.finishRoute))+P.finishOptions.map(x=>radio('finishRoute',x.id,x.label,x.condition,d.finishRoute===x.id)).join('')+'<p class="dim" data-tag-finish-availability role="status"></p></fieldset>'+
   fallFields+spotFields+
   '<fieldset><legend>Who talks</legend>'+c.aMembers.map(m=>radio('speaker',m,G.W(m)?.name||m,'Microphone '+(G.W(m)?.mic??'–'),(d.speaker||root.OfficeTagPromo?.speakers(c).ours)===m)).join('')+'</fieldset>'+
   (root.OfficeTagAfter?'<fieldset><legend>After the bell</legend>'+radio('turn','','Stay a team','No turn is booked.',!d.turn)+
    c.aMembers.map(m=>{const v=c.aMembers.find(x=>x!==m);return radio('turn',m,(G.W(m)?.short||m)+' turns on '+(G.W(v)?.short||v),'A booked break-up: the team splits after the match. Both must agree.',d.turn===m);}).join('')+'</fieldset>':'')+
   '<fieldset><legend>In the corner</legend>'+radio('corner','','Nobody','The team walks out alone.',!d.corner)+
    P.corners.map(x=>radio('corner',x.id,x.name,x.refuse||(x.heat>=70?'Popular: the crowd will notice.':'Cheers them on. Nothing illegal.'),d.corner===x.id,!!x.refuse)).join('')+'</fieldset>'+
   (against.length?'<div class="tt-objections" role="alert"><h3>Objections</h3><ul>'+against.map(x=>'<li>'+esc(x.reason)+'</li>').join('')+'</ul><p class="dim">Insisting costs each of them 4 morale, and they work the match resentful.'+(against.some(x=>x.firm)?' A refused turn cannot be insisted on: insisting drops it.':'')+'</p>'+
    '<button type="button" class="btn" data-tt-plan="insist">Insist</button> <button type="button" class="btn" data-tt-plan="change">Change the plan</button></div>':'')+
   '<div class="row" style="margin-top:10px"><button type="submit" class="btn go">Agree the plan</button> <button type="button" class="btn" data-go="tagteams">Back</button></div></form></section></div>','tag-night-planning');
  const canSign=arrangePlan(c,P,against,initialStep,d);
  const read=()=>{const f=new FormData($('tt-plan'));return {...(falls?{fallPlan:X.normalizeFallPlan({pattern:f.get('fallPattern'),methods:[f.get('fallMethod0'),f.get('fallMethod1')]})}:{}),layout:f.get('layout'),objectiveTarget:f.get('objectiveTarget')||null,objectives:$('tt-plan').objectives?.slice(),game:f.get('game'),talk:f.get('talk'),starter:f.get('starter'),tags:f.get('tags'),finisher:f.get('finisher')||null,finishOpponent:f.get('finishOpponent')||null,finishRoute:f.get('finishRoute')||null,corner:f.get('corner')||null,speaker:f.get('speaker')||null,turn:f.get('turn')||null,entranceIdea:f.get('entranceIdea')==='yes',calledSpots:E.CALL_WINDOWS.map((_,i)=>f.get('spot'+i)||null),spotOverrides:$('tt-plan').spotOverrides?.slice(),sequences:$('tt-plan').sequences?.slice()};};
  const agree=()=>{const choice={...read(),tacticalTalk:true,linkedTalk:true,voiceTalk:true},r=B.meetingReview(G.S,id,choice,[]);if(r.error){toast(r.error);return;}if(r.pending.length)return renderMeeting(id,{base:choice,answers:[]},true);const signed=B.signMeeting(G.S,id,choice,[]);if(signed.error){toast(signed.error);return;}mount(id);};
  $('tt-plan').onsubmit=e=>{e.preventDefault();if(canSign()&&!against.length)agree();};
  for(const b of document.querySelectorAll('[data-tt-plan]'))b.onclick=()=>b.dataset.ttPlan==='insist'?agree():renderPlan(id,read(),[]);
 }
 // One objection at a time, with an attributable speaker and actual
 // counterproposal. The transcript survives Continue; effects wait for sign.
 function renderMeeting(id,meeting,focusChoice=false){
  const P=B.planFor(G.S,id),m=B.meetingReview(G.S,id,meeting.base,meeting.answers);
  if(!P||m.error){toast(m.error||'Team meeting unavailable');renderPlan(id,meeting.base,[],4);return;}
  const c=P.fixture,o=m.pending[0],name=id=>C.worker(G.S,id)?.name||id;
  const roles='<dl class="tag-plan-summary">'+[['Starts',name(m.plan.starter)],['Fall performer',m.plan.finisher?name(m.plan.finisher):'Leave open'],['Opposing fall participant',m.plan.finishOpponent?name(m.plan.finishOpponent):'Leave open'],['Microphone',m.plan.speaker?name(m.plan.speaker):'Leave open'],['After the bell',m.plan.turn?name(m.plan.turn)+' turns':'Stay together'],['Tag rhythm',RHYTHM_TEXT[m.plan.tags]?.[0]||m.plan.tags]].map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';
  const goals=E.objectiveSpecs(m.plan.layout,c.aMembers,c.bMembers,m.plan.starter,m.plan.objectiveTarget,m.plan.objectives);
  const running='<ol class="desk-objectives">'+goals.map((g,i)=>'<li><b>'+esc(E.CALL_WINDOWS[i].label)+'</b><span>'+esc(g.label)+'</span><small>Called move: '+esc(P.calledOptions.find(o=>o.key===m.plan.calledSpots?.[i])?.label||'Leave open')+'</small>'+(m.plan.sequences?.[i]?'<small>Sequence (planned): '+esc((m.plan.sequences[i].from?name(m.plan.sequences[i].from)+' → '+name(m.plan.sequences[i].to)+': ':'')+m.plan.sequences[i].actions.map(id=>E.sequenceLabel(m.plan.sequences[i],id)).join(' → ')+' · against '+name(m.plan.sequences[i].opponent))+'</small>':'')+'</li>').join('')+'</ol>';
  const terms=deal=>Object.entries(deal.terms).map(([k,v])=>({starter:'Starts',speaker:'Microphone',finisher:'Takes the fall'}[k]||k)+': '+name(v)).join(' · ');
  const agreements=(m.agreements.length?'<h4>Agreed compromises</h4><ul>'+m.agreements.map(g=>'<li>'+esc(name(g.worker)+' / '+name(g.partner)+': '+terms(g))+'</li>').join('')+'</ul>':'')+(m.proposal?'<p class="well"><b>Proposed package (not agreed yet)</b> · '+esc(terms(m.proposal))+'</p>':'');
  const transcript=m.transcript.map(x=>'<li><b>'+esc(x.speaker)+'</b> · '+esc(x.objection)+(x.line?'<p>'+esc(x.line)+'</p>':'')+'<p><b>You:</b> '+esc(x.response)+'</p><p><b>'+esc(x.speaker)+':</b> '+esc(x.reply)+'</p></li>').join('');
  const portrait=o?root.OfficePortraits?.avatar({key:'wrestler:'+o.id,type:'wrestler',name:name(o.id)},null,'portrait')||'':'';
  const choices=o?'<div class="tag-meeting-voice">'+portrait+'<div><b>'+esc(name(o.id))+'</b><p data-tag-meeting-line>'+esc(o.line||o.reason)+'</p></div></div>'+(o.line?'<p class="tag-meeting-evidence"><b>Dennis · '+(o.suggestion?'Tactical read':o.trade?'Partner response':'Reason for concern')+':</b> '+esc(o.reason)+'</p>':'')+'<div class="tag-meeting-choices">'+o.options.map(x=>'<button type="button" class="btn" data-tag-meeting-answer="'+esc(x.id)+'"><b>'+esc(x.label)+'</b><small>'+esc(x.deal?'Ask the other partner to confirm both concessions.':x.id==='confirm'?'+2 trust for both at signing (once per wrestler).':x.id==='cancel'?'No change to instructions or trust.':x.id==='insist'?'−4 morale and −3 trust if still overruled at signing.':x.id==='drop'?'Firm refusal: the turn cannot be forced.':x.id==='decline'?'No morale or trust penalty.':o.suggestion?'Update the match sheet; +2 trust at signing (once per wrestler).':'Recheck remaining consent before signing.')+'</small>'+(x.detail?'<small class="tag-meeting-move-detail">'+esc(x.detail)+'</small>':'')+'</button>').join('')+'</div>':'<p>Discussion complete. Review the revised roles and tactical instructions, then sign.</p><button type="button" class="btn go" data-tag-meeting-sign>Sign negotiated plan</button>';
  nightPage('<div class="strip"><b>Team meeting · Dennis</b><span>'+esc(c.aName)+' v '+esc(c.bName)+'</span>'+matchCount(id)+'</div><div class="stage screen s-full s-meeting tag-meeting-negotiation"><section class="win"><h2 class="tbar">Agree the team responsibilities</h2><div class="wbody"><div class="match-desk"><aside class="paper match-desk-sheet"><h3 class="desk-title">Match sheet</h3><p><b>Booked result · locked:</b> '+esc(D.FINISHES[c.finish]?.name||c.finish)+'</p>'+roles+'<p>Layout: '+esc(E.LAYOUTS[m.plan.layout].name)+'</p>'+running+agreements+'</aside><section class="match-desk-room"><h3 class="desk-title">Dennis · Team discussion</h3><p>'+(o?.trade?'Partner confirmation required':o?.suggestion?'Tactical suggestion (optional)':m.pending.length+' outstanding objection'+(m.pending.length===1?'':'s'))+'</p>'+choices+(transcript?'<details open><summary>Discussion so far</summary><ol class="tag-meeting-transcript">'+transcript+'</ol></details>':'')+'<button type="button" class="btn" data-tag-meeting-revise>Revise the plan instead</button></section></div></div></section></div>','tag-night-planning');
  remember(id,'plan',{draft:meeting.base,step:4,meeting});
  const nextChoice=document.querySelector('[data-tag-meeting-answer], [data-tag-meeting-sign]');
  if(focusChoice&&nextChoice){nextChoice.focus({preventScroll:true});nextChoice.scrollIntoView({block:'nearest',inline:'nearest'});}
  for(const btn of document.querySelectorAll('[data-tag-meeting-answer]'))btn.onclick=()=>renderMeeting(id,{base:meeting.base,answers:[...meeting.answers,{key:o.key,option:btn.dataset.tagMeetingAnswer}]},true);
  const sign=document.querySelector('[data-tag-meeting-sign]');if(sign)sign.onclick=()=>{const r=B.signMeeting(G.S,id,meeting.base,meeting.answers);if(r.error){toast(r.error);return;}mount(id);};
  document.querySelector('[data-tag-meeting-revise]').onclick=()=>{
   const calledSpots=E.CALL_WINDOWS.map((_,i)=>m.plan.calledSpots?.[i]||null),spotOverrides=E.CALL_WINDOWS.map((_,i)=>!!meeting.base.spotOverrides?.[i]||calledSpots[i]!==((meeting.base.calledSpots||[])[i]||null));
   renderPlan(id,{...meeting.base,...m.plan,calledSpots,spotOverrides,sequences:m.plan.sequences||[]},[],4);
  };
 }
 // The same decision desk as singles, with four wrestlers rather than two.
 function promoShell(c,title,body,footer='',live=false){
  const P=root.OfficeUI.promoPresentation,p=G.P(c.pid);
  nightPage('<div class="strip"><b>'+esc(p?.name||'')+' · Microphone time</b><span>'+esc(c.aName)+' v '+esc(c.bName)+'</span>'+matchCount(c.id)+'</div><div class="stage screen s-back s-promo '+(live?'broadcast-redesign tag-promo-live':'tag-promo-picker')+'">'+P.win(esc(title),body,{h:'h3',body:'tight'})+'</div><div class="tv-foot">'+footer+'</div>','tag-promo-tv');
 }
 function promoCast(c,st=null){
  const TP=root.OfficeTagPromo,sp=TP.speakers(c),person=id=>G.W(id)||G.F(id)||C.worker(G.S,id);
  return {w:st?.speaker||st?.team?.speaker||person(sp.ours),wp:st?.team?.wp||person(sp.partner),f:st?.team?.theirSpeaker||person(sp.theirs),fp:st?.team?.fp||person(sp.theirPartner),members:{w:c.aMembers.map(person),f:c.bMembers.map(person)}};
 }
 function promoMatchup(c,cast,middle){
  const P=root.OfficeUI.promoPresentation,side=(key,name,speaker)=>'<section class="tag-promo-team mu '+(key==='w'?'you':'them')+'"><b>'+esc(name)+'</b><div class="tag-promo-people">'+cast.members[key].map(w=>'<div class="tag-promo-person">'+P.face('wrestler',w.id,w.name,'portrait')+'<div><strong>'+esc(w.short)+'</strong><small>Mic '+esc(w.mic??'—')+(w.id===speaker.id?' · Spokesperson':'')+'</small></div></div>').join('')+'</div></section>';
  return '<div class="match-night-matchup tag-promo-matchup">'+side('w',c.aName,cast.w)+'<div class="mid">'+middle+'</div>'+side('f',c.bName,cast.f)+'</div>';
 }
 function renderPromo(id,banks,selection,position=null,focusChoice=false){
  const TP=root.OfficeTagPromo,c=G.S.tagBookings?.fixtures.find(c=>c.id===id);if(!TP||!c)return mount(id);
  const P=root.OfficeUI.promoPresentation,p=G.P(c.pid);
  let st=B.promoState(G.S,id);
  remember(id,'promo');
  if(!st){
   const cast=promoCast(c);
   if(!selection){
    const options=TP.menu(c);
    promoShell(c,'The segment',promoMatchup(c,cast,'<b class="fin">Microphone time</b><span>Choose the format</span>')+'<div class="decide2"><h3 class="section-h">Before the match</h3><p class="lede">Choose who speaks and how both teams meet before the bell.</p><p class="dim" id="tag-promo-advice"><b>Dennis:</b> '+esc(TP.advice(c))+'</p>'+P.deskTable(options,'segment-tag',cast.w,cast.f,p,false,'segment')+'</div>','<span class="dim">Not every segment needs both teams talking.</span><button class="btn" id="tt-skip">Skip the promo</button>');
    for(const button of $('tv').querySelectorAll('[data-segment-tag]'))button.onclick=()=>renderPromo(id,undefined,button.dataset.segmentTag);
    $('tt-skip').onclick=()=>{B.promoDone(G.S,id,null);mount(id);};return;
   }
   if(banks===undefined){
    promoShell(c,'Before the match',promoMatchup(c,cast,'<b class="fin">Microphone time</b>')+'<p role="status">Preparing the microphone…</p>');
    const pending=$('tv').firstElementChild;
    Promise.resolve(root.OfficePromoBanks?.load(TP.bankIds(c,selection))||[]).catch(()=>[]).then(b=>{if(pending.isConnected&&G.S.tagBookings?.fixtures.find(x=>x.id===id)===c)renderPromo(id,b||[],selection);});return;
   }
   const [format,answerer]=selection.split(':');
   st=TP.begin(G.S,id,{banks,format,answerer});B.promoState(G.S,id,st);
  }
  const v=TP.view(st),done=st.stage==='done',format=st.team.format||'faceoff',cast=promoCast(c,st);
  const title=({faceoff:'Face-off',interview:'Team interview',grilling:'Interview grilling',callout:'In-ring call-out',address:'Address the crowd',mouthpiece:'Mouthpiece address',solo:'Solo promo',ambush:'Backstage ambush',signing:'Contract signing',vignette:'Pre-taped vignette'})[format];
  const duel=!st.type&&format!=='signing',meter=Number.isFinite(v.meter)?v.meter:Number.isFinite(st.meter)?st.meter:null;
  const entries=v.log.map(e=>({who:e.speaker||e.who,side:e.side==='stage'||e.side==='crowd'?'c':e.side,text:e.line||e.text,kind:e.kind,swing:e.swing}));
  const publicFacts=v.publicContext||st.team.publicContext;
  const reconciliation=v.reconciliation;
  const partnerDecision=v.partnerDecision;
  const actual=st.team.speaker,delegated=st.speaker&&st.speaker.id!==actual.id;
  const context='<p class="dim mouth-note">'+esc(delegated?st.speaker.short+' speaks for '+actual.short+' of '+c.aName:actual.name+' represents '+c.aName)+'.</p>'+
   (publicFacts?.record?'<p class="dim claim" id="tag-promo-public-record"><b>Team record:</b> '+esc(publicFacts.record)+'<span>'+esc(publicFacts.latest||'')+'</span></p>':'')+
   (v.claim&&v.stage!=='done'?'<p class="dim claim" id="tag-promo-argument"><b>Your argument:</b> '+esc(v.claim.thesis||'')+(v.claim.evidence?'<span>On record: '+esc(v.claim.evidence)+'</span>':'')+'</p>':'')+
   (partnerDecision?'<p class="dim claim" id="tag-promo-partner-decision"><b>Partner response:</b> '+esc(cast.wp.short)+' '+esc(partnerDecision.backed?'backed the point':'did not back the point')+'<span>'+esc(partnerDecision.pending?'Response needed before the argument continues.':partnerDecision.resolution==='unresolved'?'The disagreement remains unresolved.':partnerDecision.resolution==='acknowledged'?'The team acknowledged the response.':'The team returned to its argument.')+'</span></p>':'')+
   (st.team.question?.follow?'<p class="dim claim" id="tag-promo-interview-response"><b>Interview response:</b> '+esc(st.team.question.follow.stance)+'<span>'+esc(st.team.question.follow.pending?'Choose how to respond.':st.team.question.follow.resolution||'Answered')+'</span></p>':'')+
   (st.team.signingReaction?'<p class="dim claim" id="tag-promo-signing-response"><b>Partner at the table:</b> '+esc(st.team.wp.short)+'<span>'+esc(st.team.signingReaction.pending?'Choose how to respond.':st.team.signingReaction.answer==='signing-calm'?'Kept back':st.team.signingReaction.answer==='signing-speak'?'Responded':'Left to the contract')+'</span></p>':'')+
   (v.read?.length?'<div class="mic-read"><b>Dennis’s read</b>'+v.read.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>':'')+
   (v.record?.length?'<p class="dim claim"><b>On the record</b>'+v.record.map(t=>'<span>'+esc(t)+'</span>').join('')+'</p>':'')+
   (v.unresolved?'<p class="mic-open"><b>Unsettled</b> '+esc(v.unresolved)+'</p>':'')+
   (v.cue?'<p class="mic-cue">'+esc(v.cue)+'</p>':'')+
   (v.conversation?.subject?'<p class="dim claim"><b>Subject:</b> '+esc(v.conversation.subject)+(v.conversation.player?' · '+esc(v.conversation.player):'')+(v.conversation.latestPoint?'<span>Latest point: '+esc(v.conversation.latestPoint)+'</span>':'')+'</p>':'');
  const scoreboard=duel&&meter!==null?P.crowdBroadcast({...v,meter,meterWord:v.meterWord||'',log:v.log},cast.w,cast.f):'';
  const choices=done?'<h3 class="section-h">The final word</h3><p class="lede"><b>'+esc(v.result?.reaction||'')+'</b> '+esc(v.result?.hook||'')+'</p>'+(v.result?.tactic?.stake?'<p class="dim">'+esc(v.result.tactic.stake)+'</p>':'')+(reconciliation?'<p class="dim" id="tag-promo-reconciliation"><b>Dennis — '+esc(reconciliation.status)+':</b> '+esc(reconciliation.reason)+'</p>':''):
   '<h3 class="section-h">'+esc(v.name||title)+(Number.isFinite(v.round)&&Number.isFinite(v.total)?' <small>'+(v.round+1)+' of '+v.total+'</small>':'')+'</h3><p class="lede">'+esc(v.help||'')+'</p>'+
   (duel?P.deskTable(v.options,'tt-say',cast.w,cast.f,p,false,'mic'):st.type?P.segmentChoiceCards(v,st.team.viewPrefs,'tt-say','tt-segcat','tt-segsort'):P.pickCards(v.options,'tt-say'));
  promoShell(c,title,promoMatchup(c,cast,'<b class="fin">'+esc(title)+'</b><span>'+esc(v.meterLabel||'The room')+': '+esc(v.meterWord||'')+'</span>')+scoreboard+
   '<div class="promo-conversation">'+P.deskTranscript(entries,'tagPromoTalk',cast.w,cast.f)+'<section class="promo-context paper" aria-label="Promo context" tabindex="0"><h3 class="desk-context-title">Promo context</h3>'+context+'</section></div><div class="decide2">'+choices+'</div>',
   '<span class="dim">'+(done?'It is said.':'Once it is out of your mouth, it stays said.')+'</span>'+(done?'<button class="btn go" id="tt-promo-done">To the ring</button>':'<button class="btn" id="tt-promo-skip">Skip the promo</button>'),true);
  P.scrollTalk('tagPromoTalk',!position);P.restoreDecisionScroll('s-promo',position);
  if(focusChoice)(document.querySelector('[data-tt-say]')||$('tt-promo-done'))?.focus({preventScroll:true});
  for(const b of document.querySelectorAll('[data-tt-segcat],[data-tt-segsort]'))b.onclick=()=>{const cat=b.getAttribute('data-tt-segcat'),sort=b.getAttribute('data-tt-segsort');st.team.viewPrefs={...st.team.viewPrefs,...(cat?{cat}:{sort})};B.promoState(G.S,id,st);renderPromo(id,undefined,undefined,P.decisionScroll('s-promo'));const attr=cat?'data-tt-segcat':'data-tt-segsort';document.querySelector('['+attr+'="'+(cat||sort)+'"]')?.focus({preventScroll:true});};
  for(const b of document.querySelectorAll('[data-tt-say]'))b.onclick=e=>{const pos=P.decisionScroll('s-promo'),keyboard=e.detail===0;if(TP.choose(st,b.dataset.ttSay)===false)return;B.promoState(G.S,id,st);renderPromo(id,undefined,undefined,pos,keyboard);};
  if($('tt-promo-done'))$('tt-promo-done').onclick=()=>{B.promoDone(G.S,id,TP.result(st));mount(id);};
  if($('tt-promo-skip'))$('tt-promo-skip').onclick=()=>{B.promoDone(G.S,id,null);mount(id);};
 }
 // After the bell: an angle followed by an optional microphone, or a decisive turn.
 function renderAfter(id,host=null){
  const TA=root.OfficeTagAfter,c=G.S.tagBookings?.fixtures.find(c=>c.id===id);if(!TA||!c)return;
  let v;
  try{v=G.atomicSettlement(()=>{const st=TA.begin(G.S,id),view=st&&TA.view(G.S,id);if(!view)return null;const old=G.S.tagBookings.resume;remember(id,view.stage==='done'?'summary':'after',{display:'commentary',...(old?.cid===id&&old.engine?{engine:old.engine}:{})});return view;});}
  catch(error){toast('After-bell scene not saved. Reopen the match to retry.');return;}
  if(!v)return;
  const P=root.OfficeUI.promoPresentation,p=G.P(c.pid),result=G.S.tagCircuit?.results.find(r=>r.id===id),done=v.stage==='done';
  const person=wid=>G.W(wid)||G.F(wid)||C.worker(G.S,wid)||{id:wid,name:wid,short:wid};
  const people={w:c.aMembers.map(person),f:c.bMembers.map(person)};
  const team=(side,name)=>'<section class="mu tag-promo-team '+(side==='w'?'you':'them')+'"><b>'+esc(name)+'</b><div class="tag-promo-people">'+people[side].map(w=>{
   const role=[w.id===v.cast.talker?'Microphone':null,w.id===result?.scorer?'Scored the fall':null,w.id===result?.loser?'Took the fall':null,v.facts?.condition?.[w.id]?.injured?'Injured':null].filter(Boolean).join(' · ');
   return '<div class="tag-promo-person" data-after-worker="'+esc(w.id)+'">'+P.face('wrestler',w.id,w.name)+'<div><strong>'+esc(w.short||w.name)+'</strong>'+(role?'<small>'+esc(role)+'</small>':'')+'</div></div>';
  }).join('')+'</div></section>';
  const steps={choose:'Choose the angle',follow:'Respond to the disagreement',postAngle:'Who speaks?',mic:'On the microphone',reply:'Respond to your partner',refusal:'The refused tag',done:'Complete'};
  const outcome=result?.winner?(result.winner===c.a?c.aName:c.bName)+' won by '+String(result.finish||'').replace(/_/g,' '):'No decision';
  const matchup='<div class="match-night-matchup tag-promo-matchup">'+team('w',c.aName)+'<div class="mid"><b class="fin">'+esc(steps[v.stage]||v.title)+'</b><span>'+esc(outcome)+'</span></div>'+team('f',c.bName)+'</div>';
  // Speaker receipts are authoritative. An action with several actors remains a
  // stage direction, rather than borrowing a portrait from the legal wrestler.
  const entries=v.log.map((text,i)=>{
   const cue=v.cues.find(q=>q.index===i&&q.speaker),actor=cue?person(cue.speaker):null;
   return {who:actor?.short||actor?.name,side:actor?(v.cast.ours.includes(actor.id)?'w':'f'):'c',actor,text:actor?text.replace(/^[^:]+:\s*(?=[“"])/,''):text};
  });
  const scene=P.sceneLog(entries,'tagAfterTalk',people.w[0],people.f[0],c.pid);
  const decide=!done?'<div class="decide2"><h3 class="section-h">'+esc(v.title)+'</h3><p class="lede">'+esc(v.ask)+'</p>'+P.pickCards(v.options,'tt-after')+'</div>':'';
  const cons=v.cons.length?'<section class="after-consequences" aria-label="Consequences"><h3 class="section-h">Consequences</h3><ul class="cons">'+v.cons.map(l=>'<li class="'+(l.tone>0?'up':l.tone<0?'down':'')+'">'+esc(l.text)+'</li>').join('')+'</ul></section>':'';
  const footer='<span class="dim">'+esc(done?'The crowd starts filing out.':v.stage==='choose'?'The bell has gone. Nobody has left the ring.':v.stage==='mic'?'The microphone is live.':'The situation is unresolved.')+'</span>'+(done?(showInfo(id)?'<button class="btn go" id="tag-show-next">'+nextLabel(id)+'</button>':'<button class="btn go" data-go="tagteams">Return to tag teams</button>'):'');
  const el=surface('tag-promo-tv tag-after-tv');
  el.innerHTML='<div class="strip"><b>'+esc(p?.name||'')+': after the bell</b><span>'+esc(c.aName)+' v '+esc(c.bName)+'</span>'+matchCount(c.id)+'</div><div class="stage screen s-back s-after'+(done?' is-done':'')+'">'+P.win('After the bell',matchup+scene+decide+cons,{h:'h3',body:'tight'})+'</div><div class="tv-foot">'+footer+'</div>';
  if($('tag-show-next'))$('tag-show-next').onclick=()=>root.OfficeUI.advanceTagNight(id);
  for(const b of el.querySelectorAll('[data-tt-after]'))b.onclick=()=>{try{if(TA.choose(G.S,id,b.dataset.ttAfter)){root.OfficeUI?.refreshChrome?.();renderAfter(id,host);}}catch(error){toast('Decision not applied. Retry the choice.');}};
  const talk=$('tagAfterTalk');if(talk)talk.scrollTop=talk.scrollHeight;
  (el.querySelector('[data-tt-after]')||el.querySelector('.tv-foot .go'))?.focus({preventScroll:true});
 }
 const toast=m=>{const t=document.querySelector('#toast');if(t){t.textContent=m;t.hidden=false;}};
 // ---- Match night ----
 // The tag match plays on BETA-VISION, the singles broadcast. The isolated frame runs the
 // tag engine and reports every step (engine frames, calls, tags, partner settings and
 // decisions) back here. This page replays each step on its own copy of the match and
 // saves it, and at full time accepts the result only if the replay reaches exactly the
 // same final state. If the broadcast cannot run, the match carries on here as commentary,
 // as a singles match does.
 const copy=x=>JSON.parse(JSON.stringify(x));
 function checkpoint(T){T.M.rState=T.M.r.getState();return copy(T);}
 function mount(id){
  dispose();let T;
  // No match is built until the team has agreed a plan.
  const fixture=G.S.tagBookings?.fixtures.find(c=>c.id===id);
  const saved=G.S.tagBookings?.resume,restored=saved?.cid===id&&saved.week===G.abs()?saved:null;
  if(fixture?.status==='complete'){
   if(restored?.engine){
    try{T=E.restore(copy(restored.engine));}catch(error){console.warn('Tag presentation checkpoint unavailable',error);}
    if(T?.done){
     renderBroadcast(fixture,T,true);
     const r=G.S.tagCircuit.results.find(r=>r.id===id);
     session.settled=true;session.settledOut={result:r};session.consequences=G.S.history.find(h=>h.cid===id)?.notes||[];
     if(restored.stage==='summary'){if(showInfo(id))renderAfter(id);else showResult(session);return;}
     if(restored.display==='commentary'){if(restored.stage==='after')renderAfter(id);else showResult(session);return;}
     openBeta(session);return;
    }
   }
   if(root.OfficeTagAfter)renderAfter(id);return;
  }
  if(fixture&&!fixture.plan&&G.S.tagBookings?.active?.cid!==id&&(showInfo(id)||!G.pending().length)){if(restored?.meeting)renderMeeting(id,restored.meeting);else renderPlan(id,restored?.draft||null,restored?.against||[],restored?.step||0);return;}
  if(fixture&&fixture.plan&&!fixture.promo&&G.S.tagBookings?.active?.cid!==id&&(showInfo(id)||!G.pending().length)&&root.OfficeTagPromo){renderPromo(id);return;}
  if(!showInfo(id)&&G.pending().length&&!G.S.tagBookings?.active){nightPage('<div class="stage screen s-full"><section class="win"><h2>Before match night</h2><p>Reply to the outstanding inbox decisions before starting your tag match.</p><button class="btn go" data-go="inbox">Review inbox</button></section></div>');return;}
  try{T=B.start(G.S,id);}catch(error){nightPage('<div class="stage screen s-full"><section class="win"><h2>Tag booking unavailable</h2><p>'+esc(error.message)+'</p><button class="btn" data-go="tagteams">Back to tag teams</button></section></div>');return;}
  const c=G.S.tagBookings.fixtures.find(c=>c.id===id);
  renderBroadcast(c,T,restored?.stage==='live'||T.log.length>0||T.M.t>0||!!T.M.decision);
  if(T.done){complete();return;}
  const display=restored?.display||'beta';remember(id,'live',{display});
  if(display==='commentary')startCommentary(session);else openBeta(session);
 }
 function renderBroadcast(c,T,resuming){
  nightPage('<div class="strip"><b>'+esc(T.M.p.name)+' · Match night</b><span>'+esc(c.aName)+' v '+esc(c.bName)+'</span>'+matchCount(c.id)+'</div><div class="stage screen s-full tag-broadcast"><section class="win"><h2 class="tbar">'+esc(T.M.p.name)+' · '+esc(c.aName)+' v '+esc(c.bName)+'</h2>'+
   '<div class="tag-beta" id="tag-beta" role="region" aria-label="Live tag match"></div>'+
   fallbackDesk(c,T)+
   '<div id="tag-result" hidden></div>'+
   '<p class="tt-read tag-note"><span id="tag-save" role="status">Progress saved</span></p><button class="btn" data-go="tagteams">Back to tag teams (match saved)</button></section></div>','tag-night-broadcast');
  session={id:c.id,T,c,settled:false,ready:false,token:null,journal:[],commentary:false,paused:resuming,timer:0,speed:1,view:'all'};
 }
 // The broadcast: the same frame and TV as singles, given a tag production.
 function openBeta(s){
  const host=$('tag-beta');
  const frame=document.createElement('iframe');frame.className='tag-beta-frame';frame.title='Live tag match — BETA-VISION';frame.allow='autoplay';frame.tabIndex=0;
  const loading=document.createElement('div');loading.className='office-beta-loading';loading.setAttribute('role','status');loading.textContent='Preparing the ring footage…';
  host.append(frame,loading);s.frame=frame;
  const reply=(type,data={})=>{if(frame.isConnected)frame.contentWindow?.postMessage({type,token:s.token,...data},location.origin);};
  const fallback=message=>{if(session!==s)return;release(s);toast(message||'BETA-VISION unavailable. Your match is safe; continue with commentary.');
   if(s.settled){const stage=G.S.tagBookings.resume?.stage;remember(s.id,stage==='after'?'after':'result',{display:'commentary',engine:checkpoint(s.T)});if(stage==='after'){renderAfter(s.id);}else showResult(s);return;}
   startCommentary(s);};
  s.startup=setTimeout(()=>{if(!s.ready)fallback();},45000);
  s.receive=e=>{
   if(e.origin!==location.origin||e.source!==frame.contentWindow||session!==s)return;
   const d=e.data;
   if(d?.type==='beta-career-ready'){
    s.token=root.crypto?.randomUUID?.()||String(Math.random())+Date.now();s.journal=[];s.ready=true;s.base=checkpoint(s.T);
    clearTimeout(s.startup);loading.hidden=true;frame.focus({preventScroll:true});
    reply('beta-career-fixture',{snapshot:snapshot(s)});return;
   }
   if(!s.ready||d?.token!==s.token)return;
   try{
    if(d.type==='beta-career-progress'){if(s.settled)return;progress(s,d.journal);reply('beta-career-saved',{count:s.journal.length,saved:save()});return;}
    if(d.type==='beta-career-settle'){
     if(!s.settled){progress(s,d.journal);verify(s,d.receipt);settle(s);}
     reply('beta-career-settled',{consequences:s.consequences||[],more:!!showInfo(s.id)?.more,requiredAfter:false,saved:G.saveStatus().ok});return;
    }
    // After the bell, on the broadcast: the career begins the scene and applies every
    // call; the broadcast only plays and animates what it is sent.
    if(d.type==='beta-career-after'){
     if(!s.settled)throw Error('The result has not been recorded yet.');
     const started=G.atomicSettlement(()=>{const st=root.OfficeTagAfter?.begin(G.S,s.id);if(st)remember(s.id,'after',{display:'beta',engine:checkpoint(s.T)});return st;});
     if(!started){release(s);showResult(s);return;}
     reply('beta-career-after-state',{state:afterState(s),career:copy(G.S),choice:null});return;
    }
    if(d.type==='beta-career-after-choice'){
     const TA=root.OfficeTagAfter,from=TA?.state(G.S)?.[s.id]?.log.length??0;
     if(!TA||d.stage!=='tag'||!TA.choose(G.S,s.id,d.id))throw Error('That call is no longer available.');
     root.OfficeUI?.refreshChrome?.();
     reply('beta-career-after-state',{state:afterState(s),career:copy(G.S),choice:{stage:'tag',id:d.id,from}});return;
    }
    if(d.type==='beta-career-advance'){if(!s.settled||root.OfficeTagAfter?.state(G.S)?.[s.id]?.stage!=='done')throw Error('Complete the post-bell scene first.');if(showInfo(s.id)){root.OfficeUI.advanceTagNight(s.id);return;}remember(s.id,'summary',{engine:checkpoint(s.T)});release(s);showResult(s);return;}
    if(d.type==='beta-career-fallback'){fallback('Continuing with commentary. Your match is safe.');return;}
   }catch(error){reply('beta-career-failure',{message:error.message+' Your match is safe: return to the tag teams screen and reopen it.'});}
  };
  root.addEventListener('message',s.receive);
  frame.src='beta-vision-preview.html?career=1&play=1&embedded=1';
 }
 function afterState(s){return {format:'tag',...root.OfficeTagAfter.view(G.S,s.id)};}
 function release(s){
  if(!s)return;clearTimeout(s.startup);if(s.receive)root.removeEventListener('message',s.receive);s.receive=null;
  s.frame?.remove();s.frame=null;s.ready=false;const host=$('tag-beta');if(host)host.replaceChildren();
 }
 // The save holds the live match, random stream and all; the frame gets a plain copy
 // of the career and the match itself as its checkpoint.
 function snapshot(s){
  const T=s.T,c=s.c;
  return {version:1,format:'tag',token:s.token,checkpoint:true,tag:{checkpoint:s.base},career:copy(G.S),
   contract:{id:c.id,pid:c.pid,wid:T.legal.w,rid:T.legal.f,finish:c.finish,title:c.title||null},
   resume:T.log.length>0||T.M.t>0||!!T.M.decision,committed:s.settled,afterState:s.settled&&G.S.tagBookings.resume?.stage==='after'?afterState(s):null,requiredAfter:false,consequences:s.consequences||[],...(showInfo(s.id)||{more:false,matchNumber:1,matchTotal:1})};
 }
 function progress(s,journal){
  if(!Array.isArray(journal)||journal.length>50000||journal.length<s.journal.length||JSON.stringify(journal.slice(0,s.journal.length))!==JSON.stringify(s.journal))throw Error('The match record changed.');
  if(journal.length===s.journal.length)return;
  const prior=checkpoint(s.T);
  try{for(const op of journal.slice(s.journal.length))E.replay(s.T,op);s.journal=journal.slice();}
  catch(error){s.T=E.restore(prior);G.S.tagBookings.active.engine=s.T;throw error;}
 }
 // Full time: the broadcast's result must be the replay's, to the last event and roll.
 function verify(s,receipt){const problem=E.checkReceipt(s.T,receipt);if(problem)throw Error(problem);}
 function settle(s){
  const out=G.atomicSettlement(()=>{const engine=checkpoint(s.T),out=B.settle(G.S,s.id);G.S.tagBookings.resume={cid:s.id,week:G.abs(),stage:'result',display:s.commentary?'commentary':'beta',engine};return out;});
  s.settled=true;s.settledOut=out;s.consequences=(out.consequences||[]).map(l=>l.text);
  root.OfficeUI?.refreshChrome?.();return out;
 }
 // ---- Commentary, when the broadcast cannot run ----
 function fallbackDesk(c,T){
  const P=root.OfficeUI.promoPresentation,M=root.OfficeMatch;
  const plan=c.plan||{},layout=E.LAYOUTS[E.cleanLayout(plan.layout)];
  const callButtons=E.CALL_IDS.map(id=>'<button class="btn call" data-tag-call="'+id+'" title="'+esc(M.CALLS[id].hint)+'">'+esc(M.CALLS[id].name)+'</button>').join('');
  const feed='<div class="tag-live-layout" id="tag-live-layout" aria-label="Live layout progress"></div><div class="feed well"><div class="sr" id="tag-announce" role="status"></div><div class="now" id="tag-caption"><span class="tx">Ready for the bell</span></div><div class="commentary-views" role="group" aria-label="Commentary history"><span>Commentary archive</span><button type="button" data-tag-view="all" aria-pressed="true">All lines</button><button type="button" data-tag-view="key" aria-pressed="false">Key moments</button></div><ol class="past" id="tag-log" aria-label="Earlier commentary"></ol></div>';
  const ringside='<p id="tag-rules" class="dim" role="status" hidden></p><div class="tag-score"><div><small>Clock</small><b id="tag-clock">00:00</b></div><div><small>Rating</small><b id="tag-stars">–</b></div><div><small>Phase</small><b id="tag-phase">Ready</b></div></div><div class="gauge"><label>Atmosphere <b id="tag-crowd">0</b></label><div class="gbar" role="progressbar" aria-label="Atmosphere" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="tag-crowd-bar"></i></div></div><p class="dim" id="tag-live-control" aria-label="Live match control"></p><div class="tag-roster" id="tag-roster"></div><div class="ringside-command"><h3 class="section-h">Tag control</h3><div class="tag-callbar"><button class="btn go" id="tag-now">Call for a tag</button><label><input type="checkbox" id="tag-auto" '+(T.auto.w?'checked':'')+'> Let partners call tags</label></div><p id="tag-request" role="status"></p><label title="Ask before a possible illegal apron shot"><input type="checkbox" id="tag-ask-interference"> Ask before interference</label><label title="Ask before a possible partner save"><input type="checkbox" id="tag-ask-rescue"> Ask before partner saves</label><label title="Ask before responding to rival interference"><input type="checkbox" id="tag-ask-counter"> Ask before counter-intervention</label><div class="callsleft">Calls left <span id="tag-calls">●●●</span></div><div class="calls">'+callButtons+'</div><div class="callhint well" id="tag-hint">Your calls go to the legal wrestler. They may not listen.</div></div><h3 class="section-h">Commentary speed</h3><div class="tag-transport"><button class="btn" id="tag-pause">Pause</button><label>Speed <select id="tag-speed"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label><button class="btn" id="tag-end">To the end</button></div><details class="ringside-plan" open><summary class="section-h">Agreed before the bell</summary><dl><div><dt>Booked finish</dt><dd>'+esc(D.FINISHES[c.finish]?.name||c.finish)+'</dd></div><div><dt>Layout</dt><dd>'+esc(layout?.name||'Balanced')+'</dd></div><div><dt>Game plan</dt><dd>'+esc(D.PLANS[plan.game]?.name||'Set backstage')+'</dd></div></dl><p>Instructions are not guaranteed results.</p></details>';
  return '<div class="tag-desk tag-fallback-desk" id="tag-fallback" hidden>'+P.win('Live commentary',feed,{h:'h3',body:'tight',cls:'tag-feed-window'})+P.win('Ringside',ringside,{h:'h3',cls:'tag-ringside-window'})+'<section id="tag-decision" role="region" aria-label="Ringside decision" aria-live="polite" hidden></section></div>';
 }

 function startCommentary(s){
  s.commentary=true;remember(s.id,'live',{display:'commentary'});$('tag-beta').hidden=true;$('tag-fallback').hidden=false;
  $('tag-pause').onclick=()=>{s.paused=!s.paused;if(s.paused)clearTimeout(s.timer);controls();if(!s.paused)stepSoon(s,50);};
  $('tag-speed').onchange=e=>{s.speed=Number(e.target.value)||1;};
  $('tag-auto').onchange=e=>{if(E.tagControls(s.T).canSetInterventions){s.T.auto.w=e.target.checked;save();}controls();};
  $('tag-ask-interference').onchange=e=>{if(E.setInterferenceChoice(s.T,e.target.checked))save();controls();};
  $('tag-ask-rescue').onchange=e=>{if(E.setRescueChoice(s.T,e.target.checked))save();controls();};
  $('tag-ask-counter').onchange=e=>{if(E.setCounterChoice(s.T,e.target.checked))save();controls();};
  $('tag-now').onclick=()=>{const view=E.tagControls(s.T);if((view.canHold?E.holdTag(s.T):E.requestTag(s.T))){save();}controls();};
  $('tag-end').onclick=()=>{let n=0;while(!s.T.done&&!s.T.M.decision&&n++<4000)E.next(s.T);save();renderLog();controls();if(s.T.M.decision)decision();else if(s.T.done)complete();};
  for(const b of document.querySelectorAll('[data-tag-call]'))b.onclick=()=>{if(E.call(s.T,b.dataset.tagCall)){save();renderLog();}controls();};
  for(const b of document.querySelectorAll('[data-tag-view]'))b.onclick=()=>{s.view=b.dataset.tagView;renderLog();};
  renderLog();controls();if(s.T.M.decision)decision();else if(!s.paused)stepSoon(s,400);
 }
 function stepSoon(s,ms){clearTimeout(s.timer);s.timer=setTimeout(()=>step(s),ms);}
 function step(s){
  if(session!==s||!s.commentary||s.paused||s.settled||document.hidden)return;
  if(s.T.M.decision)return decision();
  if(s.T.done)return complete();
  const f=E.next(s.T);save();renderLog();controls();
  if(s.T.M.decision)return decision();
  if(s.T.done)return complete();
  stepSoon(s,Math.max(150,(f?.lines?.length||1)*650/s.speed));
 }
function renderTagEvidence(anchor,rows,id){
 let panel=document.getElementById(id);
 if(!rows?.length){if(panel)panel.hidden=true;return;}
 if(!panel){panel=document.createElement('details');panel.id=id;panel.className='ringside-plan';const summary=document.createElement('summary');summary.className='section-h';summary.textContent='Objective and sequence progress';const body=document.createElement('div');panel.append(summary,body);anchor.insertAdjacentElement('afterend',panel);}
 panel.hidden=false;const key=JSON.stringify(rows);if(panel.dataset.key===key)return;panel.dataset.key=key;
 const body=panel.lastElementChild;
 body.replaceChildren(...rows.map(q=>{const row=document.createElement('p');const title=document.createElement('b');title.textContent=q.label+' — '+q.status;const detail=document.createElement('small');detail.textContent=' · '+q.detail;row.append(title,detail);return row;}));
}

 function controls(){
  const rules=$('tag-rules'),M0=session?.T?.M;if(rules&&M0){rules.hidden=!M0.o.stip;rules.textContent=(root.OfficeStips.name(M0.o.stip)||'')+(M0.o.stip==='falls'?' · Falls '+(M0.stipScore?.w||0)+'–'+(M0.stipScore?.f||0):'');}
  const s=session;if(!s||!s.commentary||!$('tag-roster'))return;const T=s.T;
  const M=root.OfficeMatch,crowd=Math.round(T.M.crowd);
  $('tag-clock').textContent=M.fmt(T.M.t)+' / '+M.fmt(T.M.len);
  $('tag-stars').textContent=T.M.qN?M.starText(M.liveStars(T.M)):'–';
  $('tag-crowd').textContent=crowd;$('tag-crowd-bar').style.width=crowd+'%';$('tag-crowd-bar').parentElement.setAttribute('aria-valuenow',crowd);
  $('tag-calls').textContent='●'.repeat(Math.max(0,T.M.calls))+'○'.repeat(Math.max(0,3-T.M.calls));
  $('tag-phase').textContent=s.settled?'Full time':T.M.decision?'Decision':root.OfficeMatch.phaseName(T.M);
  $('tag-pause').disabled=s.settled;$('tag-pause').textContent=s.paused?'Resume':'Pause';$('tag-pause').setAttribute('aria-pressed',String(s.paused));
  $('tag-end').disabled=s.settled||!!T.M.decision;
  const tagControl=E.tagControls(T);
  $('tag-now').disabled=s.settled||(!tagControl.canTag&&!tagControl.canHold);
  $('tag-now').textContent=tagControl.canHold?'Hold in ring':tagControl.requested?'Tag committed':'Call for a tag';
  $('tag-now').title=tagControl.canHold?'Withdraw the queued tag and switch off automatic tags':tagControl.tagStatus;
  $('tag-auto').checked=tagControl.auto;$('tag-auto').disabled=s.settled||!tagControl.canSetInterventions;
  $('tag-ask-interference').checked=tagControl.askInterference;$('tag-ask-interference').disabled=s.settled||!tagControl.canSetInterventions;
  $('tag-ask-rescue').checked=tagControl.askRescue;$('tag-ask-rescue').disabled=s.settled||!tagControl.canSetInterventions;
  $('tag-ask-counter').checked=tagControl.askCounter;$('tag-ask-counter').disabled=s.settled||!tagControl.canSetInterventions||['nodq','anywhere'].includes(T.M.o.stip);$('tag-ask-interference').parentElement.title=['nodq','anywhere'].includes(T.M.o.stip)?'Ask before legal apron interference':'Ask before a possible illegal apron shot';
  $('tag-request').textContent=tagControl.tagStatus;
  for(const b of document.querySelectorAll('[data-tag-call]')){
   const id=b.dataset.tagCall,pending=id==='big'&&!!T.M.bigSpotRequest||id==='sheet'&&!!T.M.tagLayoutReturn;
   b.disabled=s.settled||!E.canCall(T,id);b.classList.toggle('pending',pending);
   b.textContent=pending?(id==='big'?'Big spot queued':'Return requested'):M.CALLS[id].name;
  }
  const progress=E.layoutProgress(T),layout=$('tag-live-layout');
  if(layout){
   renderTagEvidence(layout,progress.evidenceRows,'tag-live-evidence');
   const key=JSON.stringify(progress);if(layout.dataset.key!==key){layout.dataset.key=key;
    layout.innerHTML='<header><b>Match layout</b><span>'+esc(progress.label)+'</span></header><div class="plan-strip"><div class="ps-track">'+[0,1,2].filter(l=>progress.beats.some(b=>b.lane===l)).map(l=>'<div class="ps-lane">'+progress.beats.filter(b=>b.lane===l).map(b=>'<div class="ps-beat s-'+b.state+' own-'+b.owner+'" style="left:'+b.start+'%;width:'+b.width+'%" title="'+esc(b.title+' · '+b.state)+'" aria-label="'+esc(b.title+' · '+b.state)+'"><b>'+esc(b.short)+'</b><span>'+esc(b.move)+'</span>'+(b.mark!=null?'<em class="ps-mark" style="left:'+b.mark+'%"></em>':'')+'</div>').join('')+'</div>').join('')+(progress.head!=null?'<i class="ps-head" style="left:'+progress.head+'%"></i>':'')+'</div></div><small>✓ Delivered · elapsed phases do not count as moves</small>'+(progress.objectiveDetail?'<p class="dim" data-tag-live-objective>'+esc(progress.objectiveDetail)+'</p>':'');
   }
  }
  const condition=E.liveCondition(T);
  $('tag-live-control').textContent=condition.controlText+(condition.pressureText?' · '+condition.pressureText:'');
  $('tag-hint').textContent=condition.callFeedback?.text||'Your calls go to the legal wrestler. They may not listen.';
  $('tag-roster').innerHTML=['w','f'].map(side=>'<section><h3>'+esc(T.sides[side].name)+'</h3>'+T.sides[side].members.map(id=>{const p=T.people[id],q=condition[side].members.find(w=>w.id===id),active=q.legal;return '<div class="tag-worker '+(active?'legal':'')+'">'+root.OfficePortraits.avatar({key:'wrestler:'+id,type:'wrestler',name:p.worker.name},null,'portrait')+'<div><b>'+esc(p.worker.short)+'</b><small>'+(active?'Legal':'On apron')+(q.injured?' · Injured'+(q.injuryPart?' ('+esc(q.injuryPart)+')':''):'')+' · Stamina '+q.stamina+' · Damage '+q.damage+'</small><meter min="0" max="100" value="'+p.stamina+'" aria-label="'+esc(p.worker.name)+' stamina"></meter></div></div>';}).join('')+'</section>').join('');
 }
 // The singles commentary archive: each line in its commentator's voice, and a
 // Key moments view that keeps only the big calls.
 const KEY=l=>l.big||['crowd','bad','alert','rating','you','result'].includes(l.kind);
 function renderLog(){
  if(!session||!$('tag-log'))return;const el=$('tag-log'),key=session.view==='key';
  const latest=session.T.log.at(-1),now=$('tag-caption');
  if(latest){
   const b=latest.who&&D.BOOTH?.[latest.who],signature=JSON.stringify(latest);
   if(now.dataset.line!==signature){
    now.dataset.line=signature;now.className='now '+esc(latest.kind||'')+(latest.big?' big':'')+(b?' v-'+esc(latest.who):'');
    now.innerHTML='<span class="t">'+esc(latest.t)+'</span>'+(b?.img?'<img class="spk-pf" src="'+esc(b.img)+'" alt="'+esc(b.name)+'" width="48" height="60">':'')+'<span class="tx">'+(b?'<small class="spk">'+esc(b.name)+'</small>':'')+esc(latest.text)+'</span>';
    if(latest.big)$('tag-announce').textContent=latest.text;
   }
  }
  const lines=session.T.log.slice(-101,-1).reverse().filter(l=>!key||KEY(l));
  el.innerHTML=lines.map(l=>{const b=l.who&&D.BOOTH?.[l.who];return '<li class="'+esc(l.kind||'')+(l.big?' big':'')+(b?' v-'+esc(l.who):'')+'"><span class="t">'+esc(l.t)+'</span><span>'+(b?'<b class="spk" title="'+esc(b.name)+', '+esc(b.role.toLowerCase())+'">'+esc(b.short)+'</b> ':'')+esc(l.text)+'</span></li>';}).join('')||
   (key?'<li class="commentary-empty">No key moments yet. The current call remains visible above.</li>':'');
  for(const b of document.querySelectorAll('[data-tag-view]'))b.setAttribute('aria-pressed',String(b.dataset.tagView===(session.view||'all')));
  el.scrollTop=0;
 }
 function decision(){
  const s=session,d=s?.T.M.decision;if(!d)return;clearTimeout(s.timer);
  controls();
  $('tag-decision').hidden=false;$('tag-decision').innerHTML='<h3>'+esc(d.title)+'</h3><p>'+esc(d.body)+'</p>'+d.options.map(o=>'<button class="btn tag-option" data-tag-choice="'+esc(o.id)+'"><b>'+esc(o.label)+'</b><small>'+esc(o.hint)+'</small></button>').join('');
  for(const b of document.querySelectorAll('[data-tag-choice]'))b.onclick=()=>{if(!E.resolve(s.T,b.dataset.tagChoice))return;$('tag-decision').replaceChildren();$('tag-decision').hidden=true;save();renderLog();controls();if(!s.paused)stepSoon(s,300);};
  document.querySelector('[data-tag-choice]')?.focus({preventScroll:true});
 }
 // The same consequence lines a singles result reports, read back from the history
 // entry after a reload so the box never invents or drops one.
 function tagPerformanceReport(report,parts){
  if(!report?.sides)return '';
  const rows=[['Legal tags','tags'],['Isolation endured','isolations'],['Cutoffs made','cutoffsMade'],['Hot tags','hotTags'],['Comebacks started','comebacks'],['Comebacks delivered','payoffs'],['Pressure retained on rotation','rotations'],['Double-team moves','tandems'],['Different combinations','distinctTandems'],['Trademark moves','trademarks'],['Partner saves','saves'],['Refused tags','refusals'],['Illegal interference','interference']];
  const {w,f}=report.sides,cell=(x)=>esc(String(x??0));
  const breakdown=(parts||report.parts||[]).filter(p=>p[2]!==0).map(([key,label,value])=>'<li>'+esc(label)+' <b>'+ (value>0?'+':'')+Number(value).toFixed(2)+'</b></li>').join('');
  const work=[w,f].map(s=>'<p><b>'+esc(s.name)+'</b> · '+s.workers.map(p=>esc(p.name)+' '+(p.seconds/60).toFixed(1)+' min legal').join(' / ')+(s.bothWorked?'':' · Limited participation by one partner')+'</p>').join('');
  return '<section class="tag-called-report"><h4>Team performance</h4>'+work+'<table class="grid"><thead><tr><th scope="col">Witnessed action</th><th scope="col">'+esc(w.name)+'</th><th scope="col">'+esc(f.name)+'</th></tr></thead><tbody>'+rows.filter(([,k])=>w[k]||f[k]).map(([label,k])=>'<tr><td>'+esc(label)+'</td><td>'+cell(w[k])+'</td><td>'+cell(f[k])+'</td></tr>').join('')+'</tbody></table><h4>Rating breakdown</h4><p>Tag construction: '+(report.score>0?'+':'')+Number(report.score).toFixed(2)+' before quarter-star rounding and outcome caps.</p>'+(breakdown?'<ul>'+breakdown+'</ul>':'<p>No additional construction credit earned.</p>')+'</section>';
 }
 function calledSpotReport(calls){
  if(!calls?.length)return '';
  return '<section class="tag-called-report"><h4>Called spots · '+calls.filter(x=>x.delivered).length+' of '+calls.length+' delivered</h4><ul>'+calls.map(x=>'<li><b>'+esc(E.CALL_WINDOWS[x.slot].label)+'</b> · '+esc(x.label)+' — '+(x.delivered?'Landed at '+esc(root.OfficeMatch.fmt(x.delivered.t)):'Not delivered')+'</li>').join('')+'</ul></section>';
 }
 function sequenceResults(rows){
  if(!rows?.length)return '';
  return '<section class="tag-called-report"><h4>Linked sequences</h4><ul>'+rows.map(q=>'<li><b>'+esc(q.label)+'</b> · '+esc(q.moves.join(' → '))+' — '+esc(q.status==='delivered'?'Delivered':q.best+'/'+q.total+' steps witnessed · '+q.reason)+(q.from?' · '+esc((G.W(q.from)?.short||q.from)+' → '+(G.W(q.to)?.short||q.to)):'')+(q.attempts!=null?' · '+esc(q.attempts+' attempt'+(q.attempts===1?'':'s')+(q.retries?' ('+q.retries+' retries)':'')):'')+'</li>').join('')+'</ul></section>';
 }
 function finishAgreementReport(a){
  if(!a)return '';
  const label=id=>root.OfficeRoom?.ROUTE_NAME?.[id]||id||'No finish';
  return '<p class="tt-read"><b>Agreed finish:</b> '+esc(label(a.planned))+' — '+(a.delivered?'Delivered':a.routeDelivered&&(a.workerDelivered===false||a.opponentDelivered===false)?'Method delivered · different legal pairing':'Not delivered · Actual: '+esc(label(a.actual)))+'</p>';
 }
 function planNote(){
  const f=session?.T?.final;if(!f)return '';
  const calls=(f.tagLayout?'<p class="tt-read">Planned tag layout: <b>'+esc(E.LAYOUTS[E.cleanLayout(f.tagLayout)].name)+'</b></p>':'')+finishAgreementReport(f.finishAgreement)+calledSpotReport(f.calledSpots)+sequenceResults(f.sequences);
  if(!f.finisherPlanned)return calls;
  const name=G.W(f.finisherPlanned)?.short||f.finisherPlanned,won=f.winnerSide==='w';
  return '<p class="tt-read">'+(f.finisherDelivered?'As agreed, '+esc(name)+(won?' scored the winning fall.':' took the fall.'):'The plan was for '+esc(name)+(won?' to score the fall':' to take the fall')+', but the finish came another way.')+'</p>'+calls;
 }
 function consequences(settled){
  const lines=settled.consequences||G.S.history.find(h=>h.cid===settled.result?.id)?.notes?.map(text=>({text,tone:0}))||[];
  return lines.length?'<ul class="tag-consequences">'+lines.map(l=>'<li class="'+(l.tone>0?'up':l.tone<0?'down':'')+'">'+esc(l.text)+'</li>').join('')+'</ul>':'';
 }
 // Full time, after the broadcast or the commentary: the result, then the after-bell call.
 function complete(){
  const s=session;if(!s||s.settled)return;
  try{settle(s);showResult(s);}
  catch(error){s.paused=true;const el=$('tag-decision')||$('tag-result');if(el){el.hidden=false;el.innerHTML='<p role="alert">'+esc(error.message)+' The result has not been paid. Return to the tag screen and reopen the match to retry.</p>';}controls();}
 }
 function showResult(s){
  const settled=s.settledOut,r=settled.result,report=B.results(G.S).find(x=>x.id===s.id)?.analysis||E.report(s.T);
  clearTimeout(s.timer);release(s);
  nightPage('<div class="strip"><b>'+esc(s.T.M.p.name)+' · Full time</b><span>'+esc(r.aName)+' v '+esc(r.bName)+'</span>'+matchCount(s.id)+'</div><div id="tag-result" class="beta-result-body"></div><div class="tv-foot"><span class="dim" role="status">'+(G.saveStatus().ok?'Result saved':'Save failed — export your career before closing this page.')+'</span><button class="btn go" id="tag-after">After the bell</button></div>','tag-night-result');
  const body=$('tag-result');body.innerHTML=root.OfficeBetaResults.render(report);root.OfficeBetaResults.wire(body);
  const effects=body.querySelector('#bvCareerEffects'),lines=settled.consequences?.map(l=>l.text||l)||s.consequences||[];
  effects.innerHTML='<h3 class="tbar">Career consequences</h3><ul class="bv-report-list"><li>Team purse paid: '+money(r.purse)+'</li>'+(r.titleChanged?'<li>New tag champions</li>':'')+lines.map(l=>'<li>'+esc(l)+'</li>').join('')+'</ul>';
  effects.classList.add('win');effects.hidden=false;
  $('tag-after').onclick=()=>renderAfter(s.id);
  root.OfficeUI?.refreshChrome?.();
 }
 function fixtures(s,future=false){
  const now=(s.season-1)*16+s.week,rows=(s.tagBookings?.fixtures||[]).filter(c=>c.status==='signed'&&(future?c.week>now:c.week===now));
  return rows.length?'<section class="tt-dates"><h3>Signed tag matches</h3>'+rows.map(c=>'<article class="tt-date"><b>'+esc(c.aName)+' v '+esc(c.bName)+'</b><span>'+period(c.week)+' · '+esc(D.PROMOS.find(p=>p.id===c.pid).name)+' · '+money(c.purse)+' for the team</span><button class="btn" data-go="tagteams">Review tag booking</button></article>').join('')+'</section>':'';
 }
 // Extra sections for the ordinary match report. Use the retained team
 // result, not today's partnership or the last legal pair's profile.
 function historyReport(s,r,h,face=()=> ''){
  const members=h?.members||{w:r?.aMembers||[],f:r?.bMembers||[]},scorer=r?.scorer||h?.scorer,loser=r?.loser||h?.loser;
  const who=id=>C.worker(s,id)||{id,name:id};
  const team=(side,name)=>'<section><h3 class="section-h">'+esc(name)+'</h3>'+((members[side]||[]).map(id=>{
   const w=who(id),p=r?.condition?.[id],role=[id===scorer?'Scored the fall':null,id===loser?'Took the fall':null].filter(Boolean).join(' · ');
   return '<div class="tag-history-person" data-report-worker="'+esc(id)+'">'+face('wrestler',id,w.name)+'<div><b>'+esc(w.name)+'</b>'+(role?'<small>'+esc(role)+'</small>':'')+(p?'<small>'+esc((p.activeSeconds/60).toFixed(1))+' min legal · Stamina '+esc(p.stamina)+' · Fatigue +'+esc(p.fatigueGain)+(p.injury?' · Injured':'')+'</small>':'<small>Detailed condition not retained.</small>')+'</div></div>';
  }).join(''))+'</section>';
  const after=h?.after,story=root.OfficeTagAfter?.storyOf(s,h);
  const rules=r?.stip||h?.stip,score=r?.fallScore||h?.fallScore,ledger=r?.fallLedger||h?.fallLedger,location=r?.finishLocation||h?.finishLocation;
  const rulesReport=rules?'<h3 class="section-h">'+esc(root.OfficeStips.name(rules))+'</h3>'+(score?'<p>Falls: '+esc(score.w)+'–'+esc(score.f)+'</p><ul>'+ (ledger||[]).map(f=>'<li>'+esc(C.worker(s,f.scorer)?.name||f.scorer||f.side)+' scored on '+esc(C.worker(s,f.loser)?.name||f.loser||'opponent')+' · '+esc(f.method)+' · '+esc(f.score.w)+'–'+esc(f.score.f)+'</li>').join('')+'</ul>':'')+(location?'<p>Finish location: '+esc(location)+'</p>':''):'';
  const prog=h?.tagProgramme||r?.tagProgramme,programme=prog?'<h3 class="section-h">Programme chapter '+(prog.step+1)+'/'+prog.total+'</h3><p>'+esc(prog.note||'Signed programme match.')+'</p>':'';
  const aftermath=after?.terminal===true?'<h3 class="section-h">After the bell</h3>'+(story?'<p>'+esc(story.text)+'</p>':'<p class="dim">The scene ended without a further public story.</p>')+(after.effects?.length?'<ul class="cons">'+after.effects.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'')+(after.log?.length?'<details data-after-history><summary>Full post-match scene</summary><ul>'+after.log.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></details>':''):story?'<h3 class="section-h">After the bell</h3><p>'+esc(story.text)+'</p>':'';
  if(r?.analysis&&root.OfficeBetaResults)return '<section class="tag-history-detail" aria-label="Tag match details"><div data-archived-tag-analysis>'+root.OfficeBetaResults.render(r.analysis)+'</div>'+programme+aftermath+'</section>';
  return '<section class="tag-history-detail" aria-label="Tag match details"><div class="tag-history-teams">'+team('w',r?.aName||h?.name||'Your team')+team('f',r?.bName||h?.foe||'Opposing team')+'</div>'+
   (r?.tagLayout?'<p><b>Planned layout:</b> '+esc(E.LAYOUTS[E.cleanLayout(r.tagLayout)].name)+'</p>':'')+
   (r?.winner?'<p><b>Winner:</b> '+esc(r.winner===r.a?r.aName:r.bName)+' · '+esc(r.finish)+(r.titleChanged?' · New champions':'')+'</p>':'')+
   (r?.layoutObjectives?.length?'<h3 class="section-h">Match psychology</h3><ul data-tag-history-objectives>'+r.layoutObjectives.map(x=>'<li><b>'+esc(x.label)+'</b> · '+esc(x.status)+'<br><small>'+esc(x.explanation?.text||'')+'</small></li>').join('')+'</ul>':'')+
   (r?finishAgreementReport(r.finishAgreement)+calledSpotReport(r.calledSpots)+sequenceResults(r.sequences)+tagPerformanceReport(r.performance,r.starParts):'<p class="dim">The detailed team-performance record is no longer retained.</p>')+
   rulesReport+programme+aftermath+'</section>';
 }
 // A tag offer in the shared Offers screen: the same row, phone card and detail
 // panel as a singles offer, naming the two teams instead of two wrestlers.
 const promoName=pid=>D.PROMOS.find(p=>p.id===pid)?.name||pid;
 const names=(s,ids)=>ids.map(id=>esc(C.worker(s,id)?.name||id)).join(' &amp; ');
 const fee=(s,o)=>money(G.purse(o,null));
 const when=(o,now)=>o.eventAbs===now?'This week':o.expiresAbs>now?'Reply by '+period(o.expiresAbs):'';
 function offerRow(s,o,selected,bookable){
  const now=G.abs(),p=G.P(o.pid);
  return '<tr class="pick'+(bookable?'':' unbookable')+'" data-selo="'+esc(o.id)+'" data-selected="'+selected+'"><td><button class="row-pick" data-selo="'+esc(o.id)+'" aria-pressed="'+selected+'" aria-label="Review '+esc(p.name)+' tag offer">'+period(o.eventAbs)+'<br><span class="dim">'+when(o,now)+'</span></button></td>'+
   '<td class="wrap"><b>'+esc(p.name)+'</b> <span class="tag">Tag</span>'+(o.tag?' <span class="tag hot">'+esc(o.tag)+'</span>':'')+'</td>'+
   '<td class="wrap offer-match"><b>'+esc(o.aName)+'</b>'+(bookable?'':'<br><span class="dim">Both partners must be free on the date.</span>')+'<br><span class="vs-line">v '+esc(o.bName)+'</span></td>'+
   '<td>'+(o.tagProgramme?.beats?o.tagProgramme.beats.length+' matches<br>Programme':esc(D.SLOTS[o.slot]?.name||o.slot)+'<br>'+esc(D.FINISHES[o.finish]?.name||o.finish))+'</td><td class="n">'+(bookable?fee(s,o):'<span class="dim">–</span>')+'</td></tr>';
 }
 function offerCard(s,o,bookable){
  const now=G.abs();
  return '<article class="phone-card'+(bookable?'':' unbookable')+'"><span class="phone-card-line"><b>'+esc(promoName(o.pid))+' · Tag</b><span>'+(o.eventAbs===now?'This week':period(o.eventAbs))+'</span></span>'+
   '<span>'+esc(o.aName)+' v '+esc(o.bName)+' · '+esc(D.SLOTS[o.slot]?.name||o.slot)+'</span><span class="phone-card-line"><small>'+(o.tagProgramme?.beats?o.tagProgramme.beats.length+' matches · total fee':esc(D.FINISHES[o.finish]?.name||o.finish))+'</small><b>'+(bookable?fee(s,o):'Unavailable')+'</b></span>'+
   '<div class="record-actions"><button class="btn sm" data-selo="'+esc(o.id)+'">Review offer</button></div></article>';
 }
 function offerDetail(s,o,face,bookable){
  const now=G.abs(),p=G.P(o.pid),b=C.belt(o.pid),P=root.OfficeUI.promoPresentation;
  const prog=o.tagProgramme?.beats?o.tagProgramme:null;
  const dates=prog?B.programmeAvailability(s,o):[];
  const schedule=prog?'<section aria-label="Tag programme dates" class="tt-programme"><h3 class="section-h">'+esc({grudge:'Grudge programme',title:'Championship programme',rematch:'Rematch programme'}[prog.type])+'</h3><p>Sign every chapter together. All four wrestlers must be available on every date. Withdrawing cancels the remaining dates.</p><ul class="notes">'+prog.beats.map((beat,i)=>'<li data-programme-date="'+beat.week+'"><b>'+period(beat.week)+' · '+esc(D.SLOTS[beat.slot].name)+' · '+beat.minutes+' min</b><br>'+esc(D.FINISHES[beat.finish].name)+(beat.title?' · Championship':beat.blowoff?' · Blow-off':'')+(beat.stip?' · '+esc(root.OfficeStips.name(beat.stip)):'')+' · '+money(B.teamFee(s,{...o,...beat,tagProgramme:null}))+'<br><span class="'+(dates[i].teams.every(t=>t.ready)?'good':'bad')+'">'+(dates[i].teams.every(t=>t.ready)?'All four available':esc(dates[i].teams.flatMap(t=>t.members.filter(w=>w.reasons.length).map(w=>w.name+': '+w.reasons.join('; '))).join(' · ')||'Team unavailable'))+'</span></li>').join('')+'</ul></section>':'';
  const readiness=B.offerAvailability(s,o),availability='<section class="tt-offer-availability"><h3 class="section-h">Availability on the show date</h3>'+readiness.map(t=>'<div><b><button class="row-pick tt-team-link" data-go="tagteams" data-id="'+esc(t.id)+'">'+esc(t.name)+'</button></b><p class="'+(t.ready?'good':'bad')+'" data-team-availability="'+esc(t.id)+'">'+(t.ready?'Both partners available':esc(t.reason||'Team unavailable'))+'</p><ul class="cons">'+t.members.map(w=>'<li>'+P.recordLink('w',w.id,w.name)+' · <span class="'+(w.reasons.length?'bad':'dim')+'">'+esc(w.reasons.join('; ')||'Available')+'</span></li>').join('')+'</ul></div>').join('')+'</section>';
  const fit=B.offerFit(s,o);
  const fitSide=(workers,label)=>'<div><h4 class="section-h">'+esc(label)+'</h4>'+workers.map(w=>'<div data-fit-worker="'+esc(w.id)+'"><b>'+P.recordLink('w',w.id,w.name)+'</b>'+(w.style?' <span class="dim">'+esc(w.style)+'</span>':'')+'<ul class="notes">'+(w.notes.length?w.notes.map(n=>'<li data-fit-kind="'+esc(n.kind)+'" class="'+esc(n.tone)+'">'+esc(n.text)+'</li>').join(''):'<li class="dim">No specific booking concerns identified.</li>')+'</ul></div>').join('')+'</div>';
  const fitPanel=fit?'<section class="tt-offer-fit" aria-label="Booking suitability"><h3 class="section-h">Booking suitability</h3><p>Promoter preference: <b>'+esc(fit.preference)+'</b></p>'+
   (fit.ladder?'<p>Tag ladder: '+esc(o.aName)+' #'+fit.ladder.position+' · '+esc(D.SLOTS[fit.ladder.slot]?.name||fit.ladder.slot)+(fit.rivalLadder?' · Opponents #'+fit.rivalLadder.position:'')+'. Offered billing: '+esc(D.SLOTS[o.slot]?.name||o.slot)+'.</p>':'')+
   (fit.feudHeat?'<p class="good">Active team rivalry: heat '+fit.feudHeat+'.</p>':'')+
   fitSide(fit.own,'Your wrestlers')+fitSide(fit.rival,'Opponents')+
   '<p class="dim">Team fee: each partner’s full individual fee basis, rounded together. Both wrestlers commit the show date. Local draw is individual; tag ladder rank is shown separately.</p></section>':'';
  const own=B.profile(s,o.a),rival=B.profile(s,o.b);
  const identity=(team,label)=>team?.tactics?'<dt>'+label+'</dt><dd>'+esc(team.tactics.name)+(team.tactics.signature?' · '+esc(team.tactics.signature.move):'')+'</dd>':'';
  const side=(ids,name)=>'<div class="side"><div class="row" style="gap:6px;flex-wrap:nowrap">'+ids.map(id=>{const w=C.worker(s,id);return w?face('wrestler',w.id,w.name,'portrait'):'';}).join('')+'</div><b>'+esc(name)+'</b><span class="dim">'+ids.map(id=>P.recordLink('w',id,C.worker(s,id)?.name||id)).join(' &amp; ')+'</span></div>';
  return '<div class="row" style="flex-wrap:nowrap;gap:12px">'+face('booker',p.id,p.voice,'portrait')+'<div><div style="font:30px/.9 var(--jersey);color:var(--blood)">'+esc(p.name)+'</div><div class="dim">'+esc(p.desc)+', '+esc(p.venue)+'. Booker '+esc(p.voice)+'. Tag team offer.</div><div style="font-size:14px">Trust '+P.bar(p.trust,p.trust<30?'danger':p.trust>=65?'':'warn')+' '+p.trust+'</div></div></div>'+
   '<div class="well matchup" style="margin-top:10px">'+side(o.aMembers,o.aName)+'<div class="vs">v</div>'+side(o.bMembers,o.bName)+'</div>'+
   (o.afterMatch?'<p class="tt-read">'+esc(p.voice)+' has found a date after '+esc(o.afterSpeaker?(G.W(o.afterSpeaker)?.name||o.aName):o.aName)+(o.afterChallenge==='micTitle'?' called out the tag champions.':o.afterChallenge?' issued a public challenge.':' asked for the rematch on the microphone.')+'</p>':'')+
   (o.title&&b?'<div class="title-line"><span class="belt-badge"><img class="belt-img" src="'+esc(b.img)+'" alt="" loading="lazy"><span>'+esc(b.name)+'</span></span><small>'+(o.tag==='Title defence'?'Your team defends the belts.':'A shot at the champions.')+' The promoter has already decided the result.</small></div>':'')+
   '<dl class="kv"><dt>Show</dt><dd>'+period(o.eventAbs)+'</dd><dt>Slot</dt><dd>'+esc(D.SLOTS[o.slot]?.name||o.slot)+', '+o.minutes+' minutes</dd><dt>Finish</dt><dd>'+esc(D.FINISHES[o.finish]?.name||o.finish)+'</dd>'+(o.stip?'<dt>Stipulation</dt><dd>'+esc(root.OfficeStips.name(o.stip))+'</dd>':'')+'<dt>Reply by</dt><dd>'+(o.expiresAbs<=now?'This week <span class="neg-deadline-tag">Final week · expires on Continue</span>':period(o.expiresAbs))+'</dd>'+identity(own,'Your team style')+'</dl>'+schedule+availability+fitPanel+(root.OfficeTagTeamsUI?.scoutPanel(s,o.b,o.a,{compact:true})||'')+
   (bookable&&!prog?'<div class="row" style="margin-top:8px"><button class="btn" data-talkopen="'+esc(o.id)+'" '+((!o.talk||o.talk.step==='start')&&s.focus<1?'disabled':'')+'>'+(o.talk?.step==='done'?'Review the discussion':o.talk&&o.talk.step!=='start'?'Resume the discussion':'Speak with '+esc(p.voice))+'</button><span class="dim" style="font-size:13px">'+(o.talk?.step==='done'?esc(o.talk.detail||''):'Negotiate the team fee, a protected finish or a better slot. Uses one meeting.')+'</span></div>':'')+
   (bookable?'<div class="row" style="justify-content:space-between;margin-top:10px"><span class="purse">'+fee(s,o)+' <small class="dim">'+(prog?'total for all dates':'for the team')+'</small></span><button class="btn go" style="min-height:44px;min-width:170px" data-book="'+esc(o.id)+'">'+(prog?'Sign all '+prog.beats.length+' dates':'Sign for '+esc(o.aName))+'</button></div>'
    :'<p class="bad" style="margin-top:10px">'+esc(o.aName)+' cannot take this date: both partners and both opponents must be free.</p>');
 }
 root.OfficeTagMatchUI={mount,dispose,resumeId,dismissSummary,bookingPanel,programmePanel,offerRow,offerCard,offerDetail,fixtures,historyReport};
 if(typeof document==='undefined')return;
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-tag-book],[data-tag-cancel]');if(!b)return;
  const fixture=G.S.tagBookings?.fixtures.find(c=>c.id===b.dataset.tagCancel);
  if(fixture?.tagProgramme&&!root.confirm('Withdraw all remaining programme dates? Promoter trust −15.'))return;
  const result=b.dataset.tagBook?B.book(G.S,b.dataset.tagBook):B.cancel(G.S,b.dataset.tagCancel);
  const team=b.closest('[data-team-inspector]')?.dataset.teamInspector;root.OfficeUI.go('tagteams',team||null);for(const out of document.querySelectorAll('[data-team-feedback]'))out.textContent=result.error||(b.dataset.tagBook?(result.bookings?'All '+result.bookings.length+' programme dates signed.':'Tag match signed for '+period(result.booking.week)+'. All four wrestlers are reserved.'):'Booking cancelled. Promoter trust −'+(result.trustCost||6)+'.');
 });
 document.addEventListener('visibilitychange',()=>{if(!session)return;if(document.hidden)save();else if(session.commentary&&!session.paused)stepSoon(session,200);});
 root.addEventListener('pagehide',()=>{if(session&&!session.settled)save();});
})(typeof window!=='undefined'?window:globalThis);
