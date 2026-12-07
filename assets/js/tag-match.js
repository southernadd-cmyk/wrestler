/* Four persistent wrestlers around the production singles action graph.
   Only the legal pair enters that graph. A tag is an explicit corner approach
   and witnessed contact; health belongs to a wrestler, never to a team slot. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const E=root.OfficeMatch,Graph=E.GRAPH;
 const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const clamp=(n,a=0,b=100)=>Math.max(a,Math.min(b,n));
 const other=s=>s==='w'?'f':'w';
 const PERSONAL_GRAPH=['damage','targets','selling','pacedRest','pacedBrawl','pacedOutlast','signatures'];
 const legal=(T,side)=>T.people[T.legal[side]];
 const partner=(T,side)=>T.people[T.sides[side].members.find(id=>id!==T.legal[side])];
 // Team moments are decided from the bout's own seed and the event count, never the
 // engine's random stream, so singles-engine sequences and save/resume stay exact.
 function roll(T,key){let h=2166136261;for(const c of String(T.M.o.seed)+'|'+T.serial+'|'+key){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;}
 // The colour commentator on the moments only a tag match has. Words only: chosen by
 // a hashed roll, so they never change the match. {A} is the tagger or saver, {B} the
 // partner coming in or saved, {D} the opponent.
 // A separate stateless commentary namespace never consumes match RNG.
 function words(T,key,choices){
  // No mutable narration counters: the saved log is sufficient to prefer
  // unused wording, and the hashed roll never touches the engine RNG.
  const recent=(T.log||[]).slice(-100).map(l=>l.text),unused=choices.filter(x=>!recent.includes(x));
  const pool=unused.length?unused:choices;
  return pool[Math.floor(roll(T,'words:'+key)*pool.length)];
 }
 function tagWords(T,key,choices,names){
  return words(T,key,choices.map(line=>line.replace(/\{(\w)\}/g,(_,k)=>names[k]||'')));
 }
 const TAG_CALL={
  ordinary:['{A} reaches the corner. Contact! {B} is legal; {A} steps onto the apron.','{A} gets the hand to {B}. The referee sees it; {B} is now legal.','A clean exchange from {A} to {B}. {A} leaves the ring.','There is the tag from {A}. {B} takes over as the legal wrestler.','{A} makes it to {B} and gets the tag. It is {B} in the ring now.','{A} and {B} make contact at the corner. The legal wrestler is {B}.'],
  tandem:['{A} tags {B}. Both are in the ring for the exchange.','Legal tag from {A} to {B}; {A} stays in for the combination.','{B} is legal after the tag from {A}, and the two partners work together.'],
  hot:['Hot tag! {A} finally reaches {B}. {B} is legal, and the crowd are on their feet.','Hot tag! After all that pressure, {A} gets the hand to {B}.','Hot tag! {A} makes it across to {B} at last; {B} is legal.','Hot tag! {B} gets the tag from {A}. That is the escape they have been waiting for.'],
  approach:['{A} creates some space and heads for {B} in the tag corner.','{A} turns towards the corner where {B} is waiting.','There is room for {A} to try for {B} now.','{A} moves towards {B} and the tag corner.'],
  hope:['{A} has found a sliver of space! {B} is reaching for the tag.','{A} has a chance to get out! {B} reaches from the apron.','The route to {B} has opened up for {A}!','{A} tries to make that distance to {B}. This could be the escape.'],
  cutoff:['{D} steps across the escape route and cuts {A} off before the tag!','{D} shuts the door on {A}! No contact with {B}.','{A} gets close, but {D} intercepts the escape before the hand can reach {B}.','{D} gets between {A} and {B}. The tag is cut off!'],
  refusal:['{A} reaches for the tag. {B} turns away from the hand!','{A} offers the hand, but {B} refuses the tag!','{B} will not take the tag from {A}. {A} is still legal!'],
  save:['{A} storms in and breaks up the count!','{A} gets in to break the cover on {B}!','The count is broken by {A}! {B} survives the cover.','{A} is in there just in time to stop the pin on {B}!']
 };
 function tagCall(T,key,names){return tagWords(T,'call:'+key,TAG_CALL[key],names);}
 const VIC_TAG={
  hot:['That corner has looked a mile away for {A}. Not any more.','{B} has been waiting for that. Look at the face on them.','That is how long {A} was in there on their own. Now somebody pays for it.','You can work someone over for minutes. You cannot stop the tag forever.','Fresh legs against tired ones. I know which I would rather have.'],
  hotSpent:['At last, {A} gets a rest. But {B} has no fresh burst of energy to offer.','They made the tag, and that matters. It does not mean {B} can turn the whole match around.','The escape is earned. Now {B} still has work to do.'],
  double:['The timing has to be right or you get in each other’s way.','You need two people to agree on the landing, not just the move.','Two on one, and the referee is still counting to five. Of course he is.','That is what you practise in an empty building on a Tuesday.','{D} never saw the second one coming.'],
  save:['You can be the best wrestler in the building and still need somebody on the apron.','{A} has just bought the team another chance.','That is what a partner is for.','Without {A} on that apron, we are talking about a different result.','{A} broke that count up like it was their own shoulders down.'],
  cheap:['There is a reason you keep one eye on the apron.','{D} has got two people to worry about, and only one of them is legal.','I did not see a thing. Neither did the referee.','Through the ropes, behind the referee’s back. Textbook.','{A} has been doing that since before the referee was born.'],
  credit:['Give {A} some credit: they broke up a count earlier in the match.','{B} gets the decision, but {A} kept this team in the match with that save.']
 };
 function vic(T,kind,names){
  const line=tagWords(T,'vic:'+kind,VIC_TAG[kind],names);
  return {t:E.fmt(T.M.t),kind:'story',who:'colour',textureId:'tag-vic-'+kind,text:line};
 }
 // A pair who work well together find each other a little more often: at most ±0.1
 // (double-teams) or ±0.125 (saves) on the chance, never a different kind of match.
 const chemEdge=(T,side,per)=>((T.chem?.[side]??50)-50)/per;
 function cheer(T,n){const M=T.M;M.crowd=clamp((M.crowd||0)+n);M.crowdPeak=Math.max(M.crowdPeak||0,M.crowd);}
 function warn(p){p.warnings=(p.warnings||0)+1;}
 // The eight authored combinations share their existing animation IDs, but
 // have distinct tactical payoffs. A team learns them from witnessed bouts.
 const TANDEM={
  Technical:['a perfectly timed double suplex','a double hip toss that lands in unison'],
  Brawl:['a double clothesline that turns the opponent inside out','stereo forearms that drop the opponent in the corner'],
  Spectacle:['a double dropkick','a springboard-assisted cutter'],
  Story:['a double shoulder block','a double-team neckbreaker']
 };

 const TACTICS={
  'Technical|Technical':{name:'Mat specialists',rhythm:'quick',focus:'Technical',pressure:1,tandem:.04,cutoff:.02},
  'Brawl|Brawl':{name:'Power tandem',rhythm:'normal',focus:'Brawl',pressure:1.5,tandem:.05,cutoff:.04},
  'Spectacle|Spectacle':{name:'High-tempo flyers',rhythm:'quick',focus:'Spectacle',pressure:0,tandem:.07,cutoff:0},
  'Story|Story':{name:'Ring generals',rhythm:'long',focus:'Story',pressure:1,tandem:.04,cutoff:.04},
  'Brawl|Technical':{name:'Catch and strike',rhythm:'quick',focus:'Technical',pressure:1.5,tandem:.04,cutoff:.03},
  'Spectacle|Technical':{name:'Technical pace',rhythm:'quick',focus:'Spectacle',pressure:.5,tandem:.05,cutoff:0},
  'Story|Technical':{name:'Calculated control',rhythm:'normal',focus:'Technical',pressure:1.5,tandem:.03,cutoff:.04},
  'Brawl|Spectacle':{name:'Power and pace',rhythm:'quick',focus:'Brawl',pressure:.5,tandem:.05,cutoff:.01},
  'Brawl|Story':{name:'Corner enforcers',rhythm:'normal',focus:'Brawl',pressure:2,tandem:.03,cutoff:.05},
  'Spectacle|Story':{name:'Crowd-builders',rhythm:'normal',focus:'Spectacle',pressure:0,tandem:.06,cutoff:0}
 };
 const TANDEM_EFFECT={Technical:{stamina:4,damage:2,crowd:2,cost:2},Brawl:{stamina:8,damage:1,crowd:3,cost:2},
  Spectacle:{stamina:5,damage:1,crowd:5,cost:3},Story:{stamina:6,damage:1,crowd:3,cost:2}};
 function tandemOptions(members){
  const styles=new Set(['Story',...members.map(w=>w.style)]);
  return Object.entries(TANDEM).filter(([style])=>styles.has(style)).flatMap(([style,moves])=>moves.map((move,i)=>{
   const effect=TANDEM_EFFECT[style];
   return {key:'team:'+style+':'+i,actor:null,style,move,label:'Both · '+move.replace(/^a /,''),effect:{...effect},
    detail:'On a legal tag · opponent stamina −'+effect.stamina+' · damage +'+effect.damage+' · referee warning possible'};
  }));
 }
 // A stable description of BOTH partners, independent of starter order.
 // Familiarity comes only from completed matches, not assigned at formation.
 function teamIdentity(members,learned=null){
  const styles=members.map(w=>TANDEM[w.style]?w.style:'Story').sort().join('|');
  const tactic=TACTICS[styles]||TACTICS['Story|Story'],options=tandemOptions(members);
  const signature=options.find(x=>x.key===learned?.signature)||null;
  return {...tactic,signature:signature?{key:signature.key,move:signature.move,bouts:Math.max(0,Number(learned?.moves?.[signature.key])||0)}:null};
 }
 function tandemLegal(T,side,option,p,q,opp){
  const effect=option.effect;
  if(p.stamina<15+effect.cost||q.stamina<25+effect.cost)return false;
  const a=Graph.fighter(p.worker),b=Graph.fighter(q.worker),d=Graph.fighter(opp.worker);
  if(option.style==='Spectacle'&&(b.kg>=110||option.move.includes('dropkick')&&a.kg>=110))return false;
  if(option.move.includes('suplex')&&d.kg>a.kg+b.kg+10)return false;
  return true;
 }
 function selectTandem(T,side,p,q,opp,call){
  let all=tandemOptions([p.worker,q.worker]).filter(x=>tandemLegal(T,side,x,p,q,opp));
  const requested=call&&all.find(x=>x.key===call.key);if(requested)return requested;
  // New closing combination: use a different legal move when the tape
  // contains an earlier tandem, but never replace an explicit called spot.
  if(side==='w'&&T.M.o.tagPlan?.objectiveVersion===2&&layoutPhase(T)===2&&T.layout==='tandem'&&T.M.o.tagPlan.objectives?.[2]==='tandem:new_combo'){
   const earlier=(T.events||[]).filter(e=>e.id==='double_team'&&e.side==='w'&&e.moveKey);
   if(earlier.length&&!earlier.some(e=>e.t/T.M.len>=.66&&earlier.some(q=>q.seq<e.seq&&q.moveKey!==e.moveKey))){
    const first=earlier[0],different=all.filter(x=>x.key!==first.moveKey);
    if(different.length)all=different;
   }
  }
  // A called but impossible combination remains undelivered, not a
  // substituted move credited to the original call.
  const identity=T.tactics?.[side],signature=identity?.signature?.key;
  const recent=T.events.filter(e=>e.id==='double_team'&&e.side===side).slice(-2);
  const tape=TP13D_TUNING?T.events.filter(e=>e.id==='double_team'&&e.side===side):[];
  const choices=all.map(x=>{
   const uses=tape.filter(e=>e.moveKey===x.key).length;
   const trademark=x.key===signature;
   // Keep the first established trademark prominent; subsequent uses
   // compete with other legal moves across the whole bout, not just two tags.
   const weight=(x.style===(identity?.focus||q.worker.style)?3:1)*(trademark?3:1)*(recent.some(e=>e.move===x.move)?.25:1);
   return [x,weight*(TP13D_TUNING&&uses?(trademark&&uses===1?.65:uses>=2?.12:.35):1)];
  });
  let r=roll(T,'move:'+side)*choices.reduce((n,x)=>n+x[1],0);
  for(const [x,w] of choices){r-=w;if(r<0)return x;}
  return choices.at(-1)?.[0]||null;
 }

 // Three independent calls, each with a broad timing window. The move must
 // actually be witnessed with the named wrestler legal; missing calls are OK.
 // A layout is a tag-specific story layered on the existing singles move
 // legality and pace. It describes opportunities, not predetermined hits.
 const LAYOUTS={
  balanced:{name:'Open tag match',description:'Let both teams work naturally.',beats:['Establish both teams','Trade control','Build to the booked finish']},
  comeback:{name:'Classic hot tag',description:'Our starter sells isolation; their partner seeks a late rescue.',beats:['Show our starter','Build sympathy and denied tags','Seek the fresh partner’s comeback']},
  isolate:{name:'Cut off the ring',description:'Our team controls the opposing corner and rotates to keep pressure on.',beats:['Establish control','Keep the opponent away from their partner','Maintain pressure into the finish']},
  sprint:{name:'Quick-fire exchange',description:'Both teams seek regular exchanges and short, energetic stints.',beats:['Bring both partners in early','Keep the exchanges moving','Fresh legal wrestlers build to the finish']},
  tandem:{name:'Double-team showcase',description:'Create legal tag opportunities for coordinated combinations.',beats:['Show the partnership','Set up tandem offence','Seek a trademark or final combination']},
  struggle:{name:'Desperate survival',description:'Our team fights to stay in the match, looking for escapes and timely saves.',beats:['Test the starter','Survive pressure and seek rescue','Fight back without changing the booked result']}
 };
 const OBJECTIVE_LABELS={"balanced":["Both teams exchange legal tags","Both teams land offensive moves","Both teams land offence in the closing stretch"],"comeback":["Our starter lands offence","Our team endures isolation or a cutoff","Earn a hot tag or a witnessed comeback hit"],"isolate":["Isolate an opponent","Rotate while maintaining opponent isolation, or cut off their tag","Maintain pressure with a legal rotation or cutoff"],"sprint":["Both teams make an early legal tag","At least two legal exchanges","At least one legal closing exchange"],"tandem":["Our team completes an early legal exchange","Our team lands a double-team move","Our team lands a closing double-team move"],"struggle":["Our starter withstands opposing offence","Our team earns a cutoff escape, hot tag or partner save","Our team fights back with a landed move or a save"]};
 const cleanLayout=id=>Object.hasOwn(LAYOUTS,id)?id:'balanced';
 // Stable objective identities and responsibilities. Target preference never
 // forces an opponent to tag or awards credit for the wrong legal wrestler.
 const OBJECTIVE_SPEC={
  balanced:[['exchange','both teams','Both legal exchanges witnessed'],['trade','both teams','Landed ring offence by each team'],['trade_finish','both teams','Landed closing offence by each team']],
  comeback:[['shine','starter','Starter must be legal and land offence'],['sell','both partners','Isolation or a witnessed cutoff against our team'],['rescue','both partners','Earn isolation, hope and legal contact; or a verified comeback hit']],
  isolate:[['trap','our legal wrestler','Legal opponent; sustained ring control, two landed beats and 30 seconds of pressure'],['retain','both partners','Legal rotation retains isolation, or a witnessed cutoff'],['retain_finish','both partners','Legal rotation retains isolation, or a witnessed cutoff']],
  sprint:[['exchange','both teams','Both teams make a legal exchange'],['rotate','both teams','Two distinct witnessed legal exchanges'],['rotate_finish','both teams','One witnessed legal closing exchange']],
  tandem:[['exchange','both partners','A legal exchange by our team'],['combine','both partners','Legal tag, compatible pairing and sufficient stamina'],['combine_finish','both partners','Legal tag and landed tandem in the closing window']],
  struggle:[['survive','starter','Starter is legal and receives landed offence'],['escape','both partners','Witnessed escape opening, earned hot tag or partner save'],['rally','our legal wrestler','Landed offence or witnessed partner save']]
 };
 // Two distinct objectives per phase, with the established objective as
 // the default. Alternate IDs are scoped by layout AND phase.
 const OBJECTIVE_ALT={
  balanced:[
   ['own_exchange','Our team makes the opening exchange','both partners','A witnessed legal tag by our team','tag_w'],
   ['both_workers','Both our wrestlers land offence','both partners','Each partner lands a qualifying attack while legal','rotate_attack'],
   ['closing_attack','Our team takes the offensive initiative','our legal wrestler','Our legal wrestler lands offence in the closing window','attack_w']],
  comeback:[
   ['starter_sell','Our starter sells the opening pressure','starter','The opposing legal wrestler lands offence on our starter','attack_f'],
   ['hope','Our team shows a genuine hope spot','both partners','An isolated wrestler reaches towards their partner; no tag credit yet','escape_w'],
   ['hot_only','Deliver the hot tag itself','both partners','Legal hot tag after witnessed isolation and hope','escape_w']],
  isolate:[
   ['early_cutoff','Deny an opponent’s first escape','our legal wrestler','Witnessed cutoff against the selected opponent if named','pressure_w'],
   ['rotation_only','Rotate without releasing the trapped opponent','both partners','Legal exchange with maintained isolation of the selected opponent if named','pressure_rotate'],
   ['cutoff_only','Deny the opponent a closing tag','our legal wrestler','Witnessed cutoff against the selected opponent if named','pressure_w']],
  sprint:[
   ['own_exchange','Get our first exchange in early','both partners','A witnessed legal tag by our team','tag_w'],
   ['own_twice','Keep our own tags coming','both partners','Two distinct legal exchanges by our team','tag_w'],
   ['fresh_attack','Our incoming partner lands offence','both partners','An incoming legal partner lands offence after a tag in this phase','rotate_attack']],
  tandem:[
   ['early_combo','Open with a double-team combination','both partners','Landed tandem immediately after legal tag','combine'],
   ['rotate_attack','Pass control and land offence with the incoming partner','both partners','Incoming legal partner lands offence after a tag in this phase','rotate_attack'],
   ['new_combo','Finish the showcase with a different combination','both partners','Closing tandem with a different move from an earlier landed tandem','combine']],
  struggle:[
   ['early_escape','Find a way out of opening pressure','both partners','Witnessed escape opening or earned hot tag','escape_w'],
   ['save_only','Have the partner break up a cover','both partners','Witnessed partner save on an earned near fall','save_w'],
   ['closing_attack','Fight back with legal offence','our legal wrestler','Our legal wrestler lands offence in the closing window','attack_w']]
 };
 function cleanObjectives(layout,choices){
  layout=cleanLayout(layout);
  return OBJECTIVE_ALT[layout].map(([id],i)=>choices?.[i]===layout+':'+id?choices[i]:null);
 }
 function objectiveTarget(layout,target,rivals){return layout==='isolate'&&rivals.includes(target)?target:null;}
 function objectiveSpecs(layout,own,rivals,starter,target=null,choices=null){
  layout=cleanLayout(layout);starter=own.includes(starter)?starter:own[0];
  const ordered=[starter,...own.filter(id=>id!==starter)],victim=objectiveTarget(layout,target,rivals);
  const selected=cleanObjectives(layout,choices);
  return OBJECTIVE_SPEC[layout].map(([id,role,requires],phase)=>{
   const [aid,alabel,arole,arequires,mode]=OBJECTIVE_ALT[layout][phase];
   const alternate=selected[phase]!==null,baseId=layout+':'+id,altId=layout+':'+aid;
   const label=alternate?alabel:OBJECTIVE_LABELS[layout][phase];
   if(alternate){role=arole;requires=arequires;}
   const actors=role==='both teams'?[...ordered,...rivals]:role==='starter'?[starter]:ordered.slice();
   const dependency=alternate?(mode==='combine'?'A legal exchange immediately precedes each combination.':mode==='rotate_attack'?'The named incoming wrestler must still be legal when offence lands.':mode==='escape_w'?'Actual pressure and legal opportunities determine whether the escape is possible.':null):
    layout==='isolate'&&phase>0?'Maintain real isolation or deny a tag; earlier phase credit is not required.':layout==='comeback'&&phase===2?'A hot tag needs actual isolation and hope, even if the previous phase was missed.':layout==='tandem'&&phase>0?'A legal exchange must immediately precede the combination.':null;
   return {id:alternate?altId:baseId,phase,label,role,actors,target:victim,requires,dependency,alternate,mode:alternate?mode:null,
    options:[{id:baseId,label:OBJECTIVE_LABELS[layout][phase],value:''},{id:altId,label:alabel,value:altId}]};
  });
 }
 function selectedMode(T){const phase=layoutPhase(T),layout=cleanLayout(T.layout);return cleanObjectives(layout,T.M.o.tagPlan?.objectives)[phase]?OBJECTIVE_ALT[layout][phase][4]:null;}
 // Shared identity checks for live adaptation and final receipts.
 function legalContact(T,e){
  const ids=T.sides[e.side]?.members||[];
  return e.id==='tag_contact'&&['w','f'].includes(e.side)&&e.refereeSaw&&e.from!==e.to&&ids.includes(e.from)&&ids.includes(e.to)&&e.before?.[e.side]===e.from&&e.after?.[e.side]===e.to;
 }
 function qualifyingHit(T,e,s){
  const ids=side=>T.sides[side].members;
  return e.graph&&e.preControl===s&&e.control===s&&e.victim===other(s)&&e.physical?.area==='ring'&&ids(s).includes(e.participants?.[s])&&ids(other(s)).includes(e.participants?.[other(s)])&&
   !Graph.A[e.id]?.reverse&&!Graph.A[e.id]?.counterOf&&!Graph.A[e.id]?.blockOf&&
   (Graph.A[e.id]?.down==='d'||Graph.A[e.id]?.focus>0||Graph.A[e.id]?.crowd>0)&&
   ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]==='landed');
 }
 function phaseTape(T,phase=layoutPhase(T)){
  const bounds=[0,.33,.66,1];return (T.events||[]).filter(e=>e.t/T.M.len>=bounds[phase]&&(phase===2?e.t/T.M.len<=1:e.t/T.M.len<bounds[phase+1]));
 }
 function attackAfterExchange(T){
  const es=phaseTape(T),last=es.filter(e=>legalContact(T,e)&&e.side==='w').at(-1);
  return !!last&&last.to===T.legal.w&&!es.some(e=>e.seq>last.seq&&qualifyingHit(T,e,'w')&&e.participants.w===last.to);
 }
 function rotationNeeded(T){
  if(T.M.o.tagPlan?.objectiveVersion!==2)return true;
  const phase=layoutPhase(T),choice=T.M.o.tagPlan.objectives?.[phase];
  if(choice==='balanced:both_workers'){
   const hits=new Set(phaseTape(T).filter(e=>qualifyingHit(T,e,'w')).map(e=>e.participants.w));
   return hits.has(T.legal.w)&&!hits.has(partner(T,'w').worker.id);
  }
  return !attackAfterExchange(T);
 }
 // Sample actual live opportunities, not hypothetical failures. Counters
 // are bounded by phase and unique engine clock; no new RNG or scoring.
 function observeObjectiveOpportunity(T){
  if(T.M.o.tagPlan?.objectiveVersion!==2||T.done||T.M.stage!=='live'||T.M.decision)return;
  const i=layoutPhase(T),p=legal(T,'w'),q=partner(T,'w'),M=T.M;
  const data=T.objectiveOpportunities??=[{},{},{}],row=data[i]??={};
  if(row.last===M.t)return;row.last=M.t;row.samples=(row.samples||0)+1;
  const count=(k,on)=>{if(on)row[k]=(row[k]||0)+1;};
  count('targetLegal',targetReady(T));count('starterLegal',T.legal.w===T.sides.w.members[0]);
  count('partnerReady',!q.injury&&q.stamina>=35);count('tagWindow',canApproach(T,'w')&&!q.injury&&q.stamina>=35);
  count('manual',!T.auto.w);count('injuredPartner',!!q.injury);count('tiredPartner',q.stamina<35);
  count('controlled',M.story.control==='w');count('ownIsolation',isolationView(T).w.active);
  count('rivalIsolation',isolationView(T).f.active&&targetReady(T));
  count('comboWindow',M.story.control==='w'&&canApproach(T,'w')&&!p.injury&&!q.injury&&tandemOptions([p.worker,q.worker]).some(o=>tandemLegal(T,'w',o,p,q,legal(T,'f'))));
 }
 function targetReady(T){const target=objectiveTarget(T.layout,T.M.o.tagPlan?.objectiveTarget,T.sides.f.members);return !target||T.legal.f===target;}

 function layoutPhase(T){
  const progress=T.M.t/Math.max(1,T.M.len);
  return progress<.33?0:progress<.66?1:2;
 }
 function layoutIntent(T){
  const id=cleanLayout(T.layout),phase=layoutPhase(T);
  if(T.M.stage!=='live'||T.M.t>=T.M.len-75)return null;
  const mode=selectedMode(T);
  if(mode){
   if(id==='isolate'&&!targetReady(T))return null;
   // These are soft priorities, not permission to override injury, manual
   // calls, the booked finish or the real contact/position checks.
   const base={id,phase};
   if(mode==='tag_w')return {...base,rotate:'w'};
   if(mode==='rotate_attack')return rotationNeeded(T)?{...base,rotate:'w'}:{...base,pressure:'w'};
   if(mode==='attack_f')return {...base,pressure:'f',hold:'w'};
   if(mode==='escape_w')return {...base,escape:'w'};
   if(mode==='pressure_w')return {...base,pressure:'w',hold:'f'};
   if(mode==='pressure_rotate')return {...base,pressure:'w',hold:'f',rotate:'w'};
   if(mode==='combine')return {...base,rotate:'w',tandem:'w'};
   if(mode==='save_w')return {...base,save:'w',pressure:'f'};
   if(mode==='attack_w')return {...base,pressure:'w'};
  }
  if(id==='balanced')return null;
  if(id==='comeback')return phase===1?{id,phase,pressure:'f',hold:'w'}:phase===2?{id,phase,escape:'w'}:null;
  if(id==='isolate')return targetReady(T)?{id,phase,pressure:'w',rotate:'w',hold:'f'}:null;
  if(id==='sprint')return {id,phase,rotate:'both',pace:true,...(quickFire(T)?{quickFire:true,tagWaiting:!!(T.requests.w||T.requests.f)}:{})};
  if(id==='tandem')return {id,phase,rotate:'w',tandem:'w'};
  if(id==='struggle')return phase===0?null:{id,phase,escape:'w',save:'w',pressure:phase===1?'f':null};
  return null;
 }
 // Extra advice is driven by an unmet, signed objective. The original
 // layout remains the wrestlers' style; once the objective is witnessed,
 // they stop chasing it. No new RNG calls, invented actions or forced tags.
 function objectiveAdvice(T){
  const M=T.M;
  // Older spot-only plans have no explicit layout. Keep their original behaviour.
  // Named calls no longer silence the entire story. Conflicting rotations
  // are arbitrated at the point of the request, not by removing all advice.
  if(!Object.hasOwn(LAYOUTS,M.o.tagPlan?.layout)||T.done||M.stage!=='live'||M.decision||M.t>=M.len-75||(!TP13A_TUNING&&currentCall(T)))return null;
  const id=cleanLayout(T.layout),phase=layoutPhase(T),goal=layoutObjectives(T)[phase];
  if(goal?.status!=='due')return null;
  const advice={id,phase,tags:[],attack:[],escape:null,hold:null,tandem:null};
  const sides=['w','f'],hasTag=side=>T.events.some(e=>e.id==='tag_contact'&&e.side===side&&e.refereeSaw&&e.from!==e.to&&T.sides[side].members.includes(e.from)&&T.sides[side].members.includes(e.to)&&e.before?.[side]===e.from&&e.after?.[side]===e.to&&e.t/M.len>=goal.from&&e.t/M.len<goal.to);
  if(goal.alternate){
   const mode=goal.mode;
   if(id==='isolate'&&!targetReady(T))return null;
   if(mode==='tag_w')advice.tags=['w'];
   if(mode==='rotate_attack'){if(rotationNeeded(T))advice.tags=['w'];advice.attack=['w'];}
   if(mode==='attack_w')advice.attack=['w'];
   if(mode==='attack_f'){advice.attack=['f'];advice.hold='w';}
   if(mode==='escape_w'){advice.escape='w';advice.tags=['w'];}
   if(mode==='pressure_w'||mode==='pressure_rotate'){advice.attack=['w'];if(mode==='pressure_rotate'&&isolationView(T).f.active)advice.tags=['w'];}
   if(mode==='combine'){advice.tags=['w'];advice.tandem='w';advice.attack=['w'];}
   if(mode==='save_w')advice.attack=['f'];
   return advice;
  }
  if(id==='balanced'){
   if(phase===0)advice.tags=sides.filter(s=>!hasTag(s));
   else advice.attack=sides;
  }else if(id==='comeback'){
   if(phase===0){if(T.legal.w===T.sides.w.members[0])advice.attack=['w'];}
   else if(phase===1){advice.attack=['f'];advice.hold='w';}
   else {advice.escape='w';if(isolationView(T).w.active)advice.tags=['w'];}
  }else if(id==='isolate'){
   if(!targetReady(T))return null;
   advice.attack=['w'];
   if(phase>0&&isolationView(T).f.active)advice.tags=['w'];
  }else if(id==='sprint'){
   advice.tags=phase===0?sides.filter(s=>!hasTag(s)):sides;
  }else if(id==='tandem'){
   advice.tags=['w'];
   if(phase>0){advice.tandem='w';advice.attack=['w'];}
  }else if(id==='struggle'){
   if(phase===0)advice.attack=['f'];
   else if(phase===1){advice.escape='w';advice.tags=['w'];}
   else advice.attack=['w'];
  }
  return advice;
 }
 // A tag request is only a request. The regular approach/contact/refusal,
 // cutoff and escape gates remain authoritative. Do not trade a healthy
 // wrestler for a depleted or injured partner merely to tick a box.
 // TP10 tuning is isolated so the paired audit can compare exactly
 // against TP8. It is not a player option or a new source of randomness.
 const TP10_TUNING=true;
 const TP11_TUNING=true;
 const TP13A_TUNING=true;
 const TP13B_TUNING=true;
 const TP13C_TUNING=true;
 const TP13D_TUNING=true;
 // Career experience is shared practice, not individual ability or loyalty.
 // Old fixtures/checkpoints without a partnership history retain old odds.
 function coordination(T,side){
  const matches=T.broadcastContext?.[side]?.matches;
  if(!TP13C_TUNING||!Number.isFinite(matches))return null;
  const familiarity=clamp(matches/16,0,1),chemistry=clamp(T.chem?.[side]??50,0,100)/100;
  return {familiarity,chemistry,skill:chemistry*(.35+.65*familiarity)};
 }
 function teamworkEdge(T,side){const c=coordination(T,side);return c?c.skill-.35:0;}
 function quickFire(T){return TP13B_TUNING&&T.layout==='sprint'&&T.M.o.tagPlan?.layout==='sprint'&&T.M.stage==='live'&&!T.M.decision&&T.M.t<T.M.len-75;}
 // Only signed layouts, no changes to the manual request or contact gates.
 function showcase(T,id){return TP11_TUNING&&T.M.o.tagPlan?.layout===id&&T.layout===id&&(TP13A_TUNING||!currentCall(T))&&T.M.stage==='live'&&!T.M.decision&&T.M.t<T.M.len-75;}
 function objectiveTuning(T,advice){
  if(!TP10_TUNING||!['isolate','tandem'].includes(T.layout))return null;
  if(advice===undefined)advice=objectiveAdvice(T);
  if(!advice)return null;
  if(advice.id==='isolate')return {pressure:4,cutoff:.12,rotation:true};
  if(advice.id==='tandem'&&advice.tandem==='w')return {tandem:.18,rotation:true};
  return null;
 }
 function wantsObjectiveTag(T,side,advice=objectiveAdvice(T)){
  const M=T.M,p=legal(T,side),q=partner(T,side),base=RHYTHM[T.style?.[side]]||RHYTHM.normal,tune=objectiveTuning(T,advice);
  const rotation=tune?.rotation&&side==='w',show=rotation&&showcase(T,'tandem')&&advice?.phase>0,fast=quickFire(T);
  if(!advice?.tags.includes(side)||!T.auto[side]||T.requests[side]||T.approach||T.done||M.stage!=='live'||M.decision||M.t>=M.len-75||
     T.comeback?.side===side&&!comebackStatus(T)||q.injury||q.stamina<35||q.stamina<p.stamina-(fast?20:show?25:rotation?15:8)||M.t-p.enteredAt<Math.max(fast?20:show?16:30,base.min-(fast?45:show?55:rotation?40:25)))return false;
  const planned=side==='w'?currentCall(T):null;
  if(planned?.actor===p.worker.id&&(!TP13A_TUNING||protectCalledPerformer(T,planned)))return false;
  if(advice.id==='tandem'&&advice.tandem==='w'){
   return M.story.control===side&&canApproach(T,side)&&!p.injury&&tandemOptions([p.worker,q.worker]).some(o=>tandemLegal(T,side,o,p,q,legal(T,other(side))));
  }
  if(advice.id==='isolate')return M.story.control===side&&isolationView(T)[other(side)].active&&(!rotation||canApproach(T,side));
  if(advice.id==='struggle')return isolationView(T)[side].active||p.stamina<=55||!!p.injury;
  return true;
 }
 const CALL_WINDOWS=[{label:'Opening',from:.05,to:.33},{label:'Middle',from:.33,to:.66},{label:'Closing stretch',from:.66,to:.94}];
 const SOLO_COMMON=['st_forearm','st_chop','ch_snapmare','ch_deep_arm_drag','pw_body_slam'];
 const SOLO_STYLE={Technical:['st_uppercut','sx_fisherman','sm_boston','gd_knee_stomp'],Brawl:['st_uppercut','gd_knee_stomp','pw_spinebuster_running'],Spectacle:['st_standing_dropkick','lc_hurricanrana','ar_frog','sb_dropkick'],Story:['st_uppercut','gd_knee_stomp','sm_boston']};
 // Use the real graph catalogue, not a fixed shortlist. Static style, size
 // and timing restrictions are checked here; live position/grip/stamina
 // and actual counter resolution are still checked by the match engine.
 const STYLE_FAMILIES={Technical:['chain','submission','ground','suplex','neck','fire','strike'],Brawl:['strike','power','ground','corner','suplex','neck','running','fire','heel'],Spectacle:['lucha','running','rope','aerial','dive','springboard','ground','strike','fire'],Story:['chain','strike','heel','rest','ground','neck','suplex','running','fire','power']};
 function staticLegal(n,actor,rival){
  const kg=w=>Graph.fighter(w).kg;
  if(n.agile&&kg(actor)>=110)return false;
  if(n.lift!=null&&rival&&kg(rival)>kg(actor)+Math.max(-5,((actor.ring||60)-60)*.23)+n.lift)return false;
  return true;
 }
 function calledOptions(members,rivals=[]){
  const A=Graph.A;
  const solo=members.flatMap(w=>{
   const families=STYLE_FAMILIES[w.style]||STYLE_FAMILIES.Story;
   const old=[...SOLO_COMMON,...(SOLO_STYLE[w.style]||SOLO_STYLE.Story)];
   const known=[...(w.learned||[]),...(root.OfficeData.PROFILES[w.id]?.signature||[])];
   const ids=Object.keys(A).filter(id=>{
    const n=A[id],parent=A[n.counterOf];
    if(!n.name||n.blockOf||n.nearfall||parent?.nearfall||n.family==='pin'||parent?.family==='pin'||n.after>=CALL_WINDOWS.at(-1).to)return false;
    if(!old.includes(id)&&!known.includes(id)&&!families.includes(n.family)&&!families.includes(parent?.family))return false;
    if(n.reverse&&n.counterOf&&!parent)return false;
    if(!staticLegal(n,w,null))return false;
    return !rivals.length||rivals.some(r=>staticLegal(n,w,r)&&(!parent||staticLegal(parent,r,w)));
   });
   return ids.map(id=>{
    const n=A[id],parent=A[n.counterOf],after=Math.max(n.after||0,parent?.after||0);
    return {key:'solo:'+w.id+':'+id,actor:w.id,move:id,label:w.short+' · '+(n.reverse?'Counter: ':'')+n.name,kind:n.reverse?'reversal':'offence',family:parent?.family||n.family||'other',parent:n.counterOf||null,after,detail:[n.reverse?'Reversal':null,parent?'Counters '+parent.name:null,n.part?'Target: '+n.part:null,'Position: '+(parent?.requires||n.requires),'Stamina '+Graph.costOf(id),'Crowd '+(n.crowd||0),n.risk?'High risk':null].filter(Boolean).join(' · ')};
   }).filter(o=>o.after<CALL_WINDOWS.at(-1).to).sort((a,b)=>a.kind.localeCompare(b.kind)||a.family.localeCompare(b.family)||a.label.localeCompare(b.label));
  });
  return [...solo,...tandemOptions(members)];
 }
 function optionsForSlot(options,slot){return options.filter(x=>(x.after||0)<CALL_WINDOWS[slot].to);}
 // Advice is not a receipt: a move may help create an opening without
 // fulfilling the tactical objective itself. Keep the manual catalogue open.
 function objectiveMoveFit(spec,option,members=[],rivals=[]){
  if(!spec||!option)return {fits:false,reason:'No named move'};
  const [layout,id]=spec.id.split(':'),phase=spec.phase,n=Graph.A[option.move],parent=Graph.A[option.parent],team=!option.actor;
  const actor=members.find(w=>w.id===option.actor),target=rivals.find(w=>w.id===spec.target);
  if(target&&!team&&actor&&(!staticLegal(n,actor,target)||parent&&!staticLegal(parent,target,actor)))return {fits:false,reason:'Not physically suitable against the named opponent'};
  if(team&&members.length===2&&rivals.length){
   const pair=members.map(worker=>({worker,stamina:100})),opponents=target?[target]:rivals;
   if(!opponents.some(worker=>tandemLegal(null,'w',option,pair[0],pair[1],{worker})||tandemLegal(null,'w',option,pair[1],pair[0],{worker})))return {fits:false,reason:'Combination is not physically suitable for this pairing'};
  }
  const yes=reason=>({fits:true,reason}),no=reason=>({fits:false,reason});
  const mode=spec.mode||({balanced:['tag_w','trade','trade'],comeback:['starter_attack','sell','escape_w'],isolate:['pressure_w','pressure_rotate','pressure_rotate'],sprint:['tag_w','tag_w','tag_w'],tandem:['tag_w','combine','combine'],struggle:['sell','escape_w','attack_w']}[layout]||[])[phase];
  const reverse=option.kind==='reversal',cost=team?option.effect.cost:Graph.costOf(option.move);
  const landed=!team&&!reverse&&!n?.blockOf&&!n?.counterOf&&(n?.down==='d'||n?.focus>0||n?.crowd>0);
  const control=landed&&(['chain','ground','submission','corner','neck','rest'].includes(option.family)||n?.focus>0);
  if(mode==='sell'||mode==='attack_f'||mode==='save_w')return no('This objective needs opposing offence or a genuine cover; let the wrestlers call it live');
  if(mode==='combine')return team?yes('A legal tag and compatible position can set up this combination'):no('A solo move cannot deliver a tandem objective');
  if(mode==='pressure_w'||mode==='pressure_rotate')return team?no('Solo control is preferable while isolating the named legal opponent'):control?yes('Build sustained control before a cutoff or pressure-preserving exchange'):no('Does not build the requested sustained control');
  if(mode==='escape_w')return !team&&reverse?yes('A possible counter to create space; isolation and an actual escape or hot tag are still required'):no('An offensive call may delay the required escape');
  if(mode==='starter_attack'&&option.actor!==spec.actors[0])return no('The starting wrestler must land this offence');
  if(mode==='tag_w')return !team&&!reverse&&landed&&!n?.risk&&cost<=4?yes('Low-cost offence can preserve energy for a legal exchange; the tag itself earns credit'):team?yes('Requires a controlled legal exchange; the tag itself earns credit'):no('Not a low-cost preparation for a legal tag');
  if(mode==='rotate_attack')return landed?yes('Incoming partner must be legal and land this attack after a real exchange'):no('The objective needs landed individual offence, not a tandem or counter');
  if(mode==='trade')return landed?yes('Landed ring offence contributes to the story; both teams must still deliver'):team?yes('A combination can help build the exchange; individual landed offence still earns objective credit'):no('A counter alone does not satisfy the offensive objective');
  if(mode==='attack_w'||mode==='starter_attack')return landed?yes('Qualifying landed offence by the agreed legal wrestler'):no('This objective requires landed individual offence');
  return no('Not a direct fit for this objective');
 }
 // P4A: a conditional fragment on the actual legal pair. It is not a
 // promise to force a move or a tag; execution must later use live receipts.
 const SEQUENCE_ZONES=['standing','mat','corner','top','outside'];
 const sequenceNode=n=>n&&!n.counterOf&&!n.blockOf&&!n.nearfall&&n.family!=='pin'&&
  !['early_cover','cover','near_kickout','counter_rollup','finish_tease','finish_counter'].includes(n.id);
 function sequenceEvidence(members,rivals,slot,call,fragment){
  const options=calledOptions(members,rivals);
  return fragment?.scope==='conditional_team_transfer'?validateTransfer(members,rivals,slot,call,fragment,options):validateSequence(members,rivals,slot,call,fragment,options);
 }
 function validateSequence(members,rivals,slot,call,fragment,options){
  const deny=(reason,index=null)=>({eligible:false,reason,index});
  const phase=CALL_WINDOWS[slot],option=options.find(o=>o.key===call&&o.actor);
  if(!phase||!option||!optionsForSlot([option],slot).length)return deny('invalid_call');
  const actor=members.find(w=>w.id===option.actor),target=rivals.find(w=>w.id===fragment?.opponent);
  const ids=fragment?.actions,start=fragment?.start;
  if(!actor||!target||actor.id===target.id||!Array.isArray(ids)||ids.length<2||ids.length>4||
     ids.at(-1)!==option.move||!['w','f'].includes(start?.control)||!SEQUENCE_ZONES.includes(start?.position)||
     ![null,'w','f'].includes(start?.down)||start.position==='mat'&&start.down===null||
     start.position!=='mat'&&start.down!==null)return deny('invalid_fragment');
  const cast={w:actor,f:target},steps=[];
  let {control,position,down}=start;
  for(let i=0;i<ids.length;i++){
   const n=Graph.A[ids[i]],previous=steps.at(-1);
   if(typeof ids[i]!=='string'||!sequenceNode(n))return deny('attempt_or_finish_out_of_scope',i);
   if(previous&&!Graph.A[previous.move].next.some(([to,weight])=>to===ids[i]&&weight>0))return deny('missing_graph_edge',i);
   if(!['any',position].includes(n.requires)||n.requires==='mat'&&down===null||
      n.family==='ground'&&(position!=='mat'||down!==other(control)))return deny('position_mismatch',i);
   if((n.after||0)>=phase.to)return deny('outside_phase',i);
   const performer=n.reverse?other(control):control,receiver=other(performer);
   if(!staticLegal(n,cast[control],cast[other(control)])||!staticLegal(n,cast[performer],cast[receiver]))return deny('physical_mismatch',i);
   if(ids[i]==='snap_suplex'&&Graph.fighter(cast[receiver]).kg>Graph.fighter(cast[performer]).kg+Math.max(-5,((cast[performer].ring||60)-60)*.23)+42)return deny('physical_mismatch',i);
   if(performer==='w'&&!options.some(o=>o.actor===actor.id&&o.move===ids[i]))return deny('outside_repertoire',i);
   if(!SEQUENCE_ZONES.includes(n.zone))return deny('unsupported_position',i);
   const exitDown=n.down==='d'?receiver:n.down==='a'?performer:null;
   steps.push({move:ids[i],actor:cast[performer].id,opponent:cast[receiver].id,
    entry:{control,position,down},exit:{control:performer,position:n.zone,down:exitDown},cost:Graph.costOf(ids[i]),risk:!!n.risk});
   control=performer;position=n.zone;down=exitDown;
  }
  if(steps.at(-1).actor!==actor.id)return deny('wrong_payoff_actor');
  return {version:1,eligible:true,scope:'conditional_legal_pair',slot,call,actor:actor.id,opponent:target.id,start:{...start},actions:ids.slice(),steps,execution:'unverified_live_state'};
 }
 // Explicit handover is a new pairing, not an edge inherited from the
 // outgoing worker. The setup must leave a legal standing exchange.
 function validateTransfer(members,rivals,slot,call,fragment,options){
  const deny=reason=>({eligible:false,reason}),phase=CALL_WINDOWS[slot],option=options.find(o=>o.key===call);
  const from=members.find(w=>w.id===fragment.from),to=members.find(w=>w.id===fragment.to),target=rivals.find(w=>w.id===fragment.opponent);
  if(!phase||!option||!from||!to||from.id===to.id||!target||option.actor&&option.actor!==to.id)return deny('invalid_transfer_cast');
  const [setup,tag,payoff]=fragment.actions||[],expected=option.actor?option.move:option.key;
  if(fragment.actions?.length!==3||tag!=='tag_contact'||payoff!==expected)return deny('invalid_transfer_actions');
  const first=Graph.A[setup],last=Graph.A[payoff],standing={control:'w',position:'standing',down:null};
  if(!sequenceNode(first)||first.reverse||!['standing','any'].includes(first.requires)||first.zone!=='standing'||first.down||
     (first.after||0)>=phase.to||!options.some(o=>o.actor===from.id&&o.move===setup)||!staticLegal(first,from,target))return deny('invalid_transfer_setup');
  if(!sequenceEntry(fragment.start,standing))return deny('invalid_transfer_entry');
  const steps=[{kind:'graph',move:setup,actor:from.id,opponent:target.id,entry:standing,exit:standing,cost:Graph.costOf(setup),risk:!!first.risk},
   {kind:'tag',move:'tag_contact',from:from.id,to:to.id,opponent:target.id,cost:0}];
  if(option.actor){
   if(!sequenceNode(last)||last.reverse||!['standing','any'].includes(last.requires)||(last.after||0)>=phase.to||!staticLegal(last,to,target))return deny('invalid_transfer_payoff');
   if(payoff==='snap_suplex'&&Graph.fighter(target).kg>Graph.fighter(to).kg+Math.max(-5,((to.ring||60)-60)*.23)+42)return deny('physical_mismatch');
   steps.push({kind:'graph',move:payoff,actor:to.id,opponent:target.id,entry:standing,exit:{control:'w',position:last.zone,down:last.down==='d'?'f':last.down==='a'?'w':null},cost:Graph.costOf(payoff),risk:!!last.risk});
  }else{
   if(!tandemLegal(null,'w',option,{worker:from,stamina:100},{worker:to,stamina:100},{worker:target}))return deny('physical_mismatch');
   steps.push({kind:'tandem',move:option.key,from:from.id,to:to.id,opponent:target.id,cost:option.effect.cost});
  }
  return {version:1,eligible:true,scope:'conditional_team_transfer',slot,call,actor:to.id,from:from.id,to:to.id,opponent:target.id,start:standing,actions:[setup,tag,payoff],steps,execution:'unverified_live_state'};
 }
 function transferCandidates(members,rivals,slot,call,options){
  const option=options.find(o=>o.key===call);if(!option||!CALL_WINDOWS[slot])return [];
  const out=[];
  for(const to of members.filter(w=>!option.actor||w.id===option.actor)){
   const from=members.find(w=>w.id!==to.id);if(!from)continue;
   const setups=options.filter(o=>o.actor===from.id&&sequenceNode(Graph.A[o.move])&&!Graph.A[o.move].reverse&&
    ['standing','any'].includes(Graph.A[o.move].requires)&&Graph.A[o.move].zone==='standing'&&!Graph.A[o.move].down)
    .sort((a,b)=>(P4EB_REACH?Number(!['strike','chain','running'].includes(Graph.A[a.move].family)||!!Graph.GRIP_ENTRY[a.move])-Number(!['strike','chain','running'].includes(Graph.A[b.move].family)||!!Graph.GRIP_ENTRY[b.move]):0)||Number(!!Graph.A[a.move].risk)-Number(!!Graph.A[b.move].risk)||Graph.costOf(a.move)-Graph.costOf(b.move)||a.key.localeCompare(b.key));
   for(const target of rivals){
    const rows=[];
    for(const o of setups){
     const q=validateTransfer(members,rivals,slot,call,{scope:'conditional_team_transfer',from:from.id,to:to.id,opponent:target.id,
      start:{control:'w',position:'standing',down:null},actions:[o.move,'tag_contact',option.actor?option.move:option.key]},options);
     if(q.eligible)rows.push(q);
     if(rows.length===2)break;
    }
    out.push(...rows);
   }
  }
  return out.slice(0,8);
 }
 function sequenceCandidates(members,rivals,slot,call){
  const options=calledOptions(members,rivals),option=options.find(o=>o.key===call);
  if(!option||!CALL_WINDOWS[slot])return [];
  const transfers=transferCandidates(members,rivals,slot,call,options);
  if(!option.actor||!sequenceNode(Graph.A[option.move]))return transfers;
  // Bounded reverse search, sorted for repeatability. Every path is then
  // validated against named identities and the actual graph transitions.
  const incoming=id=>Object.keys(Graph.A).filter(from=>sequenceNode(Graph.A[from])&&Graph.A[from].next?.some(([to,w])=>to===id&&w>0)).sort();
  const paths=incoming(option.move).slice(0,32).map(id=>[id,option.move]);
  const longer=paths.flatMap(p=>incoming(p[0]).filter(id=>!p.includes(id)).slice(0,4).map(id=>[id,...p])).slice(0,64);
  const out=[];
  for(const opponent of rivals)for(const actions of [...paths,...longer]){
   const control=actions.reduce((side,id)=>Graph.A[id].reverse?other(side):side,'w');
   const n=Graph.A[actions[0]],positions=n.requires==='any'?SEQUENCE_ZONES:[n.requires];
   for(const position of positions)for(const down of position==='mat'?['w','f']:[null]){
    const evidence=validateSequence(members,rivals,slot,call,{opponent:opponent.id,actions,start:{control,position,down}},options);
    if(evidence.eligible){out.push(evidence);break;}
   }
  }
  const rank=x=>x.steps.reduce((sum,y)=>sum+Math.max(0,y.cost||0)+(y.risk?4:0),0)+(P4EB_REACH?(x.start.position==='standing'?0:x.start.position==='mat'?3:10)+(x.start.control==='f'?2:0)+(Graph.PHYSICAL_GRIP_MOVES[x.actions[0]]?4:0):0);
  const best=out.sort((a,b)=>rank(a)-rank(b)||a.actions.length-b.actions.length||a.actions.join('|').localeCompare(b.actions.join('|'))||a.opponent.localeCompare(b.opponent));
  const seen=new Set();
  return [...best.filter(x=>{const k=x.opponent+'|'+x.actions.join('|');if(seen.has(k))return false;seen.add(k);return true;}).slice(0,12-transfers.length),...transfers];
 }
 function cleanCalls(members,calls,rivals=[]){
  const options=calledOptions(members,rivals);
  return CALL_WINDOWS.map((_,i)=>optionsForSlot(options,i).some(x=>x.key===calls?.[i])?calls[i]:null);
 }
 // A signed fragment is tied to its exact legal pair, entry state and
 // consecutive witnessed graph actions. A tag or a different move interrupts
 // the attempt; the remaining window may allow a fresh attempt.
 function sequenceState(T){
  return T.sequences||[];
 }
 function sequencePair(T,q){
  const w=q.scope==='conditional_team_transfer'&&q.progress.length<2?q.from:q.actor;
  return T.legal.w===w&&T.legal.f===q.opponent;
 }
 function sequenceLabel(q,id){
  if(id==='tag_contact')return 'Legal tag';
  if(id.startsWith('team:'))return TANDEM[id.split(':')[1]]?.[Number(id.split(':')[2])]||id;
  return Graph.A[id]?.name||id;
 }
 function activeTransfer(T){
  return sequenceState(T).find(q=>q.scope==='conditional_team_transfer'&&q.status!=='delivered'&&q.status!=='missed'&&sequenceWindow(T,q));
 }
 function sequenceEntry(a,b){return !!a&&!!b&&a.control===b.control&&a.position===b.position&&(a.down||null)===(b.down||null);}
 function sequenceWindow(T,q){const p=T.M.t/T.M.len,w=CALL_WINDOWS[q.slot];return p>=w.from&&p<w.to;}
 function sequenceInterrupt(q,reason){
  if(q.status==='delivered')return;
  if(q.progress.length){
   q.best=Math.max(q.best,q.progress.length);q.interruptions[reason]=(q.interruptions[reason]||0)+1;
   if(P4EB2_ADAPT){q.lastBreak={reason,receipts:q.progress.slice()};q.recovery=[];}
   q.progress=[];
  }
 }
 // A solo handover clears the outgoing wrestler's grip. The incoming
 // wrestler may establish their OWN grip before the payoff, with at most
 // one witnessed, legal, same-pair bridge. No other action is forgiven.
 function soloPayoff(q){return q.scope==='conditional_team_transfer'&&q.progress.length===2&&q.steps[2]?.kind==='graph';}
 function handoverBridge(T,q,e){
  if(!P4EB2_ADAPT||!soloPayoff(q)||(q.recovery?.length||0)>=1||!e.graph)return false;
  const step=q.steps[2],grip=Graph.PHYSICAL_GRIP_MOVES[step.move],tag=T.events.find(x=>x.seq===q.progress[1]);
  return !!grip&&Graph.GRIP_ENTRY[e.id]===grip&&e.t-tag?.t<=30&&e.t>=tag?.t&&e.participants?.w===q.to&&e.participants?.f===q.opponent&&
   e.preControl==='w'&&e.control==='w'&&sequenceEntry(e,step.entry)&&e.physical?.grip===grip&&!e.botched&&!e.blocked&&
   ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]==='landed');
 }
 // Audit harness can replay the pre-P4E policy by changing this constant in
 // the isolated test VM. No runtime toggle or player-facing assist is added.
 const P4EA_TUNING=true;
 const P4EB_DELIVERY=true;
 const P4EB_REACH=true;
 const P4EB2_ADAPT=true;
 const P4EC_HANDOVER=true;
 const P4ED2_SOLO=true;
 function soloPlan(q){return q?.scope==='conditional_team_transfer'&&q.steps[2]?.kind==='graph';}
 // Extra rehearsal is useful when the pairing must be assembled or the
 // payoff needs a fresh physical grip. Preserve ordinary signed openings
 // that already have the intended starters and a direct follow-through.
 function soloNeedsPrep(T,q){return P4ED2_SOLO&&soloPlan(q)&&(q.slot!==0||T.sides.w.members[0]!==q.from||T.sides.f.members[0]!==q.opponent||!!Graph.PHYSICAL_GRIP_MOVES[q.steps[2].move]);}
 function upcomingSequence(T){
  return sequenceState(T).find(q=>q.status!=='delivered'&&q.status!=='missed'&&T.M.t>=CALL_WINDOWS[q.slot].from*T.M.len-(soloNeedsPrep(T,q)?85:45)&&T.M.t<CALL_WINDOWS[q.slot].to*T.M.len);
 }
 function activeSequence(T){
  return sequenceState(T).find(q=>q.status!=='delivered'&&q.status!=='missed'&&sequenceWindow(T,q));
 }
 function sequenceGuide(T){
  const M=T.M,q=activeSequence(T);
  if(!P4EA_TUNING||!q||M.stage!=='live'||M.t>=M.len-75||M.decision||pendingMove(M)||!sequencePair(T,q))return null;
  const p=legal(T,'w'),opp=legal(T,'f'),step=q.steps[q.progress.length];
  if(p.injury||opp.injury||p.stamina<(P4EB_REACH?25:35)||!step?.entry||M.graph.physical?.area!=='ring')return null;
  if(q.progress.length&&q.steps[q.progress.length-1].kind!=='tag'&&M.graph.node!==q.steps[q.progress.length-1].move)return null;
  // Only the actual legal worker's offence is offered to the graph. A
  // bounded positional nudge uses existing legal edges, never changes control.
  const psych=Math.max(0,Math.min(100,p.worker.psych||50)),ring=Math.max(0,Math.min(100,p.worker.ring||50));
  const weight=1.4+(psych+ring)/200;
  if(!P4EB_DELIVERY)return {move:step.move,entry:step.entry,exact:sequenceEntry(M.story,step.entry),weight,bridge:!q.progress.length&&M.story.control==='w'&&step.entry.control==='w'};
  const exact=sequenceEntry(M.story,step.entry);
  const neutral=M.story.control==='neutral'&&M.story.position===step.entry.position&&(M.story.down||null)===(step.entry.down||null);
  const d=q.diagnostics??={pairTicks:0,entryTicks:0,legalTicks:0,neutralTicks:0,states:{}};
  d.pairTicks++;if(exact)d.entryTicks++;if(neutral)d.neutralTicks++;
  const state=[M.story.control,M.story.position,M.story.down||'-'].join('/');
  d.states??={};d.states[state]=(d.states[state]||0)+1;
  if(exact&&Graph.isValid(M,step.move))d.legalTicks++;
  return {move:step.move,entry:step.entry,exact,neutral,weight,continuation:!!q.progress.length,bridge:!q.progress.length&&M.story.control==='w'&&step.entry.control==='w',delivery:true,diagnostics:d,soloRecovery:P4EB2_ADAPT&&soloPayoff(q)&&!(q.recovery?.length),soloFollow:P4EC_HANDOVER&&soloPayoff(q),soloSetup:soloNeedsPrep(T,q)&&!q.progress.length,soloRendezvous:soloNeedsPrep(T,q)&&soloPayoff(q),adapt:P4EB2_ADAPT};
 }
 function sequencePreference(T){
  const M=T.M;if(M.stage!=='live'||M.t>=M.len-75||M.decision||pendingMove(M))return null;
  const q=sequenceState(T).find(x=>x.status!=='delivered'&&sequenceWindow(T,x));
  if(!q||!sequencePair(T,q)||legal(T,'w').injury||legal(T,'f').injury)return null;
  const step=q.steps[q.progress.length];
  if(!step||step.kind==='tag'||step.kind==='tandem'||!sequenceEntry(M.story,step.entry))return null;
  if(q.progress.length&&q.steps[q.progress.length-1].kind!=='tag'&&M.graph.node!==q.steps[q.progress.length-1].move)return null;
  return step.move;
 }
 function observeSequences(T,events,final=false,lines=[]){
  for(const q of sequenceState(T)){
   if(q.status==='delivered'||q.status==='missed')continue;
   const w=CALL_WINDOWS[q.slot],before=q.progress.slice(),breakBefore=Object.values(q.interruptions).reduce((a,b)=>a+b,0),attempts=q.attempts||0,recoveryBefore=q.recovery?.length||0;
   for(const e of events){
    if(q.scope==='conditional_team_transfer'){
     const step=q.steps[q.progress.length],frac=e.t/T.M.len;
     if(frac<w.from||frac>=w.to){sequenceInterrupt(q,'window_closed');continue;}
     if(e.id==='tag_contact'){
      if(step?.kind==='tag'&&e.side==='w'&&e.refereeSaw&&e.from===q.from&&e.to===q.to&&e.before?.w===q.from&&e.after?.w===q.to&&e.before?.f===q.opponent&&e.after?.f===q.opponent){
       q.progress.push(e.seq);q.best=Math.max(q.best,q.progress.length);
      }else sequenceInterrupt(q,'legal_pair_changed');
      continue;
     }
     if(e.id==='double_team'){
      if(step?.kind==='tandem'&&e.side==='w'&&e.moveKey===step.move&&e.by?.[0]===q.from&&e.by?.[1]===q.to&&e.on===q.opponent&&e.participants?.w===q.to&&e.participants?.f===q.opponent){
       q.progress.push(e.seq);q.best=q.steps.length;q.status='delivered';q.delivered={at:e.t,receipts:q.progress.slice()};break;
      }
      sequenceInterrupt(q,'ringside_interruption');continue;
     }
     if(['tag_refused','tag_cutoff'].includes(e.id)){sequenceInterrupt(q,'transfer_refused_or_cutoff');continue;}
     if(e.graph&&step?.kind==='tag'){sequenceInterrupt(q,'different_action');}
    }else if(e.id==='tag_contact'){sequenceInterrupt(q,'legal_pair_changed');continue;}
    if(['partner_save','illegal_interference','legal_interference','double_team'].includes(e.id)){sequenceInterrupt(q,'ringside_interruption');continue;}
    if(!e.graph)continue;
    const frac=e.t/T.M.len;
    if(frac<w.from||frac>=w.to){sequenceInterrupt(q,'window_closed');continue;}
    const current=q.steps[q.progress.length],worker=q.scope==='conditional_team_transfer'?(q.progress.length<2?q.from:q.to):q.actor;
    const pair=e.participants?.w===worker&&e.participants?.f===q.opponent;
    if(!pair){sequenceInterrupt(q,'legal_pair_changed');continue;}
    q.opportunities++;
    const matches=step=>!!step&&(!step.kind||step.kind==='graph')&&e.id===step.move&&(!P4EB_DELIVERY||!e.botched&&!e.blocked)&&e.preControl===step.entry.control&&
     sequenceEntry(e.tagEntry,step.entry)&&sequenceEntry(e,step.exit)&&
     e.participants[e.control]===step.actor&&e.participants[other(e.control)]===step.opponent&&
     ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]===(Graph.A[e.id]?.reverse?'counter':'landed'));
    if(P4EB_REACH&&e.id===current?.move&&q.diagnostics){
     const d=q.diagnostics;d.namedEvents=(d.namedEvents||0)+1;
     if(!matches(current)){d.rejected??={};const reason=!e.tagEntry?'missing_entry':!sequenceEntry(e.tagEntry,current.entry)?'entry':!sequenceEntry(e,current.exit)?'exit':e.botched||e.blocked?'defended':'actor_or_resolution';d.rejected[reason]=(d.rejected[reason]||0)+1;}
    }
    if(handoverBridge(T,q,e)){(q.recovery??=[]).push(e.seq);continue;}
    if(q.progress.length&&!matches(q.steps[q.progress.length]))sequenceInterrupt(q,'different_action');
    if(matches(q.steps[q.progress.length])&&(q.scope!=='conditional_team_transfer'||e.participants.w===(q.progress.length<2?q.from:q.to))){
     if(P4EB2_ADAPT&&!q.progress.length)q.attempts=(q.attempts||0)+1;
     q.progress.push(e.seq);q.best=Math.max(q.best,q.progress.length);
     if(q.progress.length===q.steps.length){q.status='delivered';q.delivered={at:e.t,receipts:q.progress.slice(),...(q.recovery?.length?{recoveryReceipts:q.recovery.slice()}: {})};break;}
    }
   }
   if(q.status==='delivered'){if(P4EB2_ADAPT)sequenceCommentary(T,q,before,breakBefore,attempts,recoveryBefore,lines);continue;}
   if(q.progress.length&&!sequencePair(T,q))sequenceInterrupt(q,'legal_pair_changed');
   if(q.scope==='conditional_team_transfer'&&q.progress.length===2&&q.steps[2].kind==='tandem')sequenceInterrupt(q,'combination_not_delivered');
   if(final||T.M.t/T.M.len>=w.to){
    sequenceInterrupt(q,'window_closed');q.status='missed';
   }else q.status=q.progress.length?'in_progress':sequenceWindow(T,q)?'due':'pending';
   if(P4EB2_ADAPT)sequenceCommentary(T,q,before,breakBefore,attempts,recoveryBefore,lines);
  }
 }
 function sequenceCommentary(T,q,before,breakBefore,attempts,recoveryBefore,lines){
  const name=id=>T.people[id]?.worker.short||id,transfer=q.scope==='conditional_team_transfer';
  const emit=(kind,text)=>lines.push({t:E.fmt(T.M.t),kind,who:kind==='agent'?'runner':'colour',text,textureId:'tag-sequence-'+kind,sequenceSlot:q.slot});
  const broken=Object.values(q.interruptions).reduce((a,b)=>a+b,0)>breakBefore;
  if(broken&&q.lastBreak?.reason!=='window_closed'&&(!q.lastBreak?.receipts.length||q.lastBreak.receipts.length>0)){
   const reason=q.lastBreak?.reason;
   emit('story',reason==='transfer_refused_or_cutoff'?'That exchange has been cut off. They will need another opening.':reason==='legal_pair_changed'?'The legal pairing has changed; that combination has broken down.':reason==='combination_not_delivered'?'They made the tag, but the double-team opportunity has gone.':'The follow-through has been interrupted. They have to build the opening again.');
  }
  if((q.attempts||0)>attempts&&attempts)emit('agent','Road agent: '+name(transfer?q.from:q.actor)+' has found another opening for the agreed sequence.');
  if((q.recovery?.length||0)>recoveryBefore)emit('story',name(q.to)+' has established a fresh grip after the tag.');
  if(q.status==='delivered'){
   emit('story',transfer?name(q.from)+' and '+name(q.to)+' have linked that exchange together against '+name(q.opponent)+'.':name(q.actor)+' has put that combination together against '+name(q.opponent)+'.');
   emit('agent','Road agent: Agreed '+CALL_WINDOWS[q.slot].label.toLowerCase()+' sequence delivered'+((q.attempts||0)>1?' on a later attempt':'')+'.');
  }else if(transfer&&before.length<2&&q.progress.length===2)emit('story',name(q.from)+' has made the exchange to '+name(q.to)+'; now the incoming wrestler has to follow it up.');
  else if(!before.length&&q.progress.length===1)emit('story',name(transfer?q.from:q.actor)+' has created an opening for the follow-through.');
 }
 function sequenceReport(T){
  const labels={legal_pair_changed:'Legal pairing changed',different_action:'Sequence interrupted by another action',window_closed:'Timing window ended',ringside_interruption:'Ringside interruption',transfer_refused_or_cutoff:'Tag refused or cut off',combination_not_delivered:'Agreed combination did not land on the tag'};
  return sequenceState(T).map(q=>({slot:q.slot,label:CALL_WINDOWS[q.slot].label,actor:q.actor,opponent:q.opponent,
   moves:q.actions.map(id=>sequenceLabel(q,id)),status:q.status,best:q.best,total:q.steps.length,...(P4EB2_ADAPT?{from:q.from||null,to:q.to||null,attempts:q.attempts||0,retries:Math.max(0,(q.attempts||0)-1)}:{}),
   delivered:clone(q.delivered||null),reason:q.status==='delivered'?'Delivered in order by the agreed pairing':!q.opportunities?'Agreed pairing had no witnessed graph opportunity':q.best?Object.keys(q.interruptions).filter(k=>q.interruptions[k]).map(k=>labels[k]||k).join(' · ')||'Incomplete sequence':'Required setup did not occur',interruptions:clone(q.interruptions)}));
 }
 function currentCall(T){
  const t=T.M.t/T.M.len;
  return T.calledSpots?.find(x=>!x.delivered&&t>=CALL_WINDOWS[x.slot].from&&t<CALL_WINDOWS[x.slot].to)||null;
 }
 // A brief chance for the named wrestler, not a lock for an entire phase.
 // Safety, manual requests, earned isolation escapes and finishing take priority.
 function protectCalledPerformer(T,call){
  if(!call?.actor||call.actor!==T.legal.w||T.M.t>=T.M.len-75)return false;
  const p=legal(T,'w'),q=partner(T,'w'),window=CALL_WINDOWS[call.slot];
  const start=Math.max(window.from*T.M.len,(call.after||0)*T.M.len,p.enteredAt||0);
  return T.M.t>=start&&T.M.t<start+55&&!p.injury&&p.stamina>45&&!isolationView(T).w.active&&
   !(T.comeback?.side==='w'&&!comebackStatus(T)&&q.stamina>p.stamina+10);
 }
 function deliverCall(T,call,event){
  if(!call||call.delivered)return;
  const phase=CALL_WINDOWS[call.slot],at=event.t/T.M.len;
  if(at<phase.from||at>=phase.to)return;
  call.delivered={seq:event.seq,t:event.t,participants:clone(event.participants),progress:at};
 }
 // Agree the same terminal routes as a singles match. A route can still be
 // adapted at the bell if the legal pair or physical prerequisites changed.
 function finishOptions(finish,ours=[],theirs=[],context={}){
  const room=root.OfficeRoom,labels=room?.ROUTE_NAME||{},winning=!!root.OfficeData.FINISHES[finish]?.win;
  const eligible=(id,w,f)=>room?.finishRouteStatic?room.finishRouteStatic(id,w,f,{finish,heat:context.heat||0,contract:{stip:context.stip}}):true;
  const pairs=ours.flatMap(w=>theirs.filter(f=>(!context.finisher||w.id===context.finisher)&&(!context.opponent||f.id===context.opponent)).map(f=>({w,f})));
  return E.finishRoutesFor(finish,context.stip).flatMap(r=>{
   const valid=pairs.filter(({w,f})=>eligible(r.id,w,f));
   if(!valid.length)return [];
   const moves=[...new Set(valid.map(({w,f})=>(winning?w:f).finisher).filter(Boolean))].join(' / ');
   const showMove=['finisher','duck_finisher','reversal_finisher','finisher_reversed','top_rope','strike_knockout','limb_finish','outlasted','sub_named'].includes(r.id);
   return [{id:r.id,label:(labels[r.id]||r.id.replaceAll('_',' '))+(moves&&showMove?' · '+moves:''),
    pairs:valid.map(({w,f})=>({w:w.id,f:f.id})),
    condition:room?.ROUTE_CONDITION?.[r.id]||'The booked result and actual legal pairing must allow the finish.'}];
  });
 }
 function create(o){
  if(!o?.teams||o.teams.length!==2||o.teams[0].id===o.teams[1].id||o.teams.some(t=>!t.id||t.members?.length!==2)||
     new Set(o.teams.flatMap(t=>t.members.map(w=>w.id))).size!==4)throw Error('A tag match needs four different wrestlers.');
  const [a,b]=o.teams;
  const agreed=finishOptions(o.finish,a.members,b.members,{finisher:o.tagPlan?.finisher,opponent:o.tagPlan?.finishOpponent,heat:o.feudHeat,stip:o.stip}).find(r=>r.id===o.tagPlan?.finishRoute);
  const M=E.create({...o,...(agreed?{sheet:{...(o.sheet||{}),finishRoute:agreed.id}}:{}),w:clone(a.members[0]),f:clone(b.members[0]),
   plan:{game:'story',leash:'script',talk:'none',...(o.plan||{})}});
  const T={version:1,cid:o.cid||null,M,people:{},sides:{w:{id:a.id,name:a.name,members:a.members.map(w=>w.id)},f:{id:b.id,name:b.name,members:b.members.map(w=>w.id)}},
   legal:{w:a.members[0].id,f:b.members[0].id},requests:{w:null,f:null},approach:null,auto:{w:true,f:true},serial:0,events:[],log:[],done:false,final:null,lastFrame:null};
  for(const [side,team] of [['w',a],['f',b]])for(const w of team.members){
   T.people[w.id]={worker:clone(w),side,stamina:clamp(100-(w.fatigue||0)*.7),ceiling:clamp(100-(w.fatigue||0)*.7),
    injury:0,injuryPart:null,workingHurt:false,graph:{damage:0,targets:side==='w'?M.graph.targets.w:M.graph.targets.f},
    activeSeconds:0,restSeconds:0,tagsIn:0,tagsOut:0,enteredAt:0,location:w.id===T.legal[side]?'ring':'apron'};
  }
  if(o.promo?.format==='ambush'&&o.promo.opponentHurt){
   const victim=o.promo.team?.theirSpeaker||T.legal.f,target=T.people[victim];
   if(target?.side==='f'){target.stamina=clamp(target.stamina-o.promo.opponentHurt);target.ceiling=Math.min(target.ceiling,target.stamina);}
  }
  // The team plan: tag rhythm and who finishes. An overruled partner works resentful.
  T.tactics={w:a.identity?teamIdentity(a.members,a.learned):null,f:b.identity?teamIdentity(b.members,b.learned):null};
  T.broadcastContext={w:clone(a.broadcastContext||null),f:clone(b.broadcastContext||null)};
  T.layout=cleanLayout(o.tagPlan?.layout);
  T.style={w:o.tagPlan?.tags||T.tactics.w?.rhythm||'normal',f:o.rivalPlan?.tags||T.tactics.f?.rhythm||'normal'};T.finisher=o.tagPlan?.finisher||null;T.finishOpponent=b.members.some(w=>w.id===o.tagPlan?.finishOpponent)?o.tagPlan.finishOpponent:null;
  if(o.tagPlan?.calledSpots?.some(Boolean)){
   const options=calledOptions(a.members,b.members),calls=cleanCalls(a.members,o.tagPlan.calledSpots,b.members);
   if(calls.some(Boolean))T.calledSpots=calls.flatMap((key,slot)=>key?[{slot,...options.find(x=>x.key===key),delivered:null}]:[]);
  }
  if(Array.isArray(o.tagPlan?.sequences)){
   const sequences=o.tagPlan.sequences.flatMap((q,slot)=>{
    if(!q||q.call!==o.tagPlan.calledSpots?.[slot])return [];
    const valid=sequenceEvidence(a.members,b.members,slot,q.call,q);
    return valid.eligible?[{...valid,status:'pending',progress:[],best:0,opportunities:0,interruptions:{},delivered:null}]:[];
   });
   if(sequences.length)T.sequences=sequences;
  }
  // The rival manager's plan, when there is one: their rhythm, who goes for the finish, and
  // whether their partner will cheat from the apron.
  if(o.rivalPlan){T.finisherF=o.rivalPlan.finisher||null;T.rivalDirty=!!o.rivalPlan.dirty;}
  // Chemistry, when the teams have it: 50 is neutral, so older checkpoints play as before.
  T.chem={w:Number.isFinite(a.chemistry)?a.chemistry:50,f:Number.isFinite(b.chemistry)?b.chemistry:50};
  // A partner whose grievance has become a crisis may refuse the tag.
  if(a.refusing||b.refusing)T.refuse={w:a.refusing||null,f:b.refusing||null};
  // Each member's own training preparation, and a stablemate in the team's corner.
  T.prep=o.preparations||{};T.corner=o.corner?.id?{...o.corner,announced:false,lift:0}:null;
  pairProfiles(T);
  for(const id of o.tagPlan?.overruled||[])if(T.people[id]?.cooperation)T.people[id].cooperation.resent=true;
  bind(T,'w');bind(T,'f');isolation(T,'w');isolation(T,'f');T.M.tagConstruction=performance(T);saveRng(T);return T;
 }
 function pairProfiles(T){
  T.pairFits??={};
  for(const wid of T.sides.w.members)for(const fid of T.sides.f.members){
   const probe=E.create({...T.M.o,w:clone(T.people[wid].worker),f:clone(T.people[fid].worker),preparation:T.prep?.[wid]||T.M.o.preparation});
   T.pairFits[wid+'|'+fid]=probe.fit;
   T.people[wid].cooperation??={comply:probe.comply,listen:probe.listen,resent:probe.resent,offScript:null};
  }
 }
 // Pressure belongs to the legal wrestler being isolated, not to the opponent
 // currently in the ring. The attacking team can rotate without losing it.
 // Old in-progress matches start with no unearned isolation.
 const freshIsolation=id=>({worker:id,pressure:0,seconds:0,beats:0,active:false,cutoffs:0,attempts:0,hopes:0});
 function isolation(T,side){
  T.isolation??={};
  if(T.isolation[side]?.worker!==T.legal[side])T.isolation[side]=freshIsolation(T.legal[side]);
  return T.isolation[side];
 }
 // Read-only shared ringside state for both commentary and BETA-VISION.
 function liveCondition(T){
  const M=T.M,control=M.story?.control;
  const team=side=>({name:T.sides[side].name,members:T.sides[side].members.map(id=>{
   const p=T.people[id],active=T.legal[side]===id;
   return {id,name:p.worker.name,short:p.worker.short,legal:active,stamina:Math.round(p.stamina),injured:!!p.injury,injuryPart:p.injury?p.injuryPart||null:null,damage:Math.round(Number(p.graph?.damage)||0)};
  })});
  const live=M.stage==='live',momentum=Math.round(Number(M.mom)||0),who=live&&['w','f'].includes(control)?T.people[T.legal[control]].worker.short:null,iso=isolationView(T);
  const controlText=live?'Control: '+(who||'contested')+' · Momentum '+(momentum>0?'+':'')+momentum+' · '+(M.offScript==='showboat'?'Showboating':M.offScript?'Audibles':M.leash==='free'?'Called live':'On the layout'):T.done?'Full time':'Before the bell';
  const pressureText=live?['w','f'].filter(side=>iso[side].active).map(side=>legal(T,side).worker.short+' isolated from '+partner(T,side).worker.short+(iso[side].cutoffs?' · '+iso[side].cutoffs+' cutoff'+(iso[side].cutoffs===1?'':'s'):'')).join(' / '):'';
  return {w:team('w'),f:team('f'),momentum,control:who,offScript:live?M.offScript||null:null,live,isolation:iso,controlText,pressureText,callFeedback:liveCallFeedback(T)};
 }
 function isolationView(T){
  return Object.fromEntries(['w','f'].map(side=>{const p=T.isolation?.[side];return [side,p?.worker===T.legal[side]?{...p,corner:p.active?other(side):null}:{...freshIsolation(T.legal[side]),corner:null}];}));
 }
 // A comeback is a short, interruptible opportunity for the new legal
 // wrestler, not a scripted string of hits. Only witnessed graph actions
 // can earn its payoff. No changes to the booked finish or injury rules.
 function comebackEnd(T,reason,lines,events){
  const r=T.comeback;if(!r)return;
  T.comeback=null;
  const e=receipt(T,'tag_comeback_end',{side:r.side,worker:r.worker,against:r.against,reason,hits:r.hits,started:r.started});
  events.push(e);
  if(reason==='counter')lines.push(isolationLine(T,legal(T,other(r.side)).worker.short+' finds an answer to '+T.people[r.worker].worker.short+'’s comeback.'));
  else if(reason==='spent')lines.push(isolationLine(T,T.people[r.worker].worker.short+' has to slow down after that burst of offence.'));
  else if(reason==='payoff')lines.push(isolationLine(T,T.people[r.worker].worker.short+' made that hot tag count with a sustained burst of offence.'));
 }
 function comebackStatus(T){
  const r=T.comeback,M=T.M;if(!r)return null;
  if(T.legal[r.side]!==r.worker||T.legal[other(r.side)]!==r.against)return 'rotation';
  if(M.final||M.stage!=='live'||M.t>=M.len-35)return 'finish';
  if(M.t>=r.until)return 'expired';
  if(legal(T,r.side).injury||legal(T,r.side).stamina<22)return 'spent';
  if(M.story.control===other(r.side))return 'counter';
  return null;
 }
 function observeComeback(T,lines,events){
  const r=T.comeback;if(!r)return;
  // Count only actual landed offensive graph moves; resets, posing, rest
  // holds and setups are not evidence of a successful comeback.
  const landed=events.filter(e=>e.graph&&e.preControl===r.side&&e.control===r.side&&e.victim===other(r.side)&&
    e.physical?.area==='ring'&&!Graph.A[e.id]?.reverse&&!Graph.A[e.id]?.counterOf&&!Graph.A[e.id]?.blockOf&&
    (['strike','running','power','suplex','ground','neck','aerial','springboard','lucha','corner','rope','chain','submission'].includes(Graph.A[e.id]?.family)||
     ['clothesline','body_shot','stiff_forearm','snap_suplex','mat_takedown','dramatic_rally','target_strike','power_spinebuster'].includes(e.id))&&
    (Graph.A[e.id]?.down==='d'||Graph.A[e.id]?.focus>0||Graph.A[e.id]?.crowd>0)&&
    ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]==='landed')&&
    !events.some(x=>x.graph&&x!==e&&x.t===e.t&&x.preControl===r.side&&x.control===other(r.side)));
  for(const move of landed){
   if(r.hits>=3)break;
   r.hits++;
   events.push(receipt(T,'tag_comeback_hit',{side:r.side,worker:r.worker,against:r.against,move:move.id,sourceSeq:move.seq,hit:r.hits}));
   if(r.hits===1){cheer(T,2);lines.push(isolationLine(T,T.people[r.worker].worker.short+' is making the most of those fresh legs!','crowd'));}
  }
  const reason=comebackStatus(T);
  if(reason)comebackEnd(T,reason,lines,events);
  else if(r.hits>=3){cheer(T,2);comebackEnd(T,'payoff',lines,events);}
 }
 function isolationLine(T,text,kind='story'){return {t:E.fmt(T.M.t),kind,who:'pbp',text};}
 function updateIsolation(T,dt,lines,events){
  const M=T.M;
  if(M.stage!=='live'||M.final||!(dt>0)||M.t>=M.len-35)return;
  const tune=objectiveTuning(T);
  for(const side of ['w','f']){
   const p=isolation(T,side),attack=other(side),w=legal(T,side),opp=legal(T,attack);
   const ring=M.graph.physical?.area==='ring';
   const offence=events.filter(e=>e.graph&&e.preControl===attack&&e.control===attack&&e.physical?.area==='ring'&&e.victim===side&&
    ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]==='landed'));
   if(ring&&M.story.control===attack){
    p.seconds+=Math.min(dt,20);
    p.beats+=offence.length;
    // Sustained physical control matters. A landed offensive beat adds weight,
    // but an isolated wrestler must spend real time under pressure first.
    p.pressure=clamp(p.pressure+Math.min(dt,20)*.65+(layoutIntent(T)?.pressure===attack?3:0)+Math.min(2,offence.length)*9+
     (T.style?.[attack]==='quick'?2:0)+(T.tactics?.[attack]?.pressure||0)+(attack==='w'&&offence.length?(tune?.pressure||0):0));
   }else{
    p.pressure=clamp(p.pressure-Math.min(dt,20)*(M.story.control===side?1.25:.6));
    if(!p.active&&p.pressure===0){p.seconds=0;p.beats=0;}
   }
   if(!p.active&&p.pressure>=45&&p.seconds>=30&&p.beats>=2){
    p.active=true;
    events.push(receipt(T,'tag_isolation',{side,worker:w.worker.id,by:opp.worker.id,corner:attack,pressure:Math.round(p.pressure)}));
    lines.push(isolationLine(T,opp.worker.short+' keeps '+w.worker.short+' in the wrong half of the ring, away from '+partner(T,side).worker.short+'.'));
   }else if(p.active&&p.pressure<=12){
    events.push(receipt(T,'tag_isolation_break',{side,worker:w.worker.id,by:opp.worker.id,corner:attack}));
    lines.push(isolationLine(T,w.worker.short+' has finally worked clear of the opposing corner.'));
    Object.assign(p,freshIsolation(w.worker.id));
   }
  }
 }
 // One attempted tag is one chance to intercept. Keep the request alive so
 // it can be earned on a later exchange; a max of two cutoffs per request
 // and a recovery interval prevent repeated near-corner loops.
 function interceptTag(T,a){
  const M=T.M,side=a.side,p=isolation(T,side),victim=legal(T,side),attack=other(side),opp=legal(T,attack),req=T.requests[side];
  if(!p.active||p.pressure<35||!req||a.from!==victim.worker.id||M.t>=M.len-75||
     (req.cutoffs||0)>=2||opp.injury||opp.stamina<18)return null;
  const extra=attack==='w'?(objectiveTuning(T)?.cutoff||0):0;
  const chance=clamp(.18+p.pressure/180+(opp.worker.psych-victim.worker.psych)/300+chemEdge(T,attack,500)+(T.tactics?.[attack]?.cutoff||0)+extra+.13*teamworkEdge(T,attack)-.20*teamworkEdge(T,side),.18,.70+extra);
  if(roll(T,'intercept:'+side+':'+p.attempts)>=chance)return null;
  rest(T,5);M.t+=5;victim.location='ring';victim.stamina=clamp(victim.stamina-2);opp.stamina=clamp(opp.stamina-1);
  M[side+'St']=victim.stamina;M[attack+'St']=opp.stamina;
  req.cutoffs=(req.cutoffs||0)+1;req.retryAt=M.t+12;req.lastDenied=M.t;
  p.cutoffs++;p.pressure=clamp(p.pressure+8);
  T.approach=null;
  // Both are still legal; the opponent has intercepted the route, not
  // completed a different wrestling move or landed an invented injury.
  M.story.control=attack;M.story.position='standing';M.story.down=null;Graph.resetPhysical(M);
  M.graph.node=null;M.graph.consecutive=0;M.graph.lastTags=[];
  M.mom=attack==='w'?Math.max(18,M.mom):Math.min(-18,M.mom);
  const e=receipt(T,'tag_cutoff',{side,from:a.from,to:a.to,by:opp.worker.id,corner:attack,pressure:Math.round(p.pressure),attempt:p.attempts});
  return frame(T,'tag_cutoff',[isolationLine(T,tagCall(T,'cutoff',{A:victim.worker.short,B:partner(T,side).worker.short,D:opp.worker.short}),'crowd'),
   isolationLine(T,partner(T,side).worker.short+' still has a hand out on the apron. There has been no legal tag.')],[e]);
 }
 function saveRng(T){T.M.rState=T.M.r.getState();}
 function remember(T,side){
  const M=T.M,p=legal(T,side),g=M.graph;
  p.worker=clone(M[side]);p.stamina=M[side+'St'];
  p.injury=side==='w'?M.injury:(M.foeHurt?Math.max(1,p.injury):p.injury);
  p.injuryPart=side==='w'?M.injuryPart:M.foeInjuryPart;
  if(side==='w')p.workingHurt=!!M.workingHurt;
  if(side==='w')p.cooperation={comply:M.comply,listen:M.listen,resent:M.resent,offScript:M.offScript};
  for(const key of PERSONAL_GRAPH)if(g[key]?.[side]!==undefined)p.graph[key]=clone(g[key][side]);
  // Damage worked across the whole match, for the rating, not just the legal pair.
  g.matchDamage=Object.values(T.people).reduce((n,x)=>n+(Number(x.graph?.damage)||0),0);
 }
 function bind(T,side){
  const M=T.M,p=legal(T,side);M[side]=p.worker;M[side+'St']=p.stamina;
  if(side==='w'){M.injury=p.injury;M.injuryPart=p.injuryPart;M.workingHurt=p.workingHurt;Object.assign(M,p.cooperation);}
  else{M.foeHurt=!!p.injury;M.foeInjuryPart=p.injuryPart;}
  M.fit=T.pairFits[T.legal.w+'|'+T.legal.f];
  for(const key of PERSONAL_GRAPH){
   M.graph[key]??={};
   if(p.graph[key]!==undefined)M.graph[key][side]=clone(p.graph[key]);else delete M.graph[key][side];
  }
 }
 function rest(T,dt){
  if(!(dt>0))return;
  for(const side of ['w','f']){
   legal(T,side).activeSeconds+=dt;
   const p=partner(T,side);p.restSeconds+=dt;
   // Breathing recovers on the apron; damage, injuries and wear do not.
   p.stamina=Math.min(p.ceiling,p.stamina+dt*.055*(p.injury ? .45 : 1));
  }
 }
 function receipt(T,id,extra={}){
  const e={seq:++T.serial,id,t:T.M.t,participants:{...T.legal},...extra};
  T.events.push(e);return e;
 }
 // Read-only construction from the complete identity-stamped tag tape.
 // Do not reward a scheduled arc, ordinary contact, posing, or a called
 // move that did not land. All bonuses are bounded across the match.
 function performance(T){
  const tape=T.events||[],bySeq=new Map(tape.map(e=>[e.seq,e]));
  const sides={};
  for(const side of ['w','f']){
   const o=other(side),ids=T.sides[side].members,mine=tape.filter(e=>e.side===side);
   const contacts=mine.filter(e=>e.id==='tag_contact'&&e.refereeSaw&&ids.includes(e.from)&&ids.includes(e.to)&&e.from!==e.to&&e.before?.[side]===e.from&&e.after?.[side]===e.to);
   const isolations=mine.filter(e=>e.id==='tag_isolation'&&ids.includes(e.worker));
   const cutoffs=mine.filter(e=>e.id==='tag_cutoff'&&ids.includes(e.from));
   const hot=contacts.filter(e=>e.hot&&e.escapedIsolation?.seconds>=30&&mine.some(q=>q.id==='tag_isolation'&&q.worker===e.from&&q.seq<e.seq)&&mine.some(q=>q.id==='tag_hope'&&q.worker===e.from&&q.partner===e.to&&q.seq<e.seq));
   const rallies=mine.filter(e=>e.id==='tag_comeback_start'&&hot.some(q=>q.to===e.worker&&q.seq<e.seq&&q.t===e.started));
   const payoff=rallies.filter(e=>{
    const end=mine.find(q=>q.id==='tag_comeback_end'&&q.worker===e.worker&&q.started===e.started&&q.seq>e.seq);
    const hits=mine.filter(q=>q.id==='tag_comeback_hit'&&q.worker===e.worker&&q.seq>e.seq&&(!end||q.seq<end.seq)&&q.t<=e.until);
    const actual=new Set(hits.filter(h=>{const src=bySeq.get(h.sourceSeq);return src?.graph&&src.seq>e.seq&&src.seq<h.seq&&src.id===h.move&&src.preControl===side&&src.control===side&&src.participants?.[side]===e.worker&&src.participants?.[o]===e.against&&['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!src[k]||src[k]==='landed');}).map(h=>h.sourceSeq));
    return actual.size>=2;
   });
   const tandem=mine.filter(e=>e.id==='double_team'&&e.by?.length===2&&new Set(e.by).size===2&&e.by.every(id=>ids.includes(id))&&T.sides[o].members.includes(e.on)&&contacts.some(q=>q.seq<e.seq&&q.t===e.t&&q.from===e.by[0]&&q.to===e.by[1]));
   const saves=mine.filter(e=>e.id==='partner_save'&&ids.includes(e.saver)&&ids.includes(e.defender)&&e.saver!==e.defender&&e.participants?.[side]===e.defender&&e.participants?.[o]===e.attacker);
   const distinct=new Set(tandem.map(e=>e.moveKey||e.move)).size;
   const seconds=ids.map(id=>Math.max(0,T.people[id].activeSeconds||0));
   const active=Math.min(...seconds)>=Math.min(25,(T.M.len||600)*.08);
   const rotations=contacts.filter(e=>e.maintainedIsolation&&T.sides[o].members.includes(e.maintainedIsolation)&&tape.some(q=>q.id==='tag_isolation'&&q.worker===e.maintainedIsolation&&q.seq<e.seq)).length;
   const stale=tandem.length-distinct;
   sides[side]={team:T.sides[side].id,name:T.sides[side].name,tags:contacts.length,isolations:isolations.length,cutoffsSuffered:cutoffs.length,
    cutoffsMade:tape.filter(e=>e.id==='tag_cutoff'&&e.side===o&&ids.includes(e.by)).length,
    hotTags:hot.length,comebacks:rallies.length,payoffs:payoff.length,rotations,
    tandems:tandem.length,distinctTandems:distinct,trademarks:tandem.filter(e=>e.signature).length,
    saves:saves.length,refusals:mine.filter(e=>e.id==='tag_refused').length,interference:mine.filter(e=>e.id==='illegal_interference').length,...(T.M.o.stip?{legalInterference:mine.filter(e=>e.id==='legal_interference').length}:{}),
    bothWorked:active,repeatedTandems:stale,workers:ids.map((id,i)=>({id,name:T.people[id].worker.short,seconds:Math.round(seconds[i]),tagsIn:T.people[id].tagsIn||0,saves:T.people[id].saves||0}))};
  }
  const sum=k=>sides.w[k]+sides.f[k],parts=[];
  if(sum('payoffs'))parts.push(['tag-comeback','Earned tag comebacks',Math.min(.16,sum('payoffs')*.08)]);
  if(sum('rotations'))parts.push(['tag-pressure','Sustained corner control',Math.min(.08,sum('rotations')*.04)]);
  if(sum('distinctTandems'))parts.push(['tag-tandem','Distinct double-team offence',Math.min(.08,sum('distinctTandems')*.04)]);
  if(sum('saves'))parts.push(['tag-save','Partner saves',Math.min(.04,sum('saves')*.02)]);
  // A repeat is not automatically bad, but repeatedly using only one
  // combination instead of varied teamwork should not farm stars.
  const stale=Math.max(0,sum('repeatedTandems')-1);
  if(stale)parts.push(['tag-repeat','Repeated combinations',-Math.min(.08,stale*.02)]);
  return {version:1,sides,parts,score:Math.round(parts.reduce((n,p)=>n+p[2],0)*100)/100};
 }
 // At most one additional colour observation per frame, drawn only from
 // the witnessed tape or a snapshot of the partnership before the bell.
 function tagColour(T,kind,lines,events){
  const short=id=>T.people[id]?.worker.short||'',past=(e,p)=>T.events.filter(q=>q.seq<e.seq&&p(q));
  const say=(key,choices)=>[{t:E.fmt(T.M.t),kind:'story',who:'colour',textureId:'tag-context-'+key,text:words(T,key,choices)}];
  if(kind==='entrance'){
   const side=lines.find(l=>l.tagEntranceSide)?.tagEntranceSide;if(!side)return [];
   const ctx=T.broadcastContext?.[side],name=T.sides[side].name,identity=T.tactics?.[side];
   if(ctx?.reunited)return say('reunion',[name+' have worked together before, split, and come back together.']);
   if(ctx?.matches===0)return say('debut',[name+' have no recorded matches together yet. Tonight we see how they work as a pair.',name+' are an untested pairing in this career. How they coordinate matters as much as individual ability.']);
   if(ctx?.matches>=3&&Number.isFinite(ctx.wins))return say('record',[name+' have '+ctx.wins+' wins from '+ctx.matches+' recorded bouts together.',name+' come in with '+ctx.matches+' recorded team matches and '+ctx.wins+' wins.']);
   if(identity)return say('identity',[name+' favour '+identity.name.toLowerCase()+' tactics. Watch how they use the corners.',name+' are most comfortable with '+identity.name.toLowerCase()+' tactics.']);
   return [];
  }
  if(kind==='finish'){
   const r=T.final,side=r?.winnerSide,stats=r?.performance?.sides?.[side];if(!stats||!r.scorer)return [];
   const name=T.sides[side].name;
   if(stats.saves&&r.scorer)return say('finish-save',[name+' survived an interrupted count earlier. '+short(r.scorer)+' gets the decision, but that save mattered.']);
   if(stats.payoffs)return say('finish-rally',[name+' made their escape count. That was a real burst of offence after the hot tag.','There was a genuine comeback from '+name+' after that isolation.']);
   if(stats.rotations)return say('finish-control',[name+' kept the pressure on through their rotations. That is proper tag wrestling.']);
   if(stats.trademarks)return say('finish-trademark',[name+' brought out their trademark combination tonight.']);
   if(!stats.bothWorked)return say('finish-stint',[short(r.scorer)+' gets the decision, but one member of that team spent very little time as the legal wrestler.']);
   return [];
  }
  const e=['tag_refused','tag_cutoff','partner_save','illegal_interference','legal_interference','double_team','tag_contact','tag_hope','tag_escape_opening','tag_denied','tag_comeback_end','tag_isolation','tag_isolation_break'].map(id=>events.find(q=>q.id===id)).find(Boolean);
  if(!e||!['w','f'].includes(e.side))return [];
  const side=e.side,name=T.sides[side].name,from=short(e.from),to=short(e.to);
  if(e.id==='tag_refused'){
   if(past(e,q=>q.id==='tag_refused'&&q.side===side&&q.to===e.to).length)return say('repeat-refusal',[to+' has turned down '+from+' again. The same problem keeps surfacing.','That is another refused tag from '+to+'; '+from+' is still legal.']);
   return say('refusal',[from+' cannot simply leave the ring. '+to+' has to accept the tag.','Whatever is going on between them, '+from+' still has a match to wrestle.']);
  }
  if(e.id==='tag_cutoff'){
   const last=T.events.findLast(q=>q.id==='tag_contact'&&q.side===side&&q.seq<e.seq)?.seq||0;
   const n=past(e,q=>q.id==='tag_cutoff'&&q.from===e.from&&q.seq>last).length;
   return say('cutoff',n?[from+' has been stopped '+(n+1)+' times in this stint. '+to+' is still waiting.','They keep closing that route before '+from+' can make contact.']:['Good positioning by '+short(e.by)+'. '+from+' never got a legal hand to '+to+'.','That is the difference between reaching the corner and making the tag.']);
  }
  if(e.id==='partner_save'){
   const n=past(e,q=>q.id==='partner_save'&&q.side===side&&q.saver===e.saver).length;
   if(n)return say('repeat-save',[short(e.saver)+' has had to rescue the team again. '+(n+1)+' saves now.','Another count interrupted by '+short(e.saver)+'.']);
   if(T.people[e.defender]?.stamina<30)return say('save-tired',[short(e.defender)+' is running on very little energy. '+short(e.saver)+' has bought them another chance.']);
   return say('save-cover',[short(e.attacker)+' had the cover, but '+short(e.saver)+' was in time to stop it.','That was '+short(e.saver)+' keeping '+name+' in the match, not a kick-out by '+short(e.defender)+'.']);
  }
  if(e.id==='legal_interference')return say('interference-legal',[short(e.by)+' is allowed to intervene under tonight’s rules. '+short(e.on)+' still has to deal with the consequences.']);
  if(e.id==='illegal_interference'){
   const n=past(e,q=>q.id==='illegal_interference'&&q.by===e.by).length;
   return e.refereeSaw?say('interference-seen',[short(e.by)+' has been caught by the referee. '+short(e.on)+' took the shot, but there is a warning now.','The referee saw '+short(e.by)+' reach in. That is a warning, not a disqualification.']):
    n?say('interference-repeat',[short(e.by)+' has got involved from the apron again. '+short(e.on)+' is the one paying for it.']):
    say('interference-unseen',[short(e.on)+' has to contend with '+short(e.by)+' on the apron as well as the legal opponent.','The referee missed '+short(e.by)+' getting involved there.']);
  }
  if(e.id==='double_team'&&e.signature)return say('trademark',[name+' have worked on that combination together. '+short(e.on)+' was on the receiving end tonight.','That is a team trademark from '+name+', not one wrestler’s individual finish.']);
  if(e.id==='double_team'&&!e.signature){
   if(past(e,q=>q.id==='double_team'&&q.side===side&&q.move===e.move).length)return say('repeat-tandem',[name+' have gone back to the same combination.','We have seen that combination from '+name+' earlier tonight.']);
   if(e.effect?.damage>=2)return say('tandem-control',['Both partners contributed to that takedown. '+short(e.on)+' took the impact.','That was coordination rather than a single wrestler doing all the work.']);
   if(e.effect?.crowd>=5)return say('tandem-spectacle',[name+' timed that high-impact exchange together.','The crowd just saw both partners working in sync.']);
   return say('tandem-timing',[short(e.by?.[0])+' and '+short(e.by?.[1])+' found the timing for that combination. '+short(e.on)+' took the impact.','A coordinated exchange from '+name+'; now the legal wrestler must follow up.']);
  }
  if(e.id==='tag_contact'){
   if(e.hot&&e.escapedIsolation?.cutoffs)return say('hot-after-cutoff',[from+' has finally escaped after '+e.escapedIsolation.cutoffs+' intercepted tag attempt'+(e.escapedIsolation.cutoffs===1?'':'s')+'.','After those denied tags, '+to+' is finally legal.']);
   if(e.coordinatedHandover)return say('coordinated-handover',[from+' has handed the initiative to '+to+' without giving the opposition time to reset.','That is a well-timed exchange from '+name+'. '+to+' takes over the pressure.']);
   if(e.maintainedIsolation)return say('rotation-pressure',[name+' have changed wrestlers without letting '+short(e.maintainedIsolation)+' escape.','The legal wrestler changes; the pressure on '+short(e.maintainedIsolation)+' stays.']);
   if(!e.hot&&T.people[e.from]?.stamina<35)return say('relief',[from+' needed that rest. '+to+' takes over legally.','That gives '+from+' a chance to recover on the apron.']);
   if(!e.hot&&T.people[e.to]?.tagsIn===1)return say('first-tag',[to+' gets their first tag into the match.','Now we get to see '+to+' in the ring as the legal wrestler.']);
   const denied=past(e,q=>q.id==='tag_refused'&&q.from===e.from&&q.to===e.to);
   if(!e.hot&&denied.length&&!past(e,q=>q.id==='tag_contact'&&q.side===side&&q.seq>denied.at(-1).seq).length)return say('accepted-after-refusal',[to+' accepts the tag this time. '+from+' was left in there on the earlier attempt.']);
  }
  if(e.id==='tag_hope'&&e.attempt>1)return say('hope-again',[short(e.worker)+' is trying that escape again. The hand is still there.','Another chance for '+short(e.worker)+' to reach '+short(e.partner)+'.']);
  if(e.id==='tag_denied'){
   const req=T.requests[side],wait=req?T.M.t-req.at:0;
   const n=past(e,q=>q.id==='tag_denied'&&q.from===e.from&&q.t>=(req?.at??Infinity)).length;
   if(wait>=90&&n===2)return say('long-wait',[from+' has been looking for that tag for well over a minute.','The longer '+from+' stays in there, the more important that next exchange becomes.']);
  }
  if(e.id==='tag_escape_opening'&&e.cutoffs>0)return say('escape-route',[from+' has finally found room to turn towards '+to+'. The tag itself still has to be made.','That is an opening after the earlier cutoffs, but '+from+' is still the legal wrestler.']);
  if(e.id==='tag_comeback_end'){
   if(e.hits===0&&e.reason==='counter')return say('rally-denied',[short(e.worker)+' never got that comeback going. '+short(e.against)+' found an answer immediately.']);
   if(e.reason==='counter'&&e.hits>0)return say('rally-stopped',[short(e.worker)+' got some offence in after the hot tag, but '+short(e.against)+' has stopped the run.']);
   if(e.reason==='payoff'&&e.hits>=3)return say('rally-paid-off',[short(e.worker)+' turned the escape into sustained offence. That is a hot tag doing its job.','The tag was only the start. '+short(e.worker)+' made the initiative count.']);
   if(e.reason==='spent')return say('rally-spent',[short(e.worker)+' has used up that burst of energy. The team has to manage the next stint.']);
  }
  if(e.id==='tag_isolation_break')return say('isolation-break',[short(e.worker)+' has worked clear of that corner. It is a chance to escape, not a legal tag yet.']);
  if(e.id==='tag_isolation')return say('isolation-start',[short(e.by)+' has made the distance to the corner the problem for '+short(e.worker)+'.','Keeping '+short(e.worker)+' away from the apron is the point of that pressure.']);
  return [];
 }
 // A team can return to the layout through a genuinely performed named
 // spot, or through a legal exchange by the wrestler who acknowledged the call.
 function observeLayoutReturn(T,lines,events){
  const M=T.M,q=M.tagLayoutReturn;if(!q)return;
  const evidence=M.ringsideEvidence?.[q.index];if(!evidence){delete M.tagLayoutReturn;return;}
  const named=q.spotKey?T.calledSpots?.find(x=>x.key===q.spotKey&&x.slot===q.slot):null;
  const event=events.find(e=>named?named.delivered?.seq===e.seq&&named.delivered.t>=q.at:
   e.graph&&e.t>q.at&&e.participants?.w===q.actor&&Graph.A[e.id]&&
   (Graph.A[e.id].reverse?e.preControl==='f'&&e.control==='w':e.preControl==='w'&&e.control==='w')&&
   !e.botched&&!e.blocked&&!Graph.A[e.id].blockOf&&
   ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]===(Graph.A[e.id].reverse?'counter':'landed')));
  if(event){
   evidence.status='witnessed';evidence.action=event.id;evidence.atAction=event.t;evidence.worker=q.actor;
   const p=T.people[q.actor];if(p?.cooperation){p.cooperation.offScript=null;p.cooperation.comply=clamp(p.cooperation.comply+15);}
   if(T.legal.w===q.actor){M.offScript=null;M.comply=p.cooperation.comply;}
   lines.push({t:E.fmt(M.t),kind:'agent',who:'runner',text:'Road agent: '+(named?'The agreed spot has been delivered.':'The instruction is followed by a real legal exchange.')});
   delete M.tagLayoutReturn;
  }else if(M.t-q.at>=90||M.done||M.final){
   evidence.status='unfulfilled';evidence.worker=q.actor;lines.push({t:E.fmt(M.t),kind:'agent',who:'runner',text:'Road agent: No witnessed return to the requested layout.'});delete M.tagLayoutReturn;
  }
 }
 function frame(T,kind,lines,events=[]){
  if(events.some(e=>['tag_contact','tag_refused','tag_cutoff'].includes(e.id)))observeSequences(T,events,false,lines);
  observeLayoutReturn(T,lines,events);
  if(!T.done)T.M.tagConstruction=performance(T);
  const f={kind,at:T.M.t,legal:{...T.legal},lines:[...lines,...tagColour(T,kind,lines,events)].map(l=>typeof l==='string'?{t:E.fmt(T.M.t),text:l,kind:'story'}:kind==='finish'||l.stipCue?.side?{...l,finishPair:{...T.legal}}:l),events};
  T.log.push(...f.lines);T.log=T.log.slice(-300);T.lastFrame=f;saveRng(T);return f;
 }
 function pendingMove(M){return ['pendingAerial','pendingGrapple','pendingStrike','pendingContact'].some(k=>M.graph[k]);}
 function canApproach(T,side){
  const M=T.M,p=M.story,g=M.graph;
  return !T.done&&M.stage==='live'&&!M.decision&&M.t<M.len-35&&!pendingMove(M)&&
   p.position==='standing'&&!p.down&&(p.control===side||p.control==='neutral')&&
   (!g.physical||g.physical.area==='ring')&&!g.physical?.grip;
 }
 // A wrestler can retreat from an unheld standing exchange without first
 // winning an offensive move. After sustained denials, let the oldest
 // request try that route. Never escape a live hold, a grounded position,
 // an attempted move, the floor or the closing finish.
 function canBreakAway(T,side){
  const M=T.M,p=M.story,g=M.graph,req=T.requests[side];
  if(!req||req.from!==T.legal[side]||req.to!==partner(T,side).worker.id||
     M.t<(req.retryAt||0)||M.t<(req.escapeAt||0)||M.t>=M.len-(req.finishPrep&&(T.finishRescue||protectedCastRoute(T)||dqCastRoute(T)||T.lateCastRescue)?45:75)||
     M.stage!=='live'||M.decision||T.done||pendingMove(M)||
     p.position!=='standing'||p.down||p.control!==other(side)||
     g.physical?.area!=='ring'||g.physical?.grip||
     ['w','f'].some(s=>g.physical?.locations?.[s]!=='ring'))return false;
  if(T.comeback?.side===other(side)&&!comebackStatus(T))return false;
  const wait=req.finishPrep?45:quickFire(T)?35:side==='w'&&showcase(T,'comeback')&&layoutPhase(T)===2?35:layoutIntent(T)?.escape===side?65:100;
  return (req.cutoffs||0)>=2||M.t-req.at>=Math.max(25,wait-Math.round(30*teamworkEdge(T,side)));
 }
 function breakAway(T,side){
  const M=T.M,req=T.requests[side],p=legal(T,side),q=partner(T,side),opp=legal(T,other(side));
  rest(T,4);M.t+=4;p.stamina=clamp(p.stamina-1);M[side+'St']=p.stamina;
  req.escapeAt=M.t+35;
  // This is a timed, physically possible disengagement, not an attack,
  // automatic tag or transfer of legal status. The tag still needs a
  // separate approach and contact (and can be refused or intercepted).
  M.story.control='neutral';M.story.position='standing';M.story.down=null;
  M.mom=Math.round(M.mom*.5);Graph.resetPhysical(M);
  M.graph.node=null;M.graph.consecutive=0;M.graph.lastTags=[];
  const e=receipt(T,'tag_escape_opening',{side,from:p.worker.id,to:q.worker.id,by:opp.worker.id,cutoffs:req.cutoffs||0,wait:M.t-req.at});
  return frame(T,'tag_escape_opening',[isolationLine(T,p.worker.short+' backs away from '+opp.worker.short+' and finds room to turn towards '+q.worker.short+'.')],[e]);
 }
 // The player may withdraw a queued exchange, but cannot rewind an approach
 // that has already started. Holding explicitly switches off automatic tags.
 function setInterferenceChoice(T,value){if(T.done||T.M.decision||T.intervention||![true,false,0,1].includes(value))return false;T.askInterference=!!value;return true;}
 function setRescueChoice(T,value){if(T.done||T.M.decision||T.intervention||![true,false,0,1].includes(value))return false;T.askRescue=!!value;return true;}
 function setCounterChoice(T,value){if(T.done||T.M.decision||T.intervention||![true,false,0,1].includes(value))return false;T.askCounter=!!value;return true;}
 function canHoldTag(T){return !T.done&&T.M.stage==='live'&&!T.M.decision&&!T.intervention&&!!T.requests.w&&T.approach?.side!=='w';}
 function holdTag(T){
  if(!canHoldTag(T))return false;
  T.requests.w=null;T.auto.w=false;saveRng(T);return true;
 }
 // A request is not an executed move. Use the existing evidence lifecycle
 // and the recipient at the moment of the call, even after a legal rotation.
 function liveCallFeedback(T){
  const q=T.lastRingsideCall;if(!q)return null;
  const e=q.evidenceIndex==null?null:T.M.ringsideEvidence?.[q.evidenceIndex];
  const label=E.CALLS[q.id]?.name||q.id,worker=T.people[q.worker]?.worker.short||'Legal wrestler';
  const state=q.ignored?'ignored':e?.status||'accepted';
  const descriptions={ignored:'Ignored the call',accepted:'Call acknowledged; no further evidence recorded',pending:q.id==='big'?'Queued — waiting for a legal opening':q.id==='sheet'?'Acknowledged — waiting for a witnessed return':'Acknowledged — watching the next exchanges',witnessed:'Qualifying action witnessed',unavailable:'No legal opening — call returned',botched:'Attempt made but not delivered',unfulfilled:'No witnessed return to the layout','no-offence':'No qualifying attack witnessed',responded:'Crowd responded',flat:'Crowd did not grow louder',applied:q.id==='home'?'Match length shortened':'Tempo change applied'};
  return {id:q.id,worker:q.worker,state,text:label+' → '+worker+' · '+(descriptions[state]||state)+(e?.action&&Graph.A[e.action]?' · '+Graph.A[e.action].name:'')};
 }
 function tagControls(T){
  const req=T.requests.w,approaching=T.approach?.side==='w',from=legal(T,'w').worker.short,to=partner(T,'w').worker.short;
  const requested=!!req||approaching,canTag=!T.done&&T.M.stage==='live'&&!T.M.decision&&!T.intervention&&!requested;
  return {canSetInterventions:!T.done&&!T.M.decision&&!T.intervention,askCounter:!!T.askCounter,askRescue:!!T.askRescue,askInterference:!!T.askInterference,auto:!!T.auto.w,requested,canTag,canHold:canHoldTag(T),from,to,tagStatus:T.M.decision?'Resolve the ringside decision first':T.intervention?'Intervention selected — awaiting execution':approaching?from+' is approaching '+to+' — exchange committed':req?from+' → '+to+' requested — waiting for an opening':T.done?'Match finished':T.M.stage!=='live'?'Before the bell':T.M.decision?'Resolve the ringside decision first':T.auto.w?'Automatic tags enabled':'Holding '+from+' legal — automatic tags off'};
 }
 function requestTag(T,side='w',origin='manual'){
  if(!['w','f'].includes(side)||T.done||T.M.stage!=='live'||T.M.decision||T.intervention)return false;
  if(T.requests[side]||T.approach?.side===side)return false;
  T.requests[side]={from:T.legal[side],to:partner(T,side).worker.id,at:T.M.t,lastDenied:T.M.t,...(T.finishOpponent&&T.finisher?{origin}: {})};
  saveRng(T);return true;
 }
 // When partners call for a tag: quick tags keep both fresh, long stints build a
 // story around one wrestler. Times in seconds in the ring; stamina below which to tag.
 const RHYTHM={quick:{min:40,tired:70,max:70},normal:{min:65,tired:55,max:105},long:{min:90,tired:40,max:150}};
 function difficultFinish(T){
  return !!T.finisher&&!!T.finishOpponent&&['finisher_reversed','limb_finish'].includes(T.M.o.tagPlan?.finishRoute);
 }
 // A winning reversal with no established pair is especially vulnerable to
 // a late tag. Escalate only if the actual cast is still wrong at the
 // preparation checkpoint; do not disturb an already working exchange.
 function winningReversalRisk(T){
  const M=T.M;
  return M.o.tagPlan?.finishRoute==='reversal_finisher'&&T.finisher&&T.finishOpponent&&
   M.stage==='live'&&M.t>=M.len-Math.min(300,M.len*.32)&&
   (T.legal.w!==T.finisher||T.legal.f!==T.finishOpponent);
 }
 // These routes already have a valid terminal method. The principal
 // delivery failure is the wrong legal cast at the terminal beat.
 function protectedCastRoute(T){
  const route=T.M.o.tagPlan?.finishRoute;
  // Short tights bouts also need the agreed pinning pair assembled before
  // the final minute. Treat this as preparation, never force a legal tag.
  return ['feet_on_ropes','rope_rollup','slow_count'].includes(route)||
   route==='tights'&&T.M.len<=600&&!!T.finisher&&!!T.finishOpponent;
 }
 // A booked disqualification has a real perpetrator and recipient, just
 // like a pin. Prepare the named legal pair without encouraging fouls
 // before the terminal route or changing the referee's incident rules.
 function dqCastRoute(T){
  // Short bouts already have a compact closing policy; extra early
  // rotations can consume the very runway they were meant to protect.
  return (T.M.len>600||chairWinCast(T))&&['win_dq','lose_dq'].includes(T.M.o.finish)&&!!T.M.o.tagPlan?.finishRoute;
 }
 // A named chair-DQ win needs the victim and perpetrator together. Give
 // this route more runway even in a short bout; other DQ routes keep P5I.
 function chairWinCast(T){
  return T.M.len<=660&&T.M.o.finish==='win_dq'&&T.M.o.tagPlan?.finishRoute==='dq_chair_f'&&!!T.finisher&&!!T.finishOpponent;
 }
 function lateCastRisk(T){
  const M=T.M;
  // Restrict extra late recovery to evidence-led or already supported
  // protected routes; a routine clean/dirty pin needs no extra setup.
  const route=M.o.tagPlan?.finishRoute;
  return !!T.finisher&&!!T.finishOpponent&&M.stage==='live'&&M.len>=720&&
   (protectedCastRoute(T)||dqCastRoute(T)||['reversal_finisher','finisher_reversed','limb_finish','submission_defeat','injury_gives'].includes(route))&&
   M.t>=M.len-140&&M.t<M.len-35&&
   (T.legal.w!==T.finisher||T.legal.f!==T.finishOpponent);
 }
 function finishRendezvous(T){
  const M=T.M,route=M.o.tagPlan?.finishRoute;
  if(!T.finisher||!T.finishOpponent||M.stage!=='live')return null;
  const rescue=route==='reversal_finisher'&&(winningReversalRisk(T)||T.finishRescue===true);
  if(!rescue&&!protectedCastRoute(T)&&!dqCastRoute(T)&&!T.lateCastRescue&&!['finisher_reversed','submission_defeat','injury_gives'].includes(route))return null;
  const shortTights=route==='tights'&&M.len<=600;
  // Give the named pair more runway in short bouts without bypassing legal tags.
  const start=M.len-(chairWinCast(T)?Math.min(300,M.len*.40):shortTights?Math.min(300,M.len*.50):Math.min(rescue?300:240,M.len*.32));
  if(M.t<start||M.t>=M.len-35)return null;
  return {w:T.finisher,f:T.finishOpponent};
 }
 function autoTags(T){
  const M=T.M,closing=M.t>=M.len-75,advice=objectiveAdvice(T);
  if(winningReversalRisk(T))T.finishRescue=true;
  if(lateCastRisk(T))T.lateCastRescue=true;
  for(const side of ['w','f']){
   const p=legal(T,side),q=partner(T,side),base=RHYTHM[T.style?.[side]]||RHYTHM.normal,intent=layoutIntent(T);
   const rotates=intent?.rotate===side||intent?.rotate==='both',holds=intent?.hold===side&&M.story.control===other(side)&&!p.injury&&p.stamina>30;
   const fast=quickFire(T),r=fast?{min:Math.max(20,base.min-40),tired:Math.max(65,base.tired),max:Math.max(42,base.max-55)}:{min:Math.max(30,base.min+(rotates?-15:holds?15:0)),tired:base.tired,max:Math.max(50,base.max+(rotates?-25:holds?20:0))};
   if(!T.auto[side])continue;
   const cast=finishRendezvous(T),req=T.requests[side];
   // A routine rotation requested before the closing rendezvous can be
   // withdrawn before the approach begins. Manual calls, signed spots,
   // actual isolation escapes and committed approaches are never cancelled.
   if(cast&&req?.origin==='routine'&&req.from===cast[side]&&T.approach?.side!==side&&!p.injury&&p.stamina>=38&&!isolationView(T)[side].active){
    T.requests[side]=null;
   }
   if(T.requests[side]){if(cast&&T.requests[side].to===cast[side]&&T.requests[side].origin!=='manual')T.requests[side].finishPrep=true;continue;}
   if(T.comeback?.side===side&&!comebackStatus(T))continue;
   if(cast&&p.worker.id!==cast[side]&&q.worker.id===cast[side]&&!q.injury&&q.stamina>=30&&M.t-p.enteredAt>=20){
    if(requestTag(T,side,'finish'))T.requests[side].finishPrep=true;continue;
   }
   if(cast&&p.worker.id===cast[side]&&!p.injury&&p.stamina>=38&&!isolationView(T)[side].active&&(M.t-p.enteredAt<r.max+105||(protectedCastRoute(T)||dqCastRoute(T)||T.lateCastRescue)&&M.t>=M.len-(chairWinCast(T)?220:180)))continue;
   // Near the end, work to have the agreed finisher legal, and keep them in.
   const finisher=side==='w'?T.finisher:T.finishOpponent||T.finisherF;
   if(closing&&finisher){
    if(p.worker.id!==finisher&&q.worker.id===finisher&&!q.injury)requestTag(T,side,'finish');
    continue;
   }
   // A named closing pair needs time to establish its prerequisites.
   // Do not override manual requests, injuries, isolation or emergency tags.
   const hard=difficultFinish(T),prepWindow=hard?Math.min(390,M.len*.50):Math.min(['reversal_finisher','finisher_reversed','limb_finish','submission_defeat','injury_gives'].includes(M.o.tagPlan?.finishRoute)?310:180,M.len*.36);
   if(T.finishOpponent&&M.stage==='live'&&M.o.tagPlan?.finishRoute&&M.t>=M.len-prepWindow&&finisher&&!p.injury&&!q.injury&&!isolationView(T)[side].active){
    if(p.worker.id!==finisher&&q.worker.id===finisher&&q.stamina>=35&&M.t-p.enteredAt>=Math.min(r.min,hard?25:35)){
     if(requestTag(T,side,'finish')&&hard)T.requests[side].finishPrep=true;continue;
    }
    // Give the named healthy worker a bounded extra exchange window.
    // A low-stamina or injured wrestler may still leave, and manual calls
    // and genuine isolation are handled before this preference.
    if(p.worker.id===finisher&&p.stamina>Math.max(hard?35:40,r.tired-(hard?20:10))&&M.t-p.enteredAt<r.max+(hard?105:45))continue;
   }
   // A called solo spot can bring the intended partner into the ring, but
   // never override manual tags, a refused tag or the closing finisher.
   const rehearsal=P4EA_TUNING&&P4EB_REACH&&!closing?upcomingSequence(T):null;
   // In a signed solo transfer both corners know the intended legal cast.
   // Use ordinary tag requests to assemble it, not a forced rotation.
   // Only one extra preparation request per side in a rolling 65s period;
   // leave isolation escapes, injuries, manual control and closing intact.
   if(soloNeedsPrep(T,rehearsal)&&!rehearsal.progress.length&&!p.injury&&!q.injury&&p.stamina>=35&&q.stamina>=35&&!isolationView(T)[side].active){
    const desired=side==='w'?rehearsal.from:rehearsal.opponent;
    const prep=rehearsal.preparation??={};
    const window=CALL_WINDOWS[rehearsal.slot],start=window.from*M.len,end=Math.min(window.to*M.len,M.len-75);
    if(M.t<end-35&&p.worker.id!==desired&&q.worker.id===desired&&M.t-p.enteredAt>=Math.min(r.min,35)&&M.t-(prep[side]??-1000)>=65){
     if(requestTag(T,side)){prep[side]=M.t;continue;}
    }
    // Retain a healthy desired worker while the other corner catches up,
    // capped by stint duration and the signed window.
    if(p.worker.id===desired&&p.stamina>Math.max(42,r.tired-10)&&M.t-p.enteredAt<r.max+45&&M.t<Math.min(end-25,Math.max(start+105,p.enteredAt+65)))continue;
   }
   // A negotiated sequence involves the opposing team too. A healthy
   // named opponent can defer an automatic rotation for a short opening
   // opportunity. Never override a request, fatigue, isolation or injury.
   if(P4EC_HANDOVER&&rehearsal&&soloPayoff(rehearsal)&&sequencePair(T,rehearsal)&&!p.injury&&p.stamina>(soloNeedsPrep(T,rehearsal)?38:45)&&!isolationView(T)[side].active&&
      M.t-(T.events.find(e=>e.seq===rehearsal.progress[1])?.t??-1000)<(soloNeedsPrep(T,rehearsal)?40:30))continue;
   if(side==='f'&&rehearsal&&p.worker.id===rehearsal.opponent&&!p.injury&&p.stamina>Math.max(45,r.tired)&&!isolationView(T).f.active&&
      M.t-p.enteredAt<r.max+35&&M.t<Math.max(CALL_WINDOWS[rehearsal.slot].from*M.len+85,p.enteredAt+40))continue;
   const sequence=P4EA_TUNING&&side==='w'&&!closing?(P4EB_REACH?upcomingSequence(T):activeSequence(T)):null;
   if(sequence&&!p.injury&&!q.injury&&q.stamina>=35&&!isolationView(T).w.active){
    const target=sequence.scope==='conditional_team_transfer'&&sequence.progress.length<2?sequence.from:sequence.actor;
    if(!sequence.progress.length&&target===q.worker.id&&(P4EB_REACH||T.legal.f===sequence.opponent)&&M.t-p.enteredAt>=(P4EB_REACH?Math.min(r.min,35):r.min)&&(P4EB_REACH||canApproach(T,side))){
     requestTag(T,side);continue;
    }
    // Briefly retain a healthy legal pair after a real setup, not for an
    // entire phase. Manual requests, injuries and fatigue still win.
    const last=sequence.progress.length?T.events.find(e=>e.seq===sequence.progress.at(-1)):null;
    if((sequencePair(T,sequence)||P4EB_REACH&&target===p.worker.id&&!sequence.progress.length)&&p.stamina>Math.max(45,r.tired)&&M.t-p.enteredAt<r.max+(P4EB_REACH?35:20)&&
       (last&&M.t-last.t<(P4EB_REACH?30:18)||!last&&M.t<Math.max(CALL_WINDOWS[sequence.slot].from*M.len+(P4EB_REACH?85:P4EB_DELIVERY?60:30),P4EB_REACH?(p.enteredAt||0)+45:0))&&
       sequence.steps[sequence.progress.length]?.kind!=='tag')continue;
   }
   const transfer=side==='w'&&!closing?activeTransfer(T):null;
   if(transfer&&sequencePair(T,transfer)&&transfer.progress.length===1&&!q.injury&&q.stamina>=25&&canApproach(T,side)){
    requestTag(T,side);continue;
   }
   const planned=side==='w'&&!closing&&!transfer?currentCall(T):null;
   if(planned&&(planned.actor===q.worker.id||!planned.actor&&M.story.control===side&&p.stamina>=15&&!p.injury)&&!q.injury&&q.stamina>=25&&M.t-p.enteredAt>=r.min){requestTag(T,side);continue;}
   // Do not prolong an isolated stint merely to meet the layout.
   // A fresh partner can offer an escape as soon as the closing objective
   // becomes due, regardless of the normal minimum stint length.
   if(side==='w'&&showcase(T,'comeback')&&advice?.phase===2&&isolationView(T).w.active&&
      !q.injury&&q.stamina>=35&&q.stamina>=p.stamina+5){requestTag(T,side);continue;}
   if(wantsObjectiveTag(T,side,advice)){requestTag(T,side);continue;}
   if(TP13A_TUNING&&side==='w'&&protectCalledPerformer(T,planned))continue;
   // Quick-fire teams rotate on a safe opportunity even after the phase
   // objective has been met. Never bring in an injured or depleted partner.
   if(fast&&!q.injury&&q.stamina>=35&&q.stamina>=p.stamina-20&&M.t-p.enteredAt>=r.min&&
      (canApproach(T,side)||M.t-p.enteredAt>=r.max||p.injury)){requestTag(T,side,protectedCastRoute(T)||dqCastRoute(T)?'routine':'manual');continue;}
   // Healthy partners can briefly wait for a real controlled exchange.
   if(side==='w'&&showcase(T,'tandem')&&advice?.tandem==='w'&&!p.injury&&!q.injury&&p.stamina>35&&q.stamina>=35&&q.stamina>=p.stamina-25&&
      !isolationView(T).w.active&&M.t-p.enteredAt<r.max+45&&
      tandemOptions([p.worker,q.worker]).some(o=>tandemLegal(T,side,o,p,q,legal(T,'f'))))continue;
   // Avoid a gratuitous healthy rotation during a fresh partner's rally.
   if(side==='f'&&showcase(T,'comeback')&&T.comeback?.side==='w'&&!comebackStatus(T)&&M.t-T.comeback.started<30&&!p.injury&&p.stamina>50&&M.t-p.enteredAt<r.max+25)continue;
   // Keep building the middle isolation while the wrestler can safely
   // continue; emergency fatigue/injury and all manual/named calls win.
   if(advice?.hold===side&&M.story.control===other(side)&&!p.injury&&p.stamina>45&&M.t-p.enteredAt<r.max+20)continue;
   if(M.t-p.enteredAt>=r.min&&(p.stamina<r.tired||M.t-p.enteredAt>=r.max||p.injury)&&q.stamina>p.stamina-8&&(!fast||!q.injury&&q.stamina>=35))requestTag(T,side,'routine');
  }
 }
 function tagStep(T){
  const M=T.M;
  if(T.approach){
   const a=T.approach,side=a.side,p=legal(T,side),q=partner(T,side),g=M.graph;
   if(a.from!==p.worker.id||a.to!==q.worker.id||p.location!=='corner')throw Error('The legal tag position was lost.');
   if(T.refuse?.[side]===q.worker.id&&roll(T,'refuse:'+side)<.5){
    rest(T,3);M.t+=3;p.location='ring';T.requests[side]=null;T.approach=null;
    const e=receipt(T,'tag_refused',{side,from:p.worker.id,to:q.worker.id});
    return frame(T,'tag_refused',[{t:E.fmt(M.t),kind:'bad',big:true,who:'pbp',text:tagCall(T,'refusal',{A:p.worker.short,B:q.worker.short})},
     {t:E.fmt(M.t),kind:'story',who:'colour',text:words(T,'vic:refusal',['You cannot win a tag match by leaving your partner stranded.','That is a decision, not a missed hand.','Whatever their differences, the legal wrestler has to stay in there.'])}],[e]);
   }
   const cutoff=interceptTag(T,a);if(cutoff)return cutoff;
   rest(T,4);M.t+=4;remember(T,'w');remember(T,'f');
   p.tagsOut++;p.location='apron';q.tagsIn++;q.enteredAt=M.t;q.location='ring';q.stint={damage:q.graph.damage||0,stamina:q.stamina};
   // A hot tag with the advantage: both partners can hit one tandem move on a
   // standing opponent before the outgoing partner leaves the ring.
   const o=other(side),opp=legal(T,o),hadControl=M.story.control===side&&M.story.position==='standing'&&!M.story.down;
   // A hot tag pays off a witnessed isolation and an escape attempt.
   // Tiredness alone, even severe, does not make an ordinary exchange hot.
   const pressure=isolation(T,side),trapped=isolation(T,o);
   const hot=pressure.active&&pressure.seconds>=30&&pressure.beats>=2&&pressure.attempts>=1;
   const canRally=hot&&!q.injury&&q.stamina>=35&&q.stamina>=p.stamina+5&&M.t<M.len-55;
   const keepPressure=hadControl&&trapped.active;
   const endLines=[],endEvents=[];
   if(T.comeback)comebackEnd(T,'rotation',endLines,endEvents);
   const planned=side==='w'?currentCall(T):null;
   const transfer=side==='w'?activeTransfer(T):null;
   const linkedTandem=P4EB_REACH&&transfer?.progress.length===1&&sequencePair(T,transfer)&&transfer.steps[2].kind==='tandem'?T.calledSpots.find(x=>x.slot===transfer.slot&&x.key===transfer.call):null;
   const tandemCall=linkedTandem||(planned&&!planned.actor&&(!transfer||transfer.progress.length===1&&sequencePair(T,transfer))?planned:null);
   const combination=!canRally&&hadControl&&!q.injury&&!p.injury?selectTandem(T,side,p,q,opp,tandemCall):null;
   const objectiveTandem=objectiveAdvice(T)?.tandem===side;
   const chance=.25+.38*teamworkEdge(T,side)+(p.worker.style===q.worker.style?.15:0)+chemEdge(T,side,500)+(T.tactics?.[side]?.tandem||0)+(tandemCall ? .35 : 0)+(layoutIntent(T)?.tandem===side?.15:0)+(objectiveTandem?.12:0)+(objectiveTandem?(objectiveTuning(T)?.tandem||0):0);
   const soloHandover=P4EA_TUNING&&transfer?.progress.length===1&&sequencePair(T,transfer)&&transfer.steps[2].kind==='graph';
   const teamwork=!!combination&&roll(T,'double:'+side)<(soloHandover?Math.min(soloNeedsPrep(T,transfer)?0:P4EB2_ADAPT?.04:.18,chance):objectiveTandem&&side==='w'&&showcase(T,'tandem')?Math.min(.94,chance+.18):coordination(T,side)?Math.min(.94,chance):chance);
   // A well-drilled pair may hand over existing initiative on a normal
   // controlled tag. This never creates a strike, damage, grip or hot tag.
   const coord=coordination(T,side)||(P4EB_REACH&&soloHandover?{skill:.35+.35*(T.chem.w||50)/100}:null),handover=!!coord&&!canRally&&!keepPressure&&!teamwork&&hadControl&&
    M.t<M.len-75&&!p.injury&&!q.injury&&q.stamina>=35&&coord.skill>.35&&roll(T,'handover:'+side)<Math.min(P4EB2_ADAPT&&soloHandover?.93:.85,.65*coord.skill+(soloHandover?(P4EB2_ADAPT?.48:P4EB_DELIVERY?.35:.12):0));
   const before={...T.legal};T.legal[side]=q.worker.id;bind(T,side);
   isolation(T,side); // a legal tag releases the isolated wrestler, not their damage

   Graph.resetPhysical(M);M.graph.node=null;M.graph.consecutive=0;M.graph.lastTags=[];
   // Pair-specific setups and finishing evidence cannot be inherited by a
   // different legal wrestler. The complete, identity-stamped tape remains
   // in T.events; personal damage and selling remain in T.people.
   // The rating still judges the whole match: archive this pairing's events,
   // stamped with their segment, so sequences never link across two pairings.
   const seg=T.segment=(T.segment||0)+1;
   M.graph.archive=[...(M.graph.archive||[]),...M.graph.events.map(e=>({...clone(e),seg}))].slice(-400);
   M.graph.events=[];M.story.focusHits=0;
   // A hold, run-up or signature chain cannot cross two different people.
   M.story.position='standing';M.story.down=null;M.story.control=canRally||keepPressure||handover?side:'neutral';
   if(canRally)M.mom=side==='w'?Math.max(35,M.mom):Math.min(-35,M.mom);
   // Your side works over the opponent in front of them: a new legal opponent
   // gets their own target, chosen by the same rule as the opening one.
   if(side==='f'&&E.storyTarget)M.story.target=E.storyTarget(M);
   T.requests[side]=null;T.approach=null;
   const e=receipt(T,'tag_contact',{side,from:p.worker.id,to:q.worker.id,before,after:{...T.legal},corner:side,refereeSaw:true,...(P4EC_HANDOVER&&soloHandover?{sequenceHandover:{slot:transfer.slot,setupReceipt:transfer.progress[0],payoff:transfer.steps[2].move,opponent:transfer.opponent}}:{}),...(hot?{hot:true,hopes:pressure.hopes||0}:{}),...(pressure.active?{escapedIsolation:{seconds:pressure.seconds,cutoffs:pressure.cutoffs,pressure:Math.round(pressure.pressure)}}:{}),...(keepPressure?{maintainedIsolation:trapped.worker}:{}),...(handover?{coordinatedHandover:true}:{})});
   const names={A:p.worker.short,B:q.worker.short,D:opp.worker.short};
   const contact=tagCall(T,'ordinary',names);
   const tagLine=hot?{t:E.fmt(M.t),kind:'crowd',big:true,who:'pbp',text:tagCall(T,'hot',names)}:{t:E.fmt(M.t),kind:'story',who:'pbp',text:contact};
   const rallyEvents=[],rallyLines=[];
   if(hot){
    cheer(T,Math.min(8,3+Math.floor(pressure.seconds/35)+Math.min(2,pressure.cutoffs)));
    if(canRally){
     T.comeback={side,worker:q.worker.id,against:opp.worker.id,started:M.t,until:Math.min(M.t+(side==='w'&&showcase(T,'comeback')?70:45),M.len-35),hits:0};
     rallyEvents.push(receipt(T,'tag_comeback_start',{...T.comeback,from:p.worker.id,cutoffs:pressure.cutoffs,seconds:pressure.seconds}));
     rallyLines.push(isolationLine(T,q.worker.short+' bursts in with the initiative after '+p.worker.short+' was kept in there for so long.','crowd'));
    }else rallyLines.push(isolationLine(T,q.worker.short+' is legal, but there is no fresh burst of energy to build on.'));
   }
   const pressureLine=keepPressure?isolationLine(T,q.worker.short+' takes over the pressure on '+opp.worker.short+' before they can reach their own corner.'):handover?isolationLine(T,p.worker.short+' times the exchange well; '+q.worker.short+' takes over before '+opp.worker.short+' can regroup.'):null;
   if(!teamwork)return frame(T,'tag_contact',[...endLines,tagLine,...(hot?[vic(T,canRally?'hot':'hotSpent',names)]:[]),...rallyLines,...(pressureLine?[pressureLine]:[])],[...endEvents,e,...rallyEvents]);
   const {move,key,effect}=combination,signature=T.tactics?.[side]?.signature?.key===key;
   opp.stamina=Math.max(0,opp.stamina-effect.stamina);M[o+'St']=opp.stamina;
   opp.graph.damage=(opp.graph.damage||0)+effect.damage;M.graph.damage??={};M.graph.damage[o]=opp.graph.damage;
   p.stamina=Math.max(0,p.stamina-effect.cost);q.stamina=Math.max(0,q.stamina-effect.cost);M[side+'St']=q.stamina;
   warn(p);cheer(T,effect.crowd+(signature?2:0));M.story.control=side;
   g.matchDamage=Object.values(T.people).reduce((n,x)=>n+(Number(x.graph?.damage)||0),0);
   const d=receipt(T,'double_team',{side,by:[p.worker.id,q.worker.id],on:opp.worker.id,move,moveKey:key,effect:clone(effect),signature:!!signature,refereeWarned:true});
   if(tandemCall?.key===key)deliverCall(T,tandemCall,d);
   return frame(T,'double_team',[{...tagLine,text:hot?tagLine.text:tagCall(T,'tandem',names)},
    {t:E.fmt(M.t),kind:'crowd',big:true,text:p.worker.short+' and '+q.worker.short+' hit '+opp.worker.short+' with '+move+'!'},
    {t:E.fmt(M.t),kind:'story',who:'pbp',text:'The referee counts '+p.worker.short+' out of the ring. '+q.worker.short+' has the advantage.'},
    vic(T,'double',names),...(signature?[isolationLine(T,T.sides[side].name+' have made that combination their trademark. The crowd recognise it.','crowd')]:[]),...endLines,...rallyLines,...(pressureLine?[pressureLine]:[])],[...endEvents,e,...rallyEvents,d]);
  }
  // Simultaneous requests are serviced in waiting-time order, not player
  // first. A safe escape for a long-denied request competes on equal terms.
  const waiting=['w','f'].filter(side=>T.requests[side]&&M.t>=(T.requests[side].retryAt||0))
   .sort((a,b)=>T.requests[a].at-T.requests[b].at||legal(T,a).enteredAt-legal(T,b).enteredAt);
  for(const side of waiting){
   if(!canApproach(T,side)){if(canBreakAway(T,side))return breakAway(T,side);continue;}
   const p=legal(T,side),q=partner(T,side);
   rest(T,5);M.t+=5;p.stamina=Math.max(0,p.stamina-.5);M[side+'St']=p.stamina;p.location='corner';
   const pressure=isolation(T,side);pressure.attempts++;
   T.approach={side,from:p.worker.id,to:q.worker.id};
   const e=receipt(T,'tag_approach',{...T.approach,corner:side}),events=[e],lines=[];
   if(pressure.active){pressure.hopes=(pressure.hopes||0)+1;cheer(T,1);
    events.push(receipt(T,'tag_hope',{side,worker:p.worker.id,partner:q.worker.id,against:legal(T,other(side)).worker.id,attempt:pressure.attempts}));
    lines.push(isolationLine(T,tagCall(T,'hope',{A:p.worker.short,B:q.worker.short}),'crowd'));
   }else lines.push(isolationLine(T,tagCall(T,'approach',{A:p.worker.short,B:q.worker.short})));
   return frame(T,'tag_approach',lines,events);
  }
  return null;
 }
 // On a big, earned near-fall the covered wrestler's partner may break up the count
 // instead of the kick-out. The engine's cover and count lines stay; only the escape
 // changes, so the commentary never contradicts itself.
 function partnerSave(T,lines,events){
  const M=T.M,at=lines.findIndex(l=>l?.textureId==='earned-nearfall-kickout');
  if(at<0||!lines.some(l=>l?.textureId==='earned-nearfall-cover'))return null;
  const attacker=M.story?.control;if(!['w','f'].includes(attacker))return null;
  const side=other(attacker),p=legal(T,side),q=partner(T,side),cover=legal(T,attacker);
  if(q.location!=='apron'||q.injury||q.stamina<20)return null;
  const chance=Math.min(.8,.3+(p.stamina<35?.25:0)+((p.graph.damage||0)>=3?.15:0)+(M.t>M.len*.6?.1:0));
  if(roll(T,'save:'+side)>=Math.min(.9,chance+chemEdge(T,side,400)+.25*teamworkEdge(T,side)+(layoutIntent(T)?.save===side?.12:0)))return null;
  if(side==='w'&&T.askRescue&&!M.decision&&!M.final&&M.stage==='live'){
   const title=q.worker.short+' can break up the cover';
   T.intervention={kind:'rescue',side,actor:q.worker.id,defender:p.worker.id,victim:cover.worker.id,at:M.t};
   M.decision={id:'tag_partner_rescue',title,prompt:title,body:cover.worker.short+' has covered '+p.worker.short+' in an earned near-fall. Signal the save or trust the legal wrestler to kick out. A save spends partner stamina.'+(relaxedRules(T)?' No referee penalty under these rules.':' A referee warning follows.')+'',options:[
    {id:'tag_trust_kickout',label:'Trust the kick-out',hint:'Stay on the apron; the earned near-fall resolves without partner intervention.'},
    {id:'tag_partner_save',label:'Break up the cover',hint:'Send '+q.worker.short+' in to save '+p.worker.short+'; stamina cost and, under standard rules, a referee warning.'}]};
   return null;
  }
  return executePartnerSave(T,side,lines,events);
 }
 const relaxedRules=T=>['nodq','anywhere'].includes(T.M.o.stip);
 function executePartnerSave(T,side,lines,events){
  const M=T.M,at=lines.findIndex(l=>l?.textureId==='earned-nearfall-kickout'),p=legal(T,side),q=partner(T,side),cover=legal(T,other(side));
  if(at<0)return null;
  lines[at]={...lines[at],kind:'crowd',big:true,textureId:'tag-partner-save',text:tagCall(T,'save',{A:q.worker.short,B:p.worker.short})};
  const relaxed=relaxedRules(T),ref={t:lines[at].t,kind:'story',who:'colour',textureId:relaxed?'tag-save-legal':'tag-save-warning',text:relaxed?q.worker.short+' breaks up the cover legally under these rules. '+p.worker.short+' survives.':'The referee sends '+q.worker.short+' back to the apron. '+p.worker.short+' survives because a partner was there.'};
  if(lines[at+1]?.who==='colour'&&lines[at+1]?.kind==='story')lines[at+1]=ref;else lines.splice(at+1,0,ref);
  if(roll(T,'vic-save:'+side)<.5)lines.splice(at+2,0,vic(T,'save',{A:q.worker.short,B:p.worker.short,D:cover.worker.short}));
  q.stamina=Math.max(0,q.stamina-3);q.saves=(q.saves||0)+1;if(!relaxed)warn(q);cheer(T,2);
  const e=receipt(T,'partner_save',{side,saver:q.worker.id,defender:p.worker.id,attacker:cover.worker.id,refereeWarned:!relaxed});
  events.push(e);return e;
 }
 // A cheap shot from the apron by the partner of the side losing the exchange. Your
 // team does it only when its plan allows cheating (a free leash, fired-up talk or a
 // booked dirty win); a rival only with an ego of 60 or more. The referee may warn, but the tag
 // layer never decides the result: disqualification stays with the engine.
 function willingToCheat(T,side,q){
  const M=T.M;
  if(side==='w')return M.leash==='free'||M.talk==='fire'||M.o.finish==='win_dirty';
  return (q.worker.ego||0)>=60||!!T.rivalDirty;
 }
 function interfere(T,lines,events){
  const M=T.M,control=M.story?.control;if(!['w','f'].includes(control)||M.stage!=='live'||M.t<M.len*.4||M.t>M.len-20)return null;
  const side=other(control),q=partner(T,side),victim=legal(T,control);
  if(q.location!=='apron'||q.injury||q.stamina<15||(q.cheapShots||0)+(q.blockedCheap||0)>=2||M.t-(q.lastCheap??-999)<120)return null;
  if(!willingToCheat(T,side,q)||roll(T,'cheap:'+side)>=.05)return null;
  if(side==='w'&&T.askInterference){
   const title=q.worker.short+' has an opening from the apron';
   T.intervention={kind:'cheap',side,actor:q.worker.id,victim:victim.worker.id,at:M.t};
   M.decision={id:'tag_apron_interference',title,prompt:title,body:victim.worker.short+' is within reach. A cheap shot can turn control, but costs energy and may draw a warning under standard rules. Staying on the apron leaves the exchange alone.',options:[
    {id:'tag_stay_legal',label:'Stay on the apron',hint:'Keep it legal; no cheap shot or warning.'},
    {id:'tag_cheap_shot',label:'Signal the cheap shot',hint:'Disrupt '+victim.worker.short+'.'}]};
   return null;
  }
  if(side==='f'&&T.askCounter&&!relaxedRules(T)){
   const defender=partner(T,'w');
   if(defender.location==='apron'&&!defender.injury&&defender.stamina>=15){
    const title=q.worker.short+' is lining up an apron cheap shot';
    T.intervention={kind:'counter',side,actor:q.worker.id,victim:victim.worker.id,defender:defender.worker.id,at:M.t};
    M.decision={id:'tag_counter_interference',title,prompt:title,body:defender.worker.short+' can alert the referee before '+q.worker.short+' reaches '+victim.worker.short+'. The referee may miss the attempt; staying quiet lets the original exchange unfold.',options:[
     {id:'tag_allow_interference',label:'Leave it to the referee',hint:'Let the existing interference and referee rules play out.'},
     {id:'tag_alert_referee',label:'Alert the referee',hint:'Ask '+defender.worker.short+' to draw attention to the attempted shot; it may be prevented.'}]};
    return null;
   }
  }
  return executeInterference(T,side,lines,events);
 }
 function executeCounter(T,q,lines,events){
  const M=T.M,attacker=partner(T,'f'),defender=partner(T,'w'),victim=legal(T,'w');
  if(M.stage!=='live'||M.t!==q.at||M.story.control!=='w'||attacker.worker.id!==q.actor||victim.worker.id!==q.victim||defender.worker.id!==q.defender||attacker.location!=='apron'||attacker.injury||attacker.stamina<15)return;
  if(q.choice==='tag_alert_referee'&&defender.location==='apron'&&!defender.injury&&defender.stamina>=15){
   if(roll(T,'counter-referee:f')<.65){
    attacker.blockedCheap=(attacker.blockedCheap||0)+1;attacker.lastCheap=M.t;warn(attacker);
    lines.push({t:E.fmt(M.t),kind:'story',big:false,textureId:'tag-interference-prevented',text:defender.worker.short+' alerts the referee, who catches '+attacker.worker.short+' reaching through the ropes and warns them before contact. '+victim.worker.short+' keeps control.'});
    events.push(receipt(T,'tag_interference_prevented',{side:'f',by:attacker.worker.id,on:victim.worker.id,counterBy:defender.worker.id,refereeSaw:true}));return;
   }
   lines.push({t:E.fmt(M.t),kind:'story',textureId:'tag-counter-missed',text:defender.worker.short+' tries to get the referee’s attention, but the official misses the warning.'});
  }
  executeInterference(T,'f',lines,events);
 }
 function executeInterference(T,side,lines,events){
  const M=T.M,control=other(side),q=partner(T,side),victim=legal(T,control);
  const relaxed=relaxedRules(T),seen=roll(T,'ref:'+side)<.35;
  victim.stamina=Math.max(0,victim.stamina-4);M[control+'St']=victim.stamina;
  q.cheapShots=(q.cheapShots||0)+1;q.lastCheap=M.t;q.stamina=Math.max(0,q.stamina-1);
  if(seen&&!relaxed)warn(q);
  M.story.control=side;cheer(T,1);
  lines.push({t:E.fmt(M.t),kind:'bad',big:false,textureId:'tag-cheap-shot',text:q.worker.short+' reaches through the ropes and catches '+victim.worker.short+' with a cheap shot!'+(relaxed?' The referee cannot penalise the interference under these rules.':seen?' The referee saw it and warns '+q.worker.short+'.':' The referee was looking the other way.')});
  if(!seen)lines.push(vic(T,'cheap',{A:q.worker.short,D:victim.worker.short}));
  const e=receipt(T,relaxed?'legal_interference':'illegal_interference',{side,by:q.worker.id,on:victim.worker.id,refereeSaw:seen,refereeWarned:seen&&!relaxed});
  events.push(e);return e;
 }
 function finalise(T){
  const M=T.M,r=M.final;
  const win=M.graph?.outcome?.winner;
  const side=M.outcome==='nc'?null:M.outcome==='dq'?'f':M.outcome==='double'?'w':(['w','f'].includes(win)?win:(root.OfficeData.FINISHES[M.o.finish]?.win?'w':'f'));
  const report=performance(T);
  // The engine computed its final stars from the same completed tape before
  // the bell. Keep the detailed report, including final time and condition.
  report.parts=clone((r.starParts||[]).filter(p=>p[0].startsWith('tag-')));
  report.score=Math.round(report.parts.reduce((n,p)=>n+p[2],0)*100)/100;
  T.final={version:1,cid:T.cid,stars:r.stars,performance:report,starParts:clone(r.starParts||[]),crowd:r.crowd,minutes:M.t/60,plan:M.planId,botches:r.botches,
   ...(T.layout&&T.layout!=='balanced'?{tagLayout:T.layout}:{}),outcome:M.outcome,winner:side?T.sides[side].id:null,winnerSide:side,
   // The singles reading of the result: a booked or referee disqualification is a DQ
   // (never a pinfall that could move the belts), whichever route delivered it.
   finish:M.outcome==='nc'?'nc':M.outcome==='dq'||root.OfficeOutcome?.interpret({finish:M.o.finish},{outcome:M.outcome}).disqualification?'dq':/countout|count_out/.test(M.finishRoute||'')?'countout':((M.o.stip&&M.graph?.outcome?.method?.includes('submission'))||/^(sub_|submission)|limb_finish|nd_crossface/.test(M.finishRoute||'')||((side==='w'?M.w:M.f)?.sub&&M.finishReceipt?.finisher===side))?'submission':'pinfall',
   route:M.finishRoute,stip:M.o.stip||null,finishLocation:M.graph?.outcome?.finishLocation||null,...(M.o.stip==='falls'?{fallScore:clone(M.stipScore),fallLedger:clone(M.fallLedger||[])}:{}),legalAtBell:{...T.legal},scorer:side?T.legal[side]:null,loser:side?T.legal[other(side)]:null,
   condition:Object.fromEntries(Object.entries(T.people).map(([id,p])=>[id,{stamina:Math.round(p.stamina),damage:p.graph.damage||0,injury:p.injury,injuryPart:p.injuryPart,activeSeconds:p.activeSeconds,restSeconds:p.restSeconds,tagsIn:p.tagsIn,tagsOut:p.tagsOut,saves:p.saves||0,warnings:p.warnings||0,cheapShots:p.cheapShots||0}])),
   callsUsed:clone(M.callsUsed),events:clone(T.events),log:clone(T.log),purseMul:M.adj.purseMul,
   // Whether the agreed finisher was the one who scored (a win) or took the fall (a loss).
   finisherPlanned:T.finisher||null,finisherDelivered:T.finisher&&side?(side==='w'?T.legal.w===T.finisher:T.legal.w===T.finisher):null};
  if(M.o.tagPlan?.finishRoute)T.final.finishAgreement={planned:M.o.tagPlan.finishRoute,actual:M.finishRoute||null,delivered:M.finishRoute===M.o.tagPlan.finishRoute&&!M.finishRouteFallbackFrom&&M.outcome!=='nc'&&M.outcome!=='dq'&&M.outcome!=='double'&&(!T.finisher||T.legal.w===T.finisher)&&(!T.finishOpponent||T.legal.f===T.finishOpponent),pair:{...T.legal},plannedWorker:T.finisher||null,plannedOpponent:T.finishOpponent||null,opponentDelivered:T.finishOpponent?T.legal.f===T.finishOpponent:null,setup:M.tagFinishEvidence||null,fallbackFrom:M.finishRouteFallbackFrom||null,routeDelivered:M.finishRoute===M.o.tagPlan.finishRoute,workerDelivered:T.finisher?T.legal.w===T.finisher:null};
  if(T.calledSpots?.length)T.final.calledSpots=clone(T.calledSpots);
  if(T.sequences?.length)T.final.sequences=sequenceReport(T);
  const evidence=root.OfficeOutcome.tagPromoEvidence(M.o.promo,T.final,r,T.events,M.len);
  if(evidence){
   r.tagPromoEvidence=evidence;T.final.tagPromoEvidence=clone(evidence);
   // The complete tape, not just the last legal pairing, supplies dirty work.
   r.evidence??={};r.evidence.dirty??={};
   for(const side of ['w','f'])if(T.events.some(e=>e.id==='illegal_interference'&&e.side===side||e.graph&&e.id==='cheap_shot'&&e.preControl===side))r.evidence.dirty[side]=true;
   const type=M.o.promo.promise?.type,kept=root.OfficeOutcome.promiseVerdict({finish:M.o.finish},r,type);
   if(typeof kept==='boolean')T.final.promoVerdict={type,kept,speaker:evidence.speaker};
  }
  T.done=true;M.done=true;T.requests={w:null,f:null};T.comeback=null;
 }
 // The result call: who scored on whom, how, and who on the winning team made it possible.
 function resultLines(T,t){
  const r=T.final;if(!r.winner)return [{t,kind:'result',big:true,text:'The tag match ends in a no contest.'}];
  const team=T.sides[r.winnerSide].name,sc=T.people[r.scorer]?.worker.short,lo=T.people[r.loser]?.worker.short;
  const how=r.finish==='pinfall'&&sc&&lo?sc+' pins '+lo+'. ':r.finish==='submission'&&sc&&lo?lo+' taps out to '+sc+'. ':r.finish==='countout'&&lo?lo+' is counted out. ':r.finish==='dq'?'Disqualification. ':'';
  const out=[{t,kind:'result',big:true,text:how+team+' win, and both partners share the result.'+(r.fallScore?' Falls: '+r.fallScore.w+'–'+r.fallScore.f+'.':'')+(r.finishLocation?' Location: '+r.finishLocation+'.':'')}];
  if(r.finishAgreement){const a=r.finishAgreement,label=id=>root.OfficeRoom?.ROUTE_NAME?.[id]||id||'No agreed route';out.push({t,kind:'story',text:'Agreed finish · '+label(a.planned)+' — '+(a.delivered?'delivered.':'not delivered; '+label(a.actual)+'.')});}
  const mate=T.sides[r.winnerSide].members.find(id=>id!==r.scorer);
  if(mate&&r.scorer&&(T.people[mate].saves||0)>0)out.push({...vic(T,'credit',{A:T.people[mate].worker.short,B:sc}),t});
  return out;
 }
 function next(T){
  if(T.done)return null;
  // Where each legal wrestler's current stint began, for the hot-tag call.
  for(const side of ['w','f']){const p=legal(T,side);p.stint??={damage:p.graph.damage||0,stamina:p.stamina};}
  if(T.M.decision)return frame(T,'decision',[]);
  if(T.intervention?.choice){
   const q=T.intervention,M=T.M,lines=q.lines||[],events=q.events||[];delete T.intervention;
   if(q.kind==='counter'){
    executeCounter(T,q,lines,events);
    observeComeback(T,lines,events);observeSequences(T,events,false,lines);
    return frame(T,'ringside',lines,events);
   }
   if(q.kind==='rescue'){
    const saver=partner(T,'w'),valid=M.stage==='live'&&M.t===q.at&&M.story.control==='f'&&saver.worker.id===q.actor&&legal(T,'w').worker.id===q.defender&&legal(T,'f').worker.id===q.victim&&saver.location==='apron'&&!saver.injury&&saver.stamina>=20;
    if(q.choice==='tag_partner_save'&&valid)executePartnerSave(T,'w',lines,events);
    else if(q.choice==='tag_trust_kickout'&&valid)lines.push({t:E.fmt(M.t),kind:'story',text:saver.worker.short+' stays on the apron, trusting '+legal(T,'w').worker.short+' to kick out.'});
    observeComeback(T,lines,events);observeSequences(T,events,false,lines);
    return frame(T,'wrestling',lines,events);
   }
   const valid=q.kind==='cheap'&&M.stage==='live'&&M.t===q.at&&M.story.control==='f'&&partner(T,'w').worker.id===q.actor&&legal(T,'f').worker.id===q.victim&&partner(T,'w').location==='apron'&&!partner(T,'w').injury&&partner(T,'w').stamina>=15;
   if(q.choice==='tag_cheap_shot'&&valid)executeInterference(T,'w',lines,events);
   else lines.push({t:E.fmt(M.t),kind:'story',text:T.people[q.actor].worker.short+' stays on the apron and leaves the legal wrestlers to it.'});
   observeComeback(T,lines,events);observeSequences(T,events,false,lines);
   return frame(T,'ringside',lines,events);
  }
  if(T.M.queue.length)return frame(T,'ringside',T.M.queue.splice(0));
  observeObjectiveOpportunity(T);
  autoTags(T);
  const tagged=tagStep(T);if(tagged)return tagged;
  const M=T.M,entrance=M.stage==='entrance',at=M.t,seen=new Set(M.graph.events);
  const planned=currentCall(T);
  // A soft preference in the existing graph pool, not a forced action.
  const linked=T.sequences?.find(q=>q.slot===planned?.slot&&q.call===planned?.key&&q.status!=='delivered');
  if(M.stage==='live'&&planned?.actor===T.legal.w&&!linked)M.tagCalledSpot=planned.move;
  if(T.sequences?.length){M.tagSequenceTrace=true;const wanted=sequencePreference(T);if(wanted)M.tagSequenceStep=wanted;const guide=sequenceGuide(T);if(guide)M.tagSequenceGuide=guide;}
  // Only live graph selection sees the temporary preference. It cannot
  // survive a tag, expiry, a counter or an injury, or leak to singles.
  const beforeLines=[],beforeEvents=[];
  if(T.comeback){const reason=comebackStatus(T);if(reason)comebackEnd(T,reason,beforeLines,beforeEvents);else M.tagComeback={...T.comeback,...(T.comeback.side==='w'&&showcase(T,'comeback')?{showcase:true}:{})};}
  const intent=layoutIntent(T),advice=objectiveAdvice(T),tune=objectiveTuning(T,advice);
  // Corner control already prefers focused/rest/corner moves. Generic
  // attack weighting competes with that preference and regressed in TP9.
  if(intent||advice)M.tagLayoutIntent={...(intent||{}),...(advice?{objectiveAttack:tune?.pressure?[]:advice.attack,objectiveEscape:advice.escape,...(showcase(T,'tandem')&&advice.tandem==='w'&&(!TP13A_TUNING||!planned?.actor)?{prepareTandem:true}:{}),...(showcase(T,'comeback')?{...(advice.escape==='w'?{prepareEscape:true}:{}),...(advice.phase===0&&T.legal.w===T.sides.w.members[0]?{comebackInitiative:'w'}:advice.phase===1?{comebackInitiative:'f'}:{})}: {})}: {})};
  // A tag archives the previous legal pairing. Use its witnessed attacks
  // for variety only, never as evidence of a setup in the new pairing.
  if(TP13D_TUNING&&M.stage==='live'&&M.t<M.len-75)M.tagVariety=true;
  if(M.stage==='live'&&M.o.tagPlan?.finishRoute&&!M.tagSequenceGuide&&(!T.finisher||T.legal.w===T.finisher)&&(!T.finishOpponent||T.legal.f===T.finishOpponent)){
   const evidence=E.tagFinishEvidence(M),route=M.o.tagPlan.finishRoute;
   const side=route==='reversal_finisher'?'w':route==='finisher_reversed'?'f':null;
   const victim=route==='limb_finish'?'f':['submission_defeat','injury_gives'].includes(route)?'w':null;
   const needed=side?Math.max(0,3-evidence[side==='w'?'reversalsW':'reversalsF']):victim?Math.max(0,(route==='injury_gives'?3:4)-evidence[victim==='w'?'damageW':'damageF']):0;
   // Keep the usual winning-reversal behaviour while evidence is on
   // schedule; use real counter opportunities if the closing runway is
   // short and the agreed pair has not yet earned enough reversals.
   const behind=route==='reversal_finisher'&&needed>0&&T.finisher&&T.finishOpponent&&M.len-M.t<=Math.min(180,needed*55);
   M.tagFinishPrep={route,side,victim,needed,hard:difficultFinish(T)||!!behind};
  }
  const cast=finishRendezvous(T);
  if(cast&&!M.tagSequenceGuide){const waiting=['w','f'].filter(side=>T.requests[side]?.finishPrep&&T.requests[side].to===cast[side]&&!canApproach(T,side));if(waiting.length)M.tagFinishRendezvous={waiting};}
  const first=E.next(M);delete M.tagFinishRendezvous;delete M.tagFinishPrep;delete M.tagCalledSpot;delete M.tagComeback;delete M.tagLayoutIntent;delete M.tagVariety;delete M.tagSequenceTrace;delete M.tagSequenceStep;delete M.tagSequenceGuide;
  const lines=[...beforeLines,...(first?[first]:[]),...M.queue.splice(0)];
  const dt=Math.max(0,M.t-at);rest(T,dt);remember(T,'w');remember(T,'f');
  // A floor finish moves only the legal pair; partners remain in their corners.
  if(M.o.stip==='anywhere'||M.o.stip==='falls')for(const side of ['w','f']){const area=M.graph.physical?.locations?.[side];if(area==='floor'||area==='ring')legal(T,side).location=area;}
  const events=M.graph.events.filter(e=>!seen.has(e)).map(e=>{e.participants={...T.legal};return receipt(T,e.id,{...clone(e),graph:true});});
  events.unshift(...beforeEvents);
  if(!entrance)updateIsolation(T,dt,lines,events);
  if(!entrance&&planned?.actor===T.legal.w){
   const reversal=!!Graph.A[planned.move]?.reverse;
   const actual=events.find(e=>e.graph&&e.id===planned.move&&e.participants?.w===planned.actor&&
    (reversal?e.preControl==='f'&&e.control==='w'&&(!Graph.A[planned.move].counterOf||e.attemptedMove===Graph.A[planned.move].counterOf||(!e.attemptedMove&&T.events.some(q=>q.graph&&q.id===Graph.A[planned.move].counterOf&&q.preControl==='f'&&q.participants?.w===planned.actor&&q.seq<e.seq&&e.t-q.t<=20))):e.preControl==='w'&&e.control==='w')&&
    ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]===(reversal?'counter':'landed')));
   if(actual)deliverCall(T,planned,actual);
  }
  if(!entrance&&T.corner&&!T.corner.announced){
   // The second walks out once the bell has gone, as a singles corner does.
   T.corner.announced=true;
   const pop=T.corner.heat>=70?' The crowd cheer for '+T.corner.short+' as well.':T.corner.heat<35?'':' A few people recognise '+T.corner.short+'.';
   T.corner.lift=root.OfficeRingside?.supportLift(M,T.corner)||0;
   lines.unshift({t:E.fmt(M.t),kind:'story',who:'pbp',text:T.corner.short+' is in '+T.sides.w.name+'’s corner.'+pop});
   events.push(receipt(T,'corner_support',{side:'w',second:T.corner.id,lift:T.corner.lift}));
  }
  if(!entrance){partnerSave(T,lines,events);
   if(T.intervention?.kind==='rescue'&&!T.intervention.choice){
    // Publish the actual cover and count before asking; hold only the escape.
    // The graph events travel with the cover once, never with the later escape.
    const at=lines.findIndex(l=>l.textureId==='earned-nearfall-kickout');
    const prefix=lines.slice(0,at);
    T.intervention.lines=clone(lines.slice(at));T.intervention.events=[];T.intervention.prefixPublished=true;
    observeComeback(T,prefix,events);observeSequences(T,events,false,prefix);
    return frame(T,'decision',prefix,events);
   }
   if(!M.final&&!M.decision)interfere(T,lines,events);observeComeback(T,lines,events);observeSequences(T,events,!!M.final,lines);}
  // Preserve the real engine's entrance, lighting, equipment and bell cues in order.
  // Only the introductory wording changes; the legal starter owns the authored stunt.
  if(entrance)return frame(T,'entrance',lines.map(l=>{
   const side=l.text.startsWith(M.f.name+' comes out first.')?'f':l.text.startsWith('Here comes '+M.w.name+'.')?'w':null;
   if(side){
    const names=T.sides[side].members.map(id=>T.people[id].worker.name).join(' and ');
    const prefix=side==='f'?M.f.name+' comes out first.':'Here comes '+M.w.name+'.';
    return {...l,tagEntranceSide:side,text:T.sides[side].name+': '+names+'.'+l.text.slice(prefix.length)};
   }
   if(l.kind==='bell')return {...l,text:'Two in the ring, two on the apron. The referee checks both corners. '+l.text};
   return l;
  }),events);
  for(const side of ['w','f']){const req=T.requests[side];if(req&&M.t-req.lastDenied>=30){
   req.lastDenied=M.t;const p=isolation(T,side);lines.push({t:E.fmt(M.t),kind:'story',text:p.active?legal(T,side).worker.short+' is still being kept away from '+partner(T,side).worker.short+' by '+legal(T,other(side)).worker.short+'.':legal(T,side).worker.short+' is still looking for a route back to the tag corner.'});
   events.push(receipt(T,'tag_denied',{side,from:req.from,to:req.to}));
  }}
  if(M.final){
   observeLayoutReturn(T,lines,events);
   if(M.ringsideEvidence?.length)M.final.ringsideEvidence=clone(M.ringsideEvidence);
   finalise(T);
   if(T.calledSpots?.length)for(const x of T.calledSpots)lines.push({t:E.fmt(M.t),kind:'story',text:'Called spot · '+CALL_WINDOWS[x.slot].label+': '+x.label+' — '+(x.delivered?'landed as called.':'not delivered in its planned window.')});
   for(const q of T.final.sequences||[])lines.push({t:E.fmt(M.t),kind:'story',text:'Linked sequence · '+q.label+': '+q.moves.join(' → ')+' — '+(q.status==='delivered'?'delivered.':q.best+'/'+q.total+' steps witnessed; '+q.reason+'.')});
   lines.push(...resultLines(T,lines.at(-1)?.t||E.fmt(M.t)));
   if(T.final.promoVerdict){const v=T.final.promoVerdict,who=T.people[v.speaker]?.worker.short||'The spokesperson';lines.push({t:E.fmt(M.t),kind:'story',who:'colour',text:who+' made a public '+v.type+' promise. '+(v.kept?'The match delivered it.':'The match did not deliver it.')});}
  }
  return frame(T,T.done?'finish':M.decision?'decision':'wrestling',lines,events);
 }
 function resolve(T,id){
  const d=T.M.decision;if(!d?.options.some(o=>o.id===id))return false;
  if(d.id==='tag_counter_interference'){
   if(T.intervention?.kind!=='counter'||!['tag_allow_interference','tag_alert_referee'].includes(id))return false;
   T.intervention.choice=id;T.M.decision=null;saveRng(T);return true;
  }
  if(d.id==='tag_partner_rescue'){
   if(T.intervention?.kind!=='rescue'||!['tag_trust_kickout','tag_partner_save'].includes(id))return false;
   T.intervention.choice=id;T.M.decision=null;saveRng(T);return true;
  }
  if(d.id==='tag_apron_interference'){
   if(T.intervention?.kind!=='cheap'||!['tag_stay_legal','tag_cheap_shot'].includes(id))return false;
   T.intervention.choice=id;T.M.decision=null;saveRng(T);return true;
  }
  E.resolve(T.M,id);remember(T,'w');remember(T,'f');saveRng(T);return true;
 }
 const CALL_IDS=['slow','pickup','big','crowd','home','sheet'];
 function canCall(T,id){return CALL_IDS.includes(id)&&!T.done&&!T.intervention&&E.canCall(T.M,id);}
 function call(T,id){
  if(!canCall(T,id))return false;
  const spot=id==='sheet'?currentCall(T):null;
  const before=T.M.ringsideEvidence?.length||0,ignored=T.M.ignored,worker=T.legal.w;
  const ok=E.call(T.M,id);
  if(ok)T.lastRingsideCall={id,at:T.M.t,worker,ignored:T.M.ignored>ignored,evidenceIndex:(T.M.ringsideEvidence?.length||0)>before?before:null};
  if(id==='sheet'&&T.M.tagLayoutReturn){const q=T.M.tagLayoutReturn;if(spot&&(!spot.actor||spot.actor===q.actor)){q.spotKey=spot.key;q.slot=spot.slot;}}
  remember(T,'w');remember(T,'f');saveRng(T);return ok;
 }
 function restore(T){
  if(T?.version!==1||!T.M||new Set(Object.values(T.sides||{}).flatMap(s=>s.members||[])).size!==4)throw Error('Unsupported tag-match checkpoint.');
  E.restore(T.M);
  if(!T.pairFits){remember(T,'w');pairProfiles(T);}
  bind(T,'w');bind(T,'f');isolation(T,'w');isolation(T,'f');if(!T.done)T.M.tagConstruction=performance(T);return T;
 }
 // BETA-VISION plays a tag match in its own frame and reports every step; the career
 // replays the steps here, on its own copy. One step: an engine frame, a ringside call,
 // a tag call, the partners' tag setting, or a decision.
 function replay(T,[kind,value]){
  if(kind==='n'){next(T);return;}
  if(kind==='c'){if(!call(T,value))throw Error('A ringside call in the match record was not accepted.');return;}
  if(kind==='d'){if(!resolve(T,value))throw Error('A decision in the match record was not accepted.');return;}
  if(kind==='t'){if(!requestTag(T,'w'))throw Error('A tag call in the match record was not accepted.');return;}
  if(kind==='h'){if(!holdTag(T))throw Error('A hold in the match record was not accepted.');return;}
  if(kind==='i'){if(!setInterferenceChoice(T,value))throw Error('An interference setting in the match record was not accepted.');return;}
  if(kind==='r'){if(!setRescueChoice(T,value))throw Error('A rescue setting in the match record was not accepted.');return;}
  if(kind==='x'){if(!setCounterChoice(T,value))throw Error('A counter setting in the match record was not accepted.');return;}
  if(kind==='a'){if(!tagControls(T).canSetInterventions||![true,false,0,1].includes(value))throw Error('An automatic tag setting in the match record was not accepted.');T.auto.w=!!value;return;}
  throw Error('The match record has an unknown step.');
 }
 // What the broadcast reports at full time, and the career's check of it: the same
 // final state, to the last event, and the same position in the random stream.
 const resultReceipt=T=>({version:'tag-1',final:clone(T.final),rng:T.M.r.getState()});
 function checkReceipt(T,r){
  if(!T.done||!T.final)return 'The match record did not reach full time.';
  if(r?.version!=='tag-1')return 'The broadcast did not report a tag result.';
  return JSON.stringify(r.final)===JSON.stringify(T.final)&&JSON.stringify(r.rng)===JSON.stringify(T.M.r.getState())?null:'The broadcast result does not match the match record.';
 }
 // Judge the agreed psychology by the actual legal exchanges, not the clock,
 // the booked winner, or a generic singles arc. Targets are phase-specific;
 // a successful action outside its window remains good wrestling but is not
 // credit for the agreed story. This reading never changes RNG or stars.
 function layoutObjectives(T,final=false){
  if(!T.M.o.tagPlan)return [];
  const len=Math.max(1,T.M.len),progress=clamp(T.M.t/len,0,1),finished=final||T.done;
  const tape=T.events||[],bounds=[0,.33,.66,1],ids=s=>T.sides[s].members;
  const contact=e=>legalContact(T,e);
  const isolation=e=>e.id==='tag_isolation'&&['w','f'].includes(e.side)&&e.participants?.[e.side]===e.worker&&ids(e.side).includes(e.worker);
  const cutoff=e=>e.id==='tag_cutoff'&&['w','f'].includes(e.side)&&e.participants?.[e.side]===e.from&&e.participants?.[other(e.side)]===e.by&&ids(e.side).includes(e.from)&&ids(other(e.side)).includes(e.by);
  const hot=e=>contact(e)&&e.hot&&e.escapedIsolation?.seconds>=30&&tape.some(q=>isolation(q)&&q.seq<e.seq&&q.worker===e.from)&&tape.some(q=>q.id==='tag_hope'&&q.seq<e.seq&&q.worker===e.from&&q.partner===e.to);
  const rotation=e=>contact(e)&&ids(other(e.side)).includes(e.maintainedIsolation)&&tape.some(q=>isolation(q)&&q.seq<e.seq&&q.worker===e.maintainedIsolation);
  const tandem=e=>e.id==='double_team'&&['w','f'].includes(e.side)&&e.by?.length===2&&new Set(e.by).size===2&&e.by.every(id=>ids(e.side).includes(id))&&ids(other(e.side)).includes(e.on)&&tape.some(q=>contact(q)&&q.side===e.side&&q.seq<e.seq&&q.t===e.t&&q.from===e.by[0]&&q.to===e.by[1]);
  const save=e=>e.id==='partner_save'&&['w','f'].includes(e.side)&&e.saver!==e.defender&&ids(e.side).includes(e.saver)&&e.participants?.[e.side]===e.defender&&e.participants?.[other(e.side)]===e.attacker;
  const hit=(e,s)=>qualifyingHit(T,e,s);
  const one=(es,p)=>{const e=es.find(p);return e?[e]:[];};
  const both=(es,p)=>{const w=es.find(e=>p(e,'w')),f=es.find(e=>p(e,'f'));return w&&f?[w,f]:[];};
  const tags=(es,s)=>es.filter(e=>contact(e)&&(!s||e.side===s));
  const twoTags=(es,s)=>{const q=tags(es,s);return q.length>=2?q.slice(0,2):[];};
  const rally=es=>{
   for(const e of es.filter(q=>q.id==='tag_comeback_hit'&&q.side==='w')){
    const start=tape.find(q=>q.id==='tag_comeback_start'&&q.side==='w'&&q.worker===e.worker&&q.seq<e.seq&&q.until>=e.t&&tape.some(h=>hot(h)&&h.to===q.worker&&h.seq<q.seq&&h.t===q.started));
    const src=tape.find(q=>q.seq===e.sourceSeq);
    if(start&&src&&src.seq>start.seq&&src.seq<e.seq&&src.participants?.w===e.worker&&src.participants?.f===start.against&&hit(src,'w'))return [src,e];
   }
   return [];
  };
  const specs=objectiveSpecs(T.layout,ids('w'),ids('f'),ids('w')[0],T.M.o.tagPlan?.objectiveTarget,T.M.o.tagPlan?.objectives),target=specs[0].target;
  const targetMatches=id=>!target||id===target;
  const layouts={
   balanced:[
    ['Both teams exchange legal tags',es=>both(es,(e,s)=>contact(e)&&e.side===s)],
    ['Both teams land offensive moves',es=>both(es,hit)],
    ['Both teams land offence in the closing stretch',es=>both(es,hit)]],
   comeback:[
    ['Our starter lands offence',es=>one(es,e=>hit(e,'w')&&e.participants.w===ids('w')[0])],
    ['Our team endures isolation or a cutoff',es=>one(es,e=>e.side==='w'&&(isolation(e)||cutoff(e)))],
    ['Earn a hot tag or a witnessed comeback hit',es=>{const h=one(es,e=>e.side==='w'&&hot(e));return h.length?h:rally(es);}]],
   isolate:[
    ['Isolate an opponent',es=>one(es,e=>e.side==='f'&&isolation(e)&&targetMatches(e.worker))],
    ['Rotate while maintaining opponent isolation, or cut off their tag',es=>one(es,e=>e.side==='w'&&rotation(e)&&targetMatches(e.maintainedIsolation)||e.side==='f'&&cutoff(e)&&targetMatches(e.from))],
    ['Maintain pressure with a legal rotation or cutoff',es=>one(es,e=>e.side==='w'&&rotation(e)&&targetMatches(e.maintainedIsolation)||e.side==='f'&&cutoff(e)&&targetMatches(e.from))]],
   sprint:[
    ['Both teams make an early legal tag',es=>both(es,(e,s)=>contact(e)&&e.side===s)],
    ['At least two legal exchanges',es=>twoTags(es)],
    ['At least one legal closing exchange',es=>one(es,contact)]],
   tandem:[
    ['Our team completes an early legal exchange',es=>one(es,e=>contact(e)&&e.side==='w')],
    ['Our team lands a double-team move',es=>one(es,e=>e.side==='w'&&tandem(e))],
    ['Our team lands a closing double-team move',es=>one(es,e=>e.side==='w'&&tandem(e))]],
   struggle:[
    ['Our starter withstands opposing offence',es=>one(es,e=>hit(e,'f')&&e.participants.w===ids('w')[0])],
    ['Our team earns a cutoff escape, hot tag or partner save',es=>one(es,e=>e.side==='w'&&(hot(e)||save(e)||e.id==='tag_escape_opening'&&e.from===e.participants?.w&&ids('w').includes(e.from)&&ids('w').includes(e.to)&&e.from!==e.to))],
    ['Our team fights back with a landed move or a save',es=>one(es,e=>hit(e,'w')||e.side==='w'&&save(e))]]
  };
  const ownTag=e=>contact(e)&&e.side==='w',ownHit=e=>hit(e,'w');
  const ownCombo=e=>e.side==='w'&&tandem(e);
  const ownCutoff=e=>e.side==='f'&&cutoff(e)&&targetMatches(e.from);
  const ownRotation=e=>e.side==='w'&&rotation(e)&&targetMatches(e.maintainedIsolation);
  const escape=e=>e.side==='w'&&(hot(e)||e.id==='tag_escape_opening'&&e.from===e.participants?.w&&ids('w').includes(e.from)&&ids('w').includes(e.to)&&e.from!==e.to);
  const incomingAttack=es=>{
   for(const e of es.filter(ownHit)){
    const last=tape.filter(q=>ownTag(q)&&q.seq<e.seq).at(-1);
    if(last&&es.includes(last)&&last.to===e.participants.w)return [last,e];
   }return [];
  };
  const twoWorkers=es=>{
   const hits=ids('w').map(id=>es.find(e=>ownHit(e)&&e.participants.w===id));
   return hits.every(Boolean)?hits:[];
  };
  const hope=e=>e.id==='tag_hope'&&e.side==='w'&&e.worker===e.participants?.w&&ids('w').includes(e.worker)&&ids('w').includes(e.partner)&&e.worker!==e.partner&&tape.some(q=>q.seq<e.seq&&isolation(q)&&q.side==='w'&&q.worker===e.worker);
  const differentCombo=es=>{
   for(const e of es.filter(ownCombo)){
    const previous=tape.find(q=>q.seq<e.seq&&ownCombo(q)&&q.move&&e.move&&q.move!==e.move);
    if(previous)return [previous,e];
   }return [];
  };
  const alternates={
   balanced:[es=>one(es,ownTag),twoWorkers,es=>one(es,ownHit)],
   comeback:[es=>one(es,e=>hit(e,'f')&&e.participants.w===ids('w')[0]),es=>one(es,hope),es=>one(es,e=>e.side==='w'&&hot(e))],
   isolate:[es=>one(es,ownCutoff),es=>one(es,ownRotation),es=>one(es,ownCutoff)],
   sprint:[es=>one(es,ownTag),es=>twoTags(es,'w'),incomingAttack],
   tandem:[es=>one(es,ownCombo),incomingAttack,differentCombo],
   struggle:[es=>one(es,escape),es=>one(es,e=>e.side==='w'&&save(e)),es=>one(es,ownHit)]
  };
  // Reasons describe observed prerequisites and omissions, not inferred
  // intent or blame. A missed opportunity is never awarded as a success.
  function explanation(spec,es,status){
   if(status==='witnessed')return {code:'delivered',text:'Qualifying match action witnessed.'};
   if(status==='not-reached')return {code:'not-reached',text:'The match ended before this phase.'};
   if(status==='pending')return {code:'pending',text:'Waiting for the agreed phase.'};
   const live=status==='due',row=T.objectiveOpportunities?.[spec.phase],mode=spec.mode||({balanced:['tag_w','trade','trade'],comeback:['starter_attack','sell','escape_w'],isolate:['pressure_w','pressure_rotate','pressure_rotate'],sprint:['tag_w','tag_w','tag_w'],tandem:['tag_w','combine','combine'],struggle:['sell','escape_w','attack_w']}[T.layout]||[])[spec.phase];
   const out=(code,text)=>({code,text});
   const noSample=k=>row?.samples>0&&!row[k];
   if(spec.target&&(live?!targetReady(T):noSample('targetLegal')&&!es.some(e=>e.participants?.f===spec.target)))return out('target-unavailable',live?'Waiting for the named opponent to become legal.':'Named opponent was not observed legal in this phase.');
   if(mode==='combine'){
    if(spec.id==='tandem:new_combo'&&!tape.some(e=>ownCombo(e)&&e.t/T.M.len<.66)&&!es.some(ownCombo))return out('first-combination',live?'A first landed combination is needed before a different one can count.':'No earlier landed combination was available to vary.');
    if(spec.id==='tandem:new_combo'&&es.some(ownCombo))return out('repeat-combination',live?'A different legal combination is still needed.':'Only repeated combinations were witnessed in the closing phase.');
    if(live&&(partner(T,'w').injury||partner(T,'w').stamina<35)||!live&&noSample('partnerReady'))return out('partner-unavailable',live?'Incoming partner is injured or too depleted for the planned rotation.':'No healthy, sufficiently rested incoming partner was observed.');
    if(!live&&noSample('comboWindow'))return out('no-controlled-exchange','No compatible controlled tandem setup was observed.');
    if(!es.some(ownTag))return out('no-exchange',live?'Waiting for a legal exchange with control.':'No legal team exchange was witnessed.');
    return out('combination-not-landed',live?'Exchange made; a landed legal tandem is still needed.':'Legal exchange occurred, but the combination did not land.');
   }
   if(mode==='rotate_attack'){
    if(spec.id==='balanced:both_workers'){
     const done=new Set(es.filter(ownHit).map(e=>e.participants.w)),missing=ids('w').filter(id=>!done.has(id)).map(id=>T.people[id].worker.short);
     return out('missing-performer',(live?'Still needs landed offence from ':'No qualifying offence from ')+missing.join(' and ')+'.');
    }
    if(es.some(ownTag))return out('incoming-attack',live?'Incoming wrestler must land offence before another planned rotation.':'Legal exchange occurred, but no qualifying incoming attack followed in this phase.');
   }
   if(mode==='pressure_w'||mode==='pressure_rotate'){
    if(!es.some(e=>e.side==='f'&&isolation(e)&&targetMatches(e.worker))&&!(live?isolationView(T).f.active:row?.rivalIsolation))return out('isolation-not-established',live?'Build sustained pressure on the legal opponent first.':'Required sustained isolation was not witnessed in this phase.');
    return out('pressure-not-delivered',live?'Pressure established; the requested cutoff or rotation is still needed.':'Pressure was established, but the required cutoff or rotation was not witnessed.');
   }
   if(mode==='escape_w'){
    const pressure=es.some(e=>e.side==='w'&&isolation(e))||row?.ownIsolation||(live&&isolationView(T).w.active);
    if(!pressure&&!tape.some(e=>e.side==='w'&&isolation(e)&&e.t/T.M.len<spec.from))return out('no-isolation',live?'No isolation yet; the escape must arise from real pressure.':'No qualifying isolation was witnessed before or during this phase.');
    if(es.some(e=>e.id==='tag_refused'&&e.side==='w'))return out('refused-tag','A partner refused a tag during this phase; the escape objective remains unfulfilled.');
    if(es.some(e=>e.id==='tag_cutoff'&&e.side==='w'))return out('cut-off','The opponent cut off an escape; no qualifying payoff was witnessed.');
    if(!es.some(hope)&&spec.id!=='struggle:early_escape'&&spec.id!=='struggle:escape')return out('no-hope',live?'Still needs a witnessed hope spot and legal escape.':'No qualifying hope spot or escape payoff was witnessed in this phase.');
    return out('escape-not-delivered',live?'Pressure witnessed; wait for the genuine escape opportunity.':'Pressure was witnessed but the required escape or comeback did not occur.');
   }
   if(mode==='save_w')return out('save-not-witnessed',live?'Wait for an earned opposing cover and a legal opportunity for the partner to intervene.':'No qualifying partner save was witnessed; a save cannot be credited without the actual cover interruption.');
   if(mode==='tag_w'||mode==='rotate_attack'){
    if(es.some(e=>e.id==='tag_refused'&&e.side==='w'))return out('refused-tag','A requested tag was refused in this phase.');
    if(es.some(e=>e.id==='tag_cutoff'&&e.side==='w'))return out('cut-off','An opponent cut off a requested exchange in this phase.');
    if(!live&&noSample('tagWindow'))return out('no-tag-window','No safe standing tag window with a ready partner was observed.');
    if(es.some(ownTag))return out('partial-exchange',live?'Some exchanges witnessed; more are required.':'Some exchanges occurred, but the agreed number or team coverage was not met.');
    return out('no-exchange',live?'Waiting for the required legal exchange.':'The required legal exchange was not witnessed.');
   }
   if((mode==='starter_attack'||mode==='attack_f')&&(live?T.legal.w!==ids('w')[0]:noSample('starterLegal')))return out('starter-unavailable',live?'The agreed starter is not currently legal.':'The agreed starter was not observed legal in this phase.');
   return out('offence-not-witnessed',live?'Waiting for the required qualifying ring offence.':'Required landed offence was not witnessed in this phase.');
  }
  return layouts[cleanLayout(T.layout)].map(([label,find],i)=>{
   const from=bounds[i],to=bounds[i+1],window=tape.filter(e=>e.t/len>=from&&(i===2?e.t/len<=to:e.t/len<to)),evidence=(specs[i].alternate?alternates[cleanLayout(T.layout)][i]:find)(window);
   const status=evidence.length?'witnessed':finished||progress>=to?(progress<from?'not-reached':'missed'):progress>=from&&T.M.stage==='live'?'due':'pending';
   return {...specs[i],label:specs[i].label+(target?' · '+T.people[target].worker.short:''),from,to,status,explanation:explanation({...specs[i],from,to},window,status),
    evidence:evidence.map(e=>({seq:e.seq,id:e.id,t:e.t,participants:{...e.participants}}))};
  });
 }
 // Same read-only live timeline for both presentations and the final report.
 function layoutProgress(T,final=false){
  const M=T.M,layout=LAYOUTS[cleanLayout(T.layout)],frac=clamp(M.t/Math.max(1,M.len),0,1),finished=final||T.done,phase=frac<.33?0:frac<.66?1:2;
  const boundaries=[0,.33,.66,1],spots=T.calledSpots||[],done=spots.filter(x=>x.delivered).length,objectives=layoutObjectives(T,final),objectiveDone=objectives.filter(x=>x.status==='witnessed').length;
  const beats=layout.beats.map((label,i)=>({lane:0,start:boundaries[i]*100,width:(boundaries[i+1]-boundaries[i])*100,owner:'either',slot:label,short:['Open','Middle','Close'][i],title:label+' · scheduled phase'+(objectives[i]?' · '+objectives[i].label+' — '+objectives[i].status+' · '+objectives[i].explanation.text:' (not a scored objective)'),move:objectives[i]?objectives[i].status.replace('-',' '):'',state:frac>=boundaries[i+1]?'elapsed':finished?'not-reached':i===phase&&M.stage==='live'?'due':'pending'}));
  for(const call of spots){const w=CALL_WINDOWS[call.slot],landed=call.delivered;if(!w)continue;
   beats.push({lane:1,start:w.from*100,width:(w.to-w.from)*100,owner:'w',slot:w.label,short:['Open spot','Mid spot','Close spot'][call.slot],title:w.label+' · '+call.label,move:call.label,state:landed?'achieved':finished||frac>=w.to?'missed':frac>=w.from&&M.stage==='live'?'due':'pending',mark:landed?clamp(((landed.progress??landed.t/Math.max(1,M.len))-w.from)/(w.to-w.from)*100):null});
  }
  const sequences=sequenceReport(T);
  for(const q of sequences){
   const w=CALL_WINDOWS[q.slot];
   beats.push({lane:2,start:w.from*100,width:(w.to-w.from)*100,owner:'w',slot:q.label,short:'Sequence',title:q.moves.join(' → ')+' · '+q.reason,move:q.best+'/'+q.total+' steps',state:q.status==='delivered'?'achieved':q.status==='missed'?'missed':q.status==='pending'?'pending':'due',mark:q.delivered?clamp((q.delivered.at/M.len-w.from)/(w.to-w.from)*100):null});
  }
  // The timeline clock is not execution evidence. Keep a separate read-only
  // breakdown, including the current attempt rather than only its best prefix.
  const name=id=>T.people[id]?.worker.short||id;
  const evidenceRows=objectives.map((q,i)=>({label:['Opening','Middle','Closing'][i]+' · '+q.label,status:q.status.replace(/-/g,' '),detail:q.explanation.text+(q.evidence.length?' · Witnessed at '+E.fmt(q.evidence.at(-1).t):'')}));
  for(const q of sequences){
   const state=sequenceState(T).find(x=>x.slot===q.slot),current=state?.progress.length||0;
   const pair=(q.from&&q.to?name(q.from)+' → '+name(q.to):name(q.actor))+' vs '+name(q.opponent);
   const active=!finished&&['due','in_progress'].includes(q.status);
   const detail=pair+' · '+q.moves.join(' → ')+' · '+(q.status==='delivered'?q.total+'/'+q.total+' steps witnessed':'Current attempt '+current+'/'+q.total+' · Best '+q.best+'/'+q.total)+(active&&q.moves[current]?' · Next: '+q.moves[current]:'')+(q.status==='pending'?' · Waiting for its timing window':q.status==='missed'||q.status==='delivered'?' · '+q.reason:active&&q.best>current?' · Earlier attempt interrupted':'');
   evidenceRows.push({label:q.label+' sequence',status:q.status.replace(/_/g,' '),detail});
  }
  return {head:finished?null:Math.round(frac*100),beats,done,total:spots.length,unit:'called spots',evidenceRows,objectiveDetail:finished?null:objectives[phase]?.explanation?.text||null,label:layout.name+(finished?' · Full time':' · Phase '+(phase+1)+'/3')+(objectives.length?' · '+objectiveDone+'/'+objectives.length+' objectives witnessed':'')+(spots.length?' · '+done+'/'+spots.length+' spots delivered':' · No named spots')};
 }
 // One read-only report contract for the television and commentary desk.
 function report(T){
  const M=T.M,r=T.final;if(!T.done||!r||!M.final)throw Error('Match report requires a completed tag bout.');
  const D=root.OfficeData,layout=LAYOUTS[cleanLayout(T.layout)],route=id=>id?(root.OfficeRoom?.ROUTE_NAME?.[id]||String(id).replace(/_/g,' ')):'No finish';
  const spots=r.calledSpots||[],agreement=r.finishAgreement,planned=r.finisherPlanned;
  const signed=!!M.o.tagPlan;
  return {fin:{...M.final,log:(r.log||T.log).map(({t,text,kind,big,who,actionId})=>({t,text,kind,big,who,actionId}))},
   tag:{sides:Object.fromEntries(['w','f'].map(side=>[side,{name:T.sides[side].name,members:T.sides[side].members.map(id=>({id,name:T.people[id].worker.name,short:T.people[id].worker.short,...r.condition[id]}))}])),performance:r.performance,scorer:r.scorer,loser:r.loser,finish:r.finish,stip:r.stip||null,finishLocation:r.finishLocation||null,fallScore:r.fallScore||null,fallLedger:(r.fallLedger||[]).map(q=>({...q,scorerName:T.people[q.scorer]?.worker.name||q.scorer,loserName:T.people[q.loser]?.worker.name||q.loser})),
    plan:{signed,layout:layout.name,...(r.stip==='falls'&&M.o.sheet?.fallPlan?{fallPlan:clone(M.o.sheet.fallPlan),fallPatternLabel:root.OfficeStips.FALL_PATTERNS[M.o.sheet.fallPlan.pattern],fallMethodLabels:M.o.sheet.fallPlan.methods.slice(0,M.o.sheet.fallPlan.pattern==='sweep'?1:2).map(id=>root.OfficeStips.FALL_METHODS[id])}:{}),sequences:r.sequences||[],objectives:layoutObjectives(T,true),spots:spots.map(x=>({slot:CALL_WINDOWS[x.slot]?.label||'Called spot',label:x.label,delivered:!!x.delivered,at:x.delivered?E.fmt(x.delivered.t):null})),
     finish:{planned:agreement?route(agreement.planned):null,actual:route(r.route),delivered:agreement?.delivered??null},fall:{planned:planned?T.people[planned]?.worker.name||planned:null,delivered:r.finisherDelivered,scorer:r.scorer?T.people[r.scorer]?.worker.name:null,loser:r.loser?T.people[r.loser]?.worker.name:null}}},
   w:{name:T.sides.w.name,short:T.sides.w.name},f:{name:T.sides.f.name,short:T.sides.f.name},
   booked:D.FINISHES[M.o.finish]?.name||M.o.finish,actual:String(r.finish).replace(/_/g,' ')+(r.route?' · '+route(r.route):''),winner:r.winnerSide?T.sides[r.winnerSide].name:null,duration:E.fmt(M.t),
   layout:layoutProgress(T,true),
   phaseNames:E.PHASES.map(p=>p.name),callNames:Object.fromEntries(Object.entries(E.CALLS).map(([id,o])=>[id,{name:o.name}])),structureName:layout.name,objectives:[],sequences:[],sheet:null};
 }
 root.OfficeTagMatch={setCounterChoice,setRescueChoice,setInterferenceChoice,tagControls,holdTag,liveCondition,coordination,report,layoutProgress,layoutObjectives,objectiveSpecs,objectiveTarget,cleanObjectives,objectiveMoveFit,sequenceEvidence,sequenceCandidates,sequenceLabel,OBJECTIVE_LABELS,objectiveAdvice,wantsObjectiveTag,CALL_IDS,canCall,CALL_WINDOWS,LAYOUTS,cleanLayout,layoutIntent,performance,tagColour,tandemOptions,teamIdentity,calledOptions,optionsForSlot,cleanCalls,finishOptions,create,next,requestTag,canApproach,isolationView,resolve,call,restore,legal,partner,replay,receipt:resultReceipt,checkReceipt};
})(typeof window!=='undefined'?window:globalThis);
