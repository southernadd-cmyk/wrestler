(()=>{'use strict';
const $=id=>document.getElementById(id),frame=$('feed');let current=null,moment='match',filter='all',callsKey='',choicesKey='',afterKey='',archiveKey='',layoutKey='',soundOn=true,crtOn=true;
try{crtOn=localStorage.getItem('office.beta.crt')!=='0';}catch(_){}
function showCRT(){const b=$('crt');if(!b)return;b.textContent=crtOn?'CRT: on':'CRT: off';b.setAttribute('aria-pressed',String(crtOn));}
const send=(action,extra={})=>frame.contentWindow?.postMessage({type:'beta-command',action,...extra},location.origin);
const txt=(id,v)=>{$(id).textContent=v??''};const num=v=>Math.max(0,Math.min(100,Number(v)||0));const pct=(id,v)=>{$(id).style.width=num(v)+'%'};
// These are ordinary seeded match configurations, not injected decisions.
const DEFAULT_FIXTURE=Object.freeze({w:'rex',f:'silas',promotion:'crown',plan:'story',finish:'win_clean',minutes:'5',slot:'mid',feudHeat:'0',seed:'2718',cornerJob:'support',rivalCorner:'auto',entranceIncident:'normal'});
const PRESETS=Object.freeze({
 default:DEFAULT_FIXTURE,
 stiff:{...DEFAULT_FIXTURE,seed:'3',cornerJob:'none',rivalCorner:'none'},
 injury:{...DEFAULT_FIXTURE,w:'kit',f:'night',plan:'spots',minutes:'18',slot:'main',feudHeat:'60',seed:'36',cornerJob:'none',rivalCorner:'none'},
 time:{...DEFAULT_FIXTURE,minutes:'18',seed:'2',cornerJob:'none',rivalCorner:'none'},
 double:{...DEFAULT_FIXTURE,minutes:'12',slot:'main',feudHeat:'100',finish:'lose_clean',seed:'13',cornerJob:'none',rivalCorner:'none'}
});
const FIELD_IDS={w:'testWorker',f:'testOpponent',promotion:'testPromotion',plan:'testPlan',finish:'testFinish',minutes:'testMinutes',slot:'testSlot',feudHeat:'testHeat',seed:'testSeed',cornerJob:'testCorner',rivalCorner:'testRival',entranceIncident:'testEntrance'};
const NOTES={default:'Original match preview. Change any setting for a custom bout.',stiff:'Expected first incident: stiff opponent at 01:30.',injury:'Expected first incident: genuine injury at 14:00.',time:'Expected first incident: TV time pressure at 08:10.',double:'Expected first incident: crowd wants a different winner at 09:30.',custom:'Custom match. Incidents depend on the engine and your decisions.'};
let fixture={...DEFAULT_FIXTURE},catalog=null,fixtureDetails=null,activeScenario='default';
const careerMode=new URLSearchParams(location.search).get('career')==='1';
let careerSnapshot=null,careerSettled=false,careerSent=false,careerBusy=false,careerJournalCount=-1,careerSavedCount=-1,careerMore=false,careerConsequences=[],careerRequired=false,careerFailed=false;
const careerPlay=careerMode&&new URLSearchParams(location.search).get('play')==='1';
const embeddedCareer=careerPlay&&window.parent!==window&&new URLSearchParams(location.search).get('embedded')==='1';
const careerSource=embeddedCareer?window.parent:window.opener;
const parentMessage=(type,data={})=>careerSource?.postMessage({type,token:careerSnapshot?.token,...data},location.origin);
const matchMeta=()=>careerSnapshot?.matchNumber&&careerSnapshot?.matchTotal?'Match '+careerSnapshot.matchNumber+' of '+careerSnapshot.matchTotal:'Match night';
const previewNotice=()=>careerPlay?'':careerMode?'Career replay only — no results are saved.':'Isolated layout test — no career data is saved.';
function careerError(message){txt('betaErrorText',message);$('betaError').hidden=false;$('betaFallback').hidden=!careerPlay;txt('lineText',message);if(careerPlay){careerFailed=true;$('pause').disabled=true;$('seek').disabled=true;$('continueAfter').disabled=true;$('careerAdvance').hidden=true;}}
function options(id,items,value){const el=$(id);el.replaceChildren(...items.map(item=>{const o=document.createElement('option');o.value=item.id;o.textContent=item.name;return o;}));if(items.some(item=>item.id===value))el.value=value;}
function updateOpponents(value){if(!catalog)return;const division=catalog.workers.find(w=>w.id===$('testWorker').value)?.division;options('testOpponent',catalog.opponents.filter(o=>o.division===division),value);}
function setFields(config){$('testWorker').value=config.w;updateOpponents(config.f);for(const [key,id] of Object.entries(FIELD_IDS))$(id).value=config[key];}
function setupCatalog(data){if(catalog||!data)return;catalog=data;options('testWorker',data.workers,fixture.w);options('testPromotion',data.promotions,fixture.promotion);options('testPlan',data.plans,fixture.plan);setFields(fixture);$('runFixture').disabled=false;$('scenario').disabled=false;}
function setScenario(id){$('scenario').value=id;txt('scenarioNote',NOTES[id]+(!['default','custom'].includes(id)?' Use To the end to reach the next decision without playing the entire match.':''));$('setupError').hidden=true;}
function setupForm(){
 $('scenario').disabled=true;
 $('scenario').onchange=()=>{const id=$('scenario').value;if(PRESETS[id])setFields(PRESETS[id]);setScenario(id);};
 for(const [key,id] of Object.entries(FIELD_IDS))$(id).addEventListener('change',()=>{if(key==='w')updateOpponents($('testOpponent').value);setScenario('custom');});
 $('fixtureForm').onsubmit=e=>{e.preventDefault();if(!catalog)return;const config=Object.fromEntries(Object.entries(FIELD_IDS).map(([key,id])=>[key,$(id).value]));
  let error='';if(Object.values(config).some(v=>!v))error='Choose a valid wrestler, opponent and match configuration.';
  else if(config.cornerJob==='runin'&&config.finish!=='win_dirty')error='A planned run-in requires a dirty win.';
  else if(config.cornerJob==='refbump'&&Number(config.feudHeat)<25&&!['win_dirty','lose_protected'].includes(config.finish))error='A referee bump requires rivalry heat of at least 25 or a dirty win / protected loss.';
  if(error){txt('setupError',error);$('setupError').hidden=false;return;}
  fixture=config;activeScenario=$('scenario').value;$('testSetup').open=false;launch('match');
 };
}
function showFixture(details,after){
 if(!details)return;txt('stripTitle',details.promotion+(after?': after the bell':' live'));txt('fixtureVenue',details.venue);txt('fixtureMeta',careerPlay?details.minutes+' min · '+matchMeta():details.minutes+' min · Seed '+details.seed+' · '+(careerMode?'Career replay':activeScenario==='default'||activeScenario==='custom'?'Test':$('scenario').querySelector('option[value="'+activeScenario+'"]')?.textContent||'Test'));txt('fixtureFinish',details.finish);txt('fixturePlan',details.game);txt('fixtureOrder',details.runningOrder);
 const cfg=details.configuration;$('fixtureConfigurationRow').hidden=!cfg;
 if(cfg)txt('fixtureConfiguration',[cfg.stipulation,cfg.structure,cfg.leash?'Instructions: '+cfg.leash:null,cfg.talk?'Talk: '+cfg.talk:null,'Preparation: '+cfg.preparation,cfg.promo,cfg.trust!=null?'Trust: '+cfg.trust:null,cfg.rivalry!=null?'Relationship: '+cfg.rivalry:null,cfg.recall].filter(Boolean).join(' · '));
 txt('mobileFixtureDetails',details.promotion+' · '+details.venue+' · '+details.minutes+' min · '+(careerPlay?matchMeta():'Seed '+details.seed));
}
// Mobile tabs only alter presentation; the same panels and decision handlers
// remain mounted. Never reselect a tab on ordinary match-state updates.
let mobileMode=null,mobileDecisionPending=false;
function selectMobilePanel(panel){
 $('betaDesk').dataset.mobilePanel=panel;
 $('mobileNarration').setAttribute('aria-pressed',String(panel==='narration'));
 $('mobileControls').setAttribute('aria-pressed',String(panel==='controls'));
}
function syncMobileMode(after){
 if(mobileMode===after)return;
 mobileMode=after;txt('mobileNarration',after?'Conversation':'Commentary');txt('mobileControls',after?'Decisions':'Match info');
 selectMobilePanel(after?'controls':'narration');
}
// One instance of every control: move commentary and secondary controls on
// phones. The TV iframe stays mounted when rotating/resizing.
const mobileViewport=window.matchMedia('(max-width:899px), (orientation:landscape) and (max-height:500px) and (pointer:coarse)');
function setMobileMenu(open){
 $('tv').classList.toggle('mobile-menu-open',open);$('mobileMenu').setAttribute('aria-expanded',String(open));
 if(!open)$('testSetup').open=false;
}
function placeMobileControls(){
 const extras=$('mobileExtras'),transport=$('betaTransport'),head=$('transportExtras'),foot=$('broadcastFoot'),layout=$('layoutPanel'),narration=$('betaNarration'),desk=$('betaDesk'),main=$('betaMain'),broadcast=$('betaBroadcast');
 if(mobileViewport.matches){
  desk.insertBefore(narration,$('betaControls'));
  broadcast.append(transport);
  extras.append(head,foot);$('matchControls').insertBefore(layout,$('mobileFixtureDetails').nextSibling);
 }else{
  main.prepend(narration);main.append(layout,transport);
  transport.insertBefore(head,transport.firstElementChild);broadcast.append(foot);setMobileMenu(false);
 }
}
function launch(next){if(careerMode&&!careerSnapshot)return;showResult(null);setMobileMenu(false);moment=next;current=null;mobileMode=null;mobileDecisionPending=false;fixtureDetails=null;txt('fixtureVenue','Preparing venue…');txt('fixtureMeta',careerPlay?matchMeta():careerMode?'Career replay · preparing…':fixture.minutes+' min · Seed '+fixture.seed+' · Test');callsKey='';choicesKey='';afterKey='';archiveKey='';layoutKey='';$('layoutTrack').replaceChildren();if($('betaTagEvidence'))$('betaTagEvidence').hidden=true;txt('layoutCount','Preparing layout…');$('lineFace').hidden=true;$('lineSpeaker').hidden=true;$('archive').replaceChildren();$('afterTalk').replaceChildren();$('calls').replaceChildren();$('afterOptions').replaceChildren();$('liveOptions').replaceChildren();$('liveDecision').hidden=true;$('tv').classList.remove('is-decision');$('pause').disabled=false;$('seek').disabled=false;txt('lineText','Preparing the ring footage…');$('betaError').hidden=true;txt('notice',previewNotice());txt('sound',soundOn?'Sound: on':'Sound: off');$('sound').setAttribute('aria-pressed',String(soundOn));showCRT();renderMode(next==='after');const query=new URLSearchParams({view:'match',beta:'1',rev:'bv-vl5-crt-settings-1',...fixture,...(careerSnapshot?.format==='tag'?{tag:'1'}:{}),sfx:soundOn?'1':'0',crt:crtOn?'1':'0',speed:'.5'});for(const b of document.querySelectorAll('[data-speed]'))b.setAttribute('aria-pressed',String(b.dataset.speed==='.5'));frame.src='ring-animation-lab.html?'+query.toString();}
function renderMode(after){syncMobileMode(after);$('matchTab').setAttribute('aria-pressed',String(!after));$('afterTab').setAttribute('aria-pressed',String(after));$('matchTab').classList.toggle('on',!after);$('afterTab').classList.toggle('on',after);$('tv').classList.toggle('is-after',after);$('callDock').hidden=after;$('layoutPanel').hidden=after;$('matchControls').hidden=after;$('afterControls').hidden=!after;$('matchComments').hidden=after;$('afterTalk').hidden=!after;$('momentum').hidden=after;if(fixtureDetails)showFixture(fixtureDetails,after);else txt('stripTitle',careerPlay?'Preparing the ring…':careerMode?'Preparing career replay…':'Preparing test match…');txt('watchHeading',after?'After the bell':'Live commentary');txt('narrationNote',after?'Post-match conversation':'Commentary booth');txt('controlHeading',after?'After the bell decisions':'Ringside');txt('liveLabel',after?'AFTER THE BELL':'LIVE');}
function archive(){
 if(!current)return;const rows=current.rows||[],key=JSON.stringify([filter,rows]);if(key===archiveKey)return;archiveKey=key;
 const frag=document.createDocumentFragment(),latest=rows.at(-1);
 if(latest){txt('lineTime',latest.t);if($('lineText').textContent!==latest.text)$('lNow').scrollTop=0;txt('lineText',latest.text);$('lNow').className='now '+latest.kind+(latest.big?' big':'')+(latest.speaker?' v-'+latest.who:'');$('lineSpeaker').hidden=!latest.speaker;$('lineFace').hidden=!latest.speaker?.img;
  if(latest.speaker){txt('lineSpeaker',latest.speaker.name);$('lineFace').alt=latest.speaker.name;if(latest.speaker.img)$('lineFace').src=latest.speaker.img;}}
 for(const row of rows.slice(0,-1).reverse()){
  if(filter==='key'&&!row.big&&!['crowd','bad','alert','rating','you'].includes(row.kind))continue;
  const li=document.createElement('li');li.className=row.kind+(row.big?' big':'')+(row.speaker?' v-'+row.who:'');const t=document.createElement('span');t.className='t';t.textContent=row.t;const s=document.createElement('span');if(row.speaker){const b=document.createElement('b');b.className='spk';b.textContent=row.speaker.short||row.speaker.name;s.append(b);}s.append(document.createTextNode(row.text));li.append(t,s);frag.append(li);
 }
 if(!frag.childNodes.length&&filter==='key'){const li=document.createElement('li');li.className='commentary-empty';li.textContent='No key moments yet. The current call remains visible above.';frag.append(li);}
 $('archive').replaceChildren(frag);
}
function renderTagEvidence(anchor,rows,id){
 let panel=document.getElementById(id);
 if(!rows?.length){if(panel)panel.hidden=true;return;}
 if(!panel){panel=document.createElement('details');panel.id=id;panel.className='ringside-plan';const summary=document.createElement('summary');summary.className='section-h';summary.textContent='Objective and sequence progress';const body=document.createElement('div');panel.append(summary,body);anchor.insertAdjacentElement('afterend',panel);}
 panel.hidden=false;const key=JSON.stringify(rows);if(panel.dataset.key===key)return;panel.dataset.key=key;
 const body=panel.lastElementChild;
 body.replaceChildren(...rows.map(q=>{const row=document.createElement('p');const title=document.createElement('b');title.textContent=q.label+' — '+q.status;const detail=document.createElement('small');detail.textContent=' · '+q.detail;row.append(title,detail);return row;}));
}
function renderLayout(m){
 const root=$('layoutTrack');renderTagEvidence(root,m?.evidenceRows,'betaTagEvidence');if(!m){root.replaceChildren();layoutKey='';txt('layoutCount','Called live');return;}
 txt('layoutCount',m.label||m.done+'/'+m.total+' '+(m.unit||'beats'));
 const key=JSON.stringify(m.beats);
 if(key!==layoutKey){
  layoutKey=key;const track=document.createElement('div');track.className='ps-track';
  const icons={achieved:'✓',adapted:'↻',missed:'✗',due:'▸'},shorts={Shine:'Shine',Heat:'Heat',Comeback:'Back','Big spot':'Spot',Finish:'Fin',Vow:'Vow'};
  for(const lane of [...new Set(m.beats.map(b=>b.lane))].sort((a,b)=>a-b)){
   const row=document.createElement('div');row.className='ps-lane'+(lane===2?' vow-lane':'');
   for(const b of m.beats.filter(b=>b.lane===lane)){
    const el=document.createElement('div');el.className='ps-beat s-'+b.state+' own-'+b.owner+(b.vow?' vow':'');el.style.left=num(b.start)+'%';el.style.width=Math.min(num(b.width),100-num(b.start))+'%';el.title=b.title;el.setAttribute('role','img');el.setAttribute('aria-label',b.title+' '+b.state);
    const title=document.createElement('b'),full=document.createElement('span'),short=document.createElement('span');full.className='ps-full';short.className='ps-short';const icon=icons[b.state]?icons[b.state]+' ':'';full.textContent=icon+b.slot;short.textContent=icon+(b.short||shorts[b.slot]||b.slot);title.append(full,short);
    const move=document.createElement('span');move.textContent=b.move;el.append(title,move);
    if(b.mark!=null){const mark=document.createElement('em');mark.className='ps-mark';mark.style.left=num(b.mark)+'%';el.append(mark);}row.append(el);
   }track.append(row);
  }
  const head=document.createElement('i');head.className='ps-head';track.append(head);root.replaceChildren(track);
 }
 const head=root.querySelector('.ps-head');if(head){head.hidden=m.head==null;head.style.left=num(m.head)+'%';}
}
function renderAfterCast(after){
 let panel=$('betaAfterCast');
 if(!panel){panel=document.createElement('section');panel.id='betaAfterCast';panel.className='beta-after-cast';panel.setAttribute('aria-label','After the bell cast');$('afterControls').prepend(panel);}
 panel.hidden=!after?.cast?.length;if(panel.hidden)return;
 const key=JSON.stringify([after.sceneStage,after.stepLabel,after.cast]);if(panel.dataset.key===key)return;panel.dataset.key=key;
 const stage=document.createElement('h3');stage.className='section-h';stage.id='betaAfterStage';stage.textContent=after.stepLabel;stage.setAttribute('role','status');
 const teams=['ours','theirs'].map(side=>{const team=document.createElement('div');team.className='beta-after-team';const label=document.createElement('b');label.textContent=side==='ours'?'Your team':'Opponents';team.append(label);
 for(const member of after.cast.filter(q=>q.side===side)){const row=document.createElement('div');row.className='beta-after-worker';row.dataset.afterWorker=member.id;
 if(member.portrait){const pic=document.createElement('img');pic.src=member.portrait;pic.alt='';pic.className='portrait';row.append(pic);}
 const details=document.createElement('div'),name=document.createElement('strong');name.textContent=member.name;details.append(name);
 if(member.roles?.length){const role=document.createElement('small');role.textContent=member.roles.join(' · ');details.append(role);}row.append(details);team.append(row);}return team;});
 const grid=document.createElement('div');grid.className='beta-after-teams';grid.append(...teams);panel.replaceChildren(stage,grid);
}
function renderChoices(s,after){
 const choice=s.waiting?s.choice:null,live=!!choice&&!after;
 $('tv').classList.toggle('is-decision',live);$('liveDecision').hidden=!live;$('matchControls').hidden=after||live;
 $('pause').disabled=!!choice;$('seek').disabled=!!choice||after;
 txt('mobileControls',live?'Decision required':after?'Decisions':'Match info');if(live){txt('controlHeading','Ringside decision · '+(choice.clock||s.clock));txt('liveDecisionTitle',choice.title);txt('liveDecisionBody',choice.body);}
 const key=JSON.stringify([after,choice]);if(key===choicesKey)return;choicesKey=key;
 const target=$(after?'afterOptions':'liveOptions'),other=$(after?'liveOptions':'afterOptions');other.replaceChildren();
 const buttons=(choice?.options||[]).map(o=>{const b=document.createElement('button');b.className='decision-option';b.dataset.choiceId=o.id;const title=document.createElement('b');title.textContent=o.label;const hint=document.createElement('span');hint.textContent=o.hint;b.append(title,hint);if(after&&o.tags?.length){const tags=document.createElement('span');tags.className='tags';for(const t of o.tags){const chip=document.createElement('i');chip.textContent=t;chip.className=/risk|gamble/i.test(t)?'warn':/▼/.test(t)?'down':/▲/.test(t)?'up':'';tags.append(chip);}b.append(tags);}b.onclick=()=>{for(const button of target.querySelectorAll('button'))button.disabled=true;send('choose',{id:o.id,token:choice.token});};return b;});
 target.replaceChildren(...buttons);
 if(choice&&buttons.length){if(mobileViewport.matches)setMobileMenu(false);selectMobilePanel('controls');$('controlBody').scrollTop=0;buttons[0].focus({preventScroll:true});}else if(!after&&mobileDecisionPending&&!choice){selectMobilePanel('narration');}mobileDecisionPending=live;
}
function showCareerConsequences(lines){const section=$('bvCareerEffects');if(!section||!section.hidden)return;const list=document.createElement('ul');for(const line of lines){const li=document.createElement('li');li.textContent=line;list.append(li);}section.className='bv-career-effects win';const h=document.createElement('h3');h.className='tbar';h.textContent='Career consequences';list.className='bv-report-list';section.replaceChildren(h,list);section.hidden=false;}
let resultShown=false;
function showResult(report){
 const visible=!!report;
 if(resultShown===visible)return;
 resultShown=visible;$('tv').classList.toggle('is-results',visible);$('betaResults').hidden=!visible;
 if(visible){setMobileMenu(false);$('stage').hidden=true;$('callDock').hidden=true;$('score').hidden=true;$('momentum').hidden=true;
  try{$('betaResultBody').innerHTML=window.OfficeBetaResults.render(report);}catch(err){$('betaResultBody').textContent='Detailed report unavailable. Use the original match screen to review the result.';careerError('The result report could not render: '+String(err.message||err));}
  window.OfficeBetaResults.wire($('betaResultBody'));
  txt('stripTitle',current?.fixture?.promotion+' · Full time');$('betaResultBody').scrollTop=0;$('resultHeading').focus({preventScroll:true});
 }else{$('stage').hidden=false;$('score').hidden=false;$('betaResultBody').replaceChildren();}
}
function syncResultAdvance(){const b=$('careerAdvance');b.hidden=true;b.disabled=true;txt('careerAdvance',careerMore?'Next match':'Finish show');if(careerPlay)txt('continueAfter',careerRequired?'Respond after the bell':'After the bell');}
function renderTagRules(tag){
 let el=$('betaTagRules');if(!el){el=document.createElement('div');el.id='betaTagRules';el.className='dim';el.setAttribute('role','status');$('score').insertAdjacentElement('afterend',el);}
 el.hidden=!tag?.ruleName;const text=tag?.ruleName+(tag?.fallScore?' · Falls '+tag.fallScore.w+'–'+tag.fallScore.f:'');if(tag?.ruleName&&el.textContent!==text)el.textContent=text;
}
function renderTagCondition(tag){
 let panel=$('betaTagCondition');
 if(!panel){panel=document.createElement('details');panel.id='betaTagCondition';panel.className='ringside-plan';const summary=document.createElement('summary');summary.className='section-h';summary.textContent='Tag team condition';const body=document.createElement('div');body.id='betaTagConditionBody';panel.append(summary,body);$('matchControls').prepend(panel);}
 panel.hidden=!tag;if($('betaTagInterventions'))$('betaTagInterventions').hidden=!tag;if(!tag)return;
 const key=JSON.stringify(tag);if(panel.dataset.key===key)return;panel.dataset.key=key;
 const body=$('betaTagConditionBody'),control=document.createElement('p');control.textContent=tag.controlText+(tag.pressureText?' · '+tag.pressureText:'');control.id='betaTagLiveControl';
 const rows=['w','f'].flatMap(side=>tag[side].members.map(q=>{const row=document.createElement('div');const name=document.createElement('b');name.textContent=q.short;const info=document.createElement('small');info.textContent=' · '+(q.legal?'Legal':'On apron')+' · Stamina '+q.stamina+' · Damage '+q.damage+(q.injured?' · Injured'+(q.injuryPart?' ('+q.injuryPart+')':''):'');row.append(name,info);return row;}));
 const feedback=document.createElement('p');feedback.id='betaTagCallFeedback';feedback.className='dim';feedback.hidden=!tag.callFeedback;feedback.textContent=tag.callFeedback?.text||'';
 body.replaceChildren(control,...rows,feedback);
 let prefs=$('betaTagInterventions');
 if(!prefs){
  prefs=document.createElement('fieldset');prefs.id='betaTagInterventions';
  const legend=document.createElement('legend');legend.textContent='Ringside decisions';const hint=document.createElement('p');hint.className='dim';hint.textContent='Tick to pause and decide at a real opportunity. Unticked: your wrestlers decide automatically.';prefs.append(legend,hint);
  for(const [id,label,action] of [['Interference','Ask before an apron shot','tag-interference'],['Rescue','Ask before a partner save','tag-rescue'],['Counter','Ask before alerting the referee','tag-counter']]){
   const row=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.id='betaAsk'+id;check.onchange=()=>send(action,{on:check.checked});row.append(check,' '+label);prefs.append(row);
  }
  panel.insertAdjacentElement('afterend',prefs);
 }
 for(const id of ['Interference','Rescue','Counter']){const check=$('betaAsk'+id);check.checked=!!tag['ask'+id];check.disabled=!tag.canSetInterventions||id==='Counter'&&['nodq','anywhere'].includes(tag.stipulation);if(id==='Interference'){check.parentElement.lastChild.textContent=['nodq','anywhere'].includes(tag.stipulation)?' Ask before legal apron interference':' Ask before an illegal apron shot';}}
}
function render(s){current=s;if(careerPlay&&!careerSettled&&Array.isArray(s.journal)&&s.journal.length>careerJournalCount){careerJournalCount=s.journal.length;parentMessage('beta-career-progress',{journal:s.journal});}if(s.mode==='debrief'&&s.result){renderTagRules(null);if(careerPlay&&!careerSent&&!careerFailed){careerSent=true;$('continueAfter').disabled=true;$('careerResultStatus').hidden=false;txt('careerResultStatus','Finalising the match…');parentMessage('beta-career-settle',{journal:s.journal,receipt:s.result.receipt});}showResult(s.result);if(careerPlay&&careerSettled){$('continueAfter').disabled=careerBusy||careerFailed;showCareerConsequences(careerConsequences);}syncResultAdvance();return;}showResult(null);setupCatalog(s.catalog);fixtureDetails=s.fixture||fixtureDetails;const after=moment==='after'||['after','career-wait','complete'].includes(s.mode);if(s.mode==='after')moment='after';renderMode(after);renderTagCondition(after?null:s.tag);renderTagRules(after?null:s.tag);
 for(const [key,id] of [['w','w'],['f','f']]){const p=s[key];if(!p)continue;txt(id+'Name',p.short||p.name);pct(id+'Energy',p.energy);if(p.path&&$(''+id+'Pic').getAttribute('src')!==p.path){$(id+'Pic').src=p.path;$(id+'Pic').alt=p.name;}}
 $('pause').disabled=!!s.audioPending;$('seek').disabled=!!s.audioPending;$('sound').disabled=!!s.audioPending;txt('sound',s.audioPending?'Enable sound on TV':s.sound?'Sound: on':'Sound: off');$('sound').setAttribute('aria-pressed',String(!!s.sound));$('sound').title=s.soundStatus||'Toggle sound';txt('notice',s.audioPending?'Choose sound on the television to start.':s.sound&&/blocked|music unavailable/i.test(s.soundStatus||'')?'Audio unavailable or blocked — click the TV to retry.':previewNotice());txt('clock',s.clock);txt('stars',Number.isFinite(s.rating)?s.rating.toFixed(2)+' ★':'–');txt('crowd',s.crowd);pct('crowdBar',s.crowd);$('crowdMeter').setAttribute('aria-valuenow',String(num(s.crowd)));renderLayout(s.layout);pct('momBar',50+(Number(s.momentum)||0)/2);$('momentum').setAttribute('aria-valuenow',String(Math.round(Number(s.momentum)||0)));txt('callsLeft',s.remaining==null?'—':'●'.repeat(Math.max(0,Math.min(3,s.remaining)))+'○'.repeat(3-Math.max(0,Math.min(3,s.remaining))));txt('pause',s.paused?'Resume':'Pause');archive();
 const ck=JSON.stringify([s.calls,s.tag&&[s.tag.auto,s.tag.requested,s.tag.canTag,s.tag.canHold,s.tag.tagStatus,s.tag.canSetInterventions]]);$('callDock').classList.toggle('is-tag-dock',!!s.tag);if(ck!==callsKey){callsKey=ck;const frag=document.createDocumentFragment();(s.calls||[]).forEach(o=>{const b=document.createElement('button');b.className='btn call';b.dataset.callId=o.id;b.disabled=!o.enabled;b.textContent=o.pending?(o.id==='big'?'Big spot queued':'Return requested'):o.name;b.classList.toggle('pending',!!o.pending);b.title=o.pending?(o.id==='big'?'Waiting for a legal opening':'Waiting for witnessed return to the layout'):o.hint;b.onclick=()=>send('call',{id:o.id});frag.append(b);});if(s.tag){const t=document.createElement('button');t.className='btn call tag-call';t.disabled=!s.tag.canTag&&!s.tag.canHold;t.textContent=s.tag.canHold?'Hold in ring':s.tag.requested?'Tag committed':'Call for a tag';t.classList.toggle('pending',!!s.tag.requested);t.title=s.tag.canHold?'Withdraw the queued tag and switch off automatic tags':s.tag.tagStatus;t.onclick=()=>send(s.tag.canHold?'tag-hold':'tag');frag.append(t);const l=document.createElement('label');l.className='tag-auto';const box=document.createElement('input');box.type='checkbox';box.checked=!!s.tag.auto;box.disabled=!s.tag.canSetInterventions;box.onchange=()=>send('tag-auto',{on:box.checked});l.title='Let partners call tags automatically';l.append(box,' Auto tags');frag.append(l);const status=document.createElement('small');status.className='dim';status.textContent=s.tag.tagStatus;frag.append(status);}$('calls').replaceChildren(frag);}
 renderAfterCast(after?s.after:null);
 if(after&&s.after){txt('afterTitle',s.after.title||s.after.stepLabel);txt('afterAsk',s.after.sceneStage==='playing'?'Watch the scene unfold. The next decision will appear when it is ready.':s.after.ask||s.after.planLabel);const k=JSON.stringify(s.after.log);if(k!==afterKey){afterKey=k;const frag=document.createDocumentFragment();for(const entry of s.after.log||[]){const row=document.createElement('div');row.className='bub '+(entry.side==='w'?'l':entry.side==='f'?'r':'c aside');const say=document.createElement('div');say.className='say';if(entry.who){const small=document.createElement('small');small.textContent=entry.who;say.append(small);}const p=document.createElement('p');p.textContent=entry.text;say.append(p);if(entry.portrait){const pic=document.createElement('span');pic.className='pf';const img=document.createElement('img');img.className='portrait';img.src=entry.portrait;img.alt=entry.who||'';pic.append(img);row.append(pic);}row.append(say);frag.append(row);}$('afterTalk').replaceChildren(frag);$('afterTalk').scrollTop=$('afterTalk').scrollHeight;}
 const cons=s.after.cons||[];$('consequences').hidden=!cons.length;$('cons').replaceChildren(...cons.map(o=>{const li=document.createElement('li');li.className=o.tone>0?'up':o.tone<0?'down':'';li.textContent=o.text;return li;}));}
 renderChoices(s,after);
 $('footNext').hidden=s.mode!=='complete'||careerPlay;const advance=$('careerAdvance'),complete=careerPlay&&s.mode==='complete'&&!careerFailed;advance.hidden=!complete;if(complete)advance.disabled=careerBusy;if(careerPlay)txt('careerAdvance',careerMore?'Next match':'Finish show');txt('foot',careerPlay?'':careerMode?'Career replay · actual match configuration · no settlement':after?'The bell has gone. This is an isolated test bout.':'Layout prototype · actual ring renderer · isolated test match');}
 window.addEventListener('message',e=>{if(e.source!==frame.contentWindow||e.origin!==location.origin)return;const d=e.data;if(d?.type==='beta-ready')send('start',{moment,sound:soundOn,crt:crtOn,...(careerMode?{production:careerSnapshot}:{})});else if(d?.type==='beta-state'){try{render(d.state);}catch(err){careerError('Match display interrupted: '+String(err.message||err));}}else if(d?.type==='beta-career-event'&&careerPlay&&careerSettled&&!careerBusy){careerBusy=true;parentMessage('beta-career-after-choice',{stage:d.stage,id:d.id,logLength:d.logLength});}else if(d?.type==='beta-error'){careerFailed=true;careerError('Ring view could not load: '+String(d.message));}});
 $('continueAfter').onclick=()=>{if(!resultShown)return;if(careerPlay){if(!careerSettled||careerBusy)return;careerBusy=true;syncResultAdvance();$('continueAfter').disabled=true;$('careerResultStatus').hidden=false;txt('careerResultStatus','Preparing the post-match scene…');parentMessage('beta-career-after');}else send('continue-after');};$('matchTab').onclick=()=>launch('match');$('afterTab').onclick=()=>launch('after');$('restart').onclick=()=>launch(moment);$('footNext').onclick=()=>launch('match');$('careerAdvance').onclick=()=>{if(careerBusy||careerFailed)return;careerBusy=true;$('careerAdvance').disabled=true;parentMessage('beta-career-advance');};$('betaFallback').onclick=()=>{if(careerSnapshot?.token&&careerSource)parentMessage('beta-career-fallback');else if(!embeddedCareer)window.close();};$('pause').onclick=()=>send('pause');$('sound').onclick=()=>{soundOn=!(current?.sound??soundOn);send('sound',{on:soundOn});};$('crt').onclick=()=>{crtOn=!crtOn;try{localStorage.setItem('office.beta.crt',crtOn?'1':'0');}catch(_){}showCRT();send('crt',{on:crtOn});};$('seek').onclick=()=>send('seek');$('camera').onchange=e=>send('camera',{value:e.target.value});for(const b of document.querySelectorAll('[data-speed]'))b.onclick=()=>{send('speed',{value:b.dataset.speed});for(const q of document.querySelectorAll('[data-speed]'))q.setAttribute('aria-pressed',String(q===b));};$('allLines').onclick=()=>{filter='all';$('allLines').setAttribute('aria-pressed','true');$('keyLines').setAttribute('aria-pressed','false');archive();};$('keyLines').onclick=()=>{filter='key';$('allLines').setAttribute('aria-pressed','false');$('keyLines').setAttribute('aria-pressed','true');archive();};$('mobileNarration').onclick=()=>selectMobilePanel('narration');$('mobileControls').onclick=()=>selectMobilePanel('controls');$('closeSetup').onclick=()=>{$('testSetup').open=false;$('testSetup').querySelector('summary')?.focus();};$('mobileMenu').onclick=()=>setMobileMenu($('mobileMenu').getAttribute('aria-expanded')!=='true');document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('mobileMenu').getAttribute('aria-expanded')==='true'){setMobileMenu(false);$('mobileMenu').focus();}});mobileViewport.addEventListener('change',placeMobileControls);placeMobileControls();setupForm();
 if(careerMode){
  $('testSetup').hidden=true;if(careerPlay){$('tv').dataset.careerLive='true';for(const id of ['matchTab','afterTab','restart','betaBackLink','foot'])$(id).hidden=true;txt('betaNavMode','· BETA-VISION');$('tv').setAttribute('aria-label','Live match');$('fixtureConfigurationLabel').textContent='Agreed match details';document.title='The Office — Match night';}
  txt('stripTitle',careerPlay?'Preparing the ring…':'Preparing career replay…');txt('notice',previewNotice());
  const source=careerSource;
  if(!source){careerError('Open match night from The Office.');return;}
  const receive=e=>{
   if(e.origin!==location.origin||e.source!==source||e.data?.type!=='beta-career-fixture')return;
   window.removeEventListener('message',receive);clearTimeout(timeout);
   if(e.data.snapshot?.version!==1){careerError('The career replay configuration is missing or unsupported.');return;}
   careerSnapshot=e.data.snapshot;if(careerPlay&&(!careerSnapshot.checkpoint||!careerSnapshot.token)){careerError('Live career configuration unavailable. Return to the office.');return;}careerSettled=careerSent=!!careerSnapshot.committed;careerMore=!!careerSnapshot.more;careerRequired=!!careerSnapshot.requiredAfter;careerConsequences=careerSnapshot.consequences||[];careerJournalCount=careerSavedCount=-1;launch('match');
  };
  window.addEventListener('message',receive);
  const timeout=setTimeout(()=>{window.removeEventListener('message',receive);careerError('No match configuration received. Reopen match night.');},30000);
  if(careerPlay)window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==source||!careerSnapshot||e.data?.token!==careerSnapshot.token)return;const d=e.data;if(d.type==='beta-career-saved'){if(d.count>=careerSavedCount){careerSavedCount=d.count;$('careerSaveStatus').hidden=d.saved!==false;txt('careerSaveStatus',d.saved===false?'Browser save failed. Keep this page open.':'');}}else if(d.type==='beta-career-settled'){careerSettled=true;careerMore=d.more??careerMore;careerRequired=!!d.requiredAfter;careerConsequences=d.consequences||[];$('continueAfter').disabled=careerFailed;$('careerResultStatus').hidden=d.saved!==false;txt('careerResultStatus',d.saved===false?'Result recorded in memory — browser save failed.':'');$('careerSaveStatus').hidden=d.saved!==false;txt('careerSaveStatus',d.saved===false?'Browser save failed. Keep this page open.':'');showCareerConsequences(careerConsequences);syncResultAdvance();}else if(d.type==='beta-career-after-state'){careerBusy=false;$('careerResultStatus').hidden=true;send('career-after-state',{state:d.state,career:d.career,choice:d.choice});}else if(d.type==='beta-career-failure'){careerBusy=false;careerFailed=true;$('careerAdvance').hidden=true;$('continueAfter').disabled=true;$('careerResultStatus').hidden=false;txt('careerResultStatus',d.message);careerError(d.message);}});
  source.postMessage({type:'beta-career-ready'},location.origin);
 }else launch('match');
})();
