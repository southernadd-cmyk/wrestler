/* THE OFFICE v2.2 — regional circuit management layer */
(function(root){'use strict';
const D=root.OfficeData;
// A separate entry point opts into an isolated career namespace. The desktop keys remain unchanged.
const switchEdition=root.OfficeCareerEdition==='switch';
const preview=root.OfficePreviewNamespace==='tagteams';
const STORE=preview?(switchEdition?'the-office-tagteams-switch-v22':'the-office-tagteams-v22'):(switchEdition?'the-office-switch-v22':'the-office-v22');
const PRIOR_STORE=preview||switchEdition?STORE:'the-office-v21';
const LEGACY_STORE=preview||switchEdition?STORE:'the-office-v2';
// Only the Switch entry point installs this adapter. Desktop/preview behavior is unchanged.
const careerStorage=()=>switchEdition&&!preview&&root.OfficeProfileStorage?root.OfficeProfileStorage:localStorage;
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const r10=n=>Math.round(n/10)*10;
const money=n=>(n<0?'−':'')+'£'+Math.abs(Math.round(n)).toLocaleString('en-GB');
let S=null;
let settlementDepth=0;
let storageState={ok:null,lastSaved:null};
function saveStatus(){return {...storageState};}
function resultRecorded(c){
 const id=c?.id;
 return !!(id&&S&&(S.resultIds?.includes(id)||S.history?.some(h=>h.cid===id)||S.seasonResults?.some(h=>h.cid===id)));
}
// Diagnostic notices are part of the career: previously optional simulation
// failures vanished completely. Keep the last twelve, including their origin.
function reportError(source,error){
 const message=String(error?.message||error||'Unknown error').slice(0,240);
 const at=Date.now(),period=S?(S.season-1)*16+S.week:0;
 if(S){
  S.systemErrors??=[];
  const last=S.systemErrors.at(-1);
  if(last?.source===source&&last.message===message&&last.period===period){
   last.count=(last.count||1)+1;last.at=at;
  }else{
   S.systemErrors.push({source:String(source),message,period,season:S.season,week:S.week,at,count:1});
   S.systemErrors=S.systemErrors.slice(-12);
  }
  save();
 }
 if(typeof console!=='undefined')console.error('[The Office] '+source+': '+message,error);
 if(root.OFFICE_STRICT||settlementDepth)throw error instanceof Error?error:new Error(message);
}
function systemErrors(){return (S?.systemErrors||[]).slice();}

function rand(){S.seed=(Math.imul(S.seed||1932,1664525)+1013904223)>>>0;return S.seed/4294967296}
const ri=(a,b)=>Math.floor(rand()*(b-a+1))+a;
const one=a=>a[Math.floor(rand()*a.length)];
const uid=p=>p+'-'+S.week+'-'+Math.floor(rand()*1e9).toString(36);

/* ---------- player manager identity (cosmetic; never uses simulation RNG) ---------- */
// Fictional names inspired by British wrestling history. No real ring names
// or team names are offered as player defaults.
const BRITISH_PEOPLE=Object.freeze([
 'Mickey McVale','Jackie Palfrey','Les Kellaway','Johnny Sainthill','Billy Robden',
 'Adrian Lanehart','Mark Rocford','Jimmy Brakesley','Bert Regent','Vic Falconhurst',
 'Geordie Kittow','Bert Biggs','Gordon Hayrick','Ken Nakasen',
 'Davy Boy Steele','Colin Wriston','Marty Jowett','Tony St. Carr','Pat Rookwood',
 'Johnny Quayle','Max Crabbett','Brian Dixley','Owen Wyllan',
 'Georgie Gilt','Lloyd Ryeland','Paul Lincombe','Ricky Squire',
 'Mitzi Millward','Klondyke Kay','Rusty Braithwaite','Nicky Montrose','Sue Britton',
 'Sweet Saskia','Jackie Brindle','Maggie Mounthaven','Rani Catchpole'
]);
// Fictional nods to classic tag teams and modern British factions.
const BRITISH_HISTORIC_GROUPS=Object.freeze([
 'The Crown Cousins','The Pavilion Aces','The Bootlace Belles',
 'The Albion Stronghold','The First Bell','The Pennine Powerhouse',
 'The Handlebar Heights','The Black Country Bruisers'
]);
// Original names evoking the British halls, camps and catch circuit.
const BRITISH_HOMAGE_STABLES=Object.freeze([
 'The Saturday Matmen','The Lancashire Hookers','The Wigan Catch Club',
 'The Seaside Grapplers','The Town Hall Heels','The Northern Circuit',
 'The Matinee Men','The Blackpool Grapplers','The Working Men’s Club',
 'The Iron Mat','The All-Star Matmen','The Royal Albert Crew',
 'The Six-Round Society','The Holiday Camp Heroes','The Half-Nelson Club',
 'The Four O’Clock Club','The Pier Pavilion Crew','The Public Warning Club',
 'The Civic Hall Collective','The Catchweight Company'
]);
const BRITISH_STABLES=Object.freeze([...BRITISH_HISTORIC_GROUPS,...BRITISH_HOMAGE_STABLES]);
const LEGACY_PLACEHOLDER=Object.freeze({manager:'Alex Morgan',stable:'The New Guard'});
function identityHash(value){
 let h=2166136261;for(const char of String(value))h=Math.imul(h^char.charCodeAt(0),16777619);
 return h>>>0;
}
function identityPick(list,seed,salt){
 const i=seed===null||seed===undefined?Math.floor(Math.random()*list.length):
  identityHash(String(seed)+'|'+salt)%list.length;
 return list[i];
}
function suggestIdentity(seed=null){
 // Uses presentation-only randomness, never the career simulator's PRNG.
 // Imported legacy saves derive the same identity from their original seed.
 return {
  manager:identityPick(BRITISH_PEOPLE,seed,'manager'),
  stable:identityPick(BRITISH_STABLES,seed,'stable'),
  portrait:seed===null||seed===undefined?Math.floor(Math.random()*16):
   identityHash(String(seed)+'|portrait')%16
 };
}
function normaliseIdentity(raw){
 const fallback=raw?.manager&&raw?.stable?null:suggestIdentity();
 const clean=(value,otherwise,max)=>typeof value==='string'?
  (value.replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,max)||otherwise):otherwise;
 return {
  manager:clean(raw?.manager,fallback?.manager||BRITISH_PEOPLE[0],42),
  stable:clean(raw?.stable,fallback?.stable||BRITISH_STABLES[0],42),
  portrait:Number.isInteger(raw?.portrait)&&raw.portrait>=0&&raw.portrait<16?
   raw.portrait:(fallback?.portrait??0)
 };
}
const IDENTITY_ARCHIVE=Object.freeze({people:BRITISH_PEOPLE,groups:BRITISH_HISTORIC_GROUPS,
 homages:BRITISH_HOMAGE_STABLES,stables:BRITISH_STABLES});
function setIdentity(value){
 if(!S)return false;
 S.identity=normaliseIdentity(value);save();return true;
}

/* ---------- lifecycle ---------- */
function fresh(identity){
 root.OfficeAcademy?.reset();
 S={v:22,identity:normaliseIdentity(identity),seed:(Date.now()%100000)+7,careerSeed:null,season:1,week:1,cash:2250,rep:22,focus:2,monthReview:null,coach:null,futureBookings:[],circuitReviews:[],business:{training:0,negotiated:0,meetings:0,kept:0,broken:0},roster:[],free:D.TALENT.map(t=>({...t})),
  promoters:D.PROMOS.map(p=>({...p,blacklist:0,matches:0,best:0})),offers:[],card:[],feuds:{},inbox:[],history:[],resultIds:[],systemErrors:[],
  goals:{},recentTypes:{},books:[],trainingReviews:[],seasonResults:[],over:null};
 // Never change this as the weekly PRNG advances. It identifies this career's
 // underlying circuit outcomes without touching legacy career random sequences.
 S.careerSeed=S.seed;
 root.OfficeAcademy?.restore(S);
 msg({from:'The office',subject:'The keys are yours',kind:'info',body:[
  `${S.identity.manager}, you are now managing ${S.identity.stable}.`,
  'You have £2,250, an empty locker room and four promoters who might return your calls.',
  'Sign talent from Roster. Book them on Bookings. Press Continue and you go to the ring with them.',
  'Promoters decide who wins. You decide how it gets there, and what happens when it goes wrong.',
  'You have TWO management meetings each week. Spend them wisely; training has a real cost and tired wrestlers make costly mistakes.'
 ]});
 msg({from:'Your backer',subject:'Four weeks to prove yourselves',kind:'info',body:[`I will review ${S.identity.stable} at the end of week four.`,
  'Put on at least one three-star match AND meet two of these three conditions: keep £750 in the bank, reach reputation 30, and develop one wrestler by at least two skill points.',
  'Make it, and I will invest £450. Miss it, and the money goes elsewhere. We will still be here to discuss season objectives.']});
 msg({from:'The office',subject:'Season 1 objectives',kind:'info',body:[`This season, ${S.identity.stable} is expected to:`,...goalList().map(g=>'• '+g.text)]});
 root.OfficeTerritory?.prepare(S,true);
 root.OfficeWorldV4?.activate(S);
 prepareCareerStatuses(S);
 prepareCareerLedger(S);
 prepareTitleHistory(S);
 prepareCareerMilestones(S);
 prepareCareerTimeline(S);
 prepareAnnualAwards(S);
 prepareHallOfFame(S);
 root.OfficeTagCircuit?.prepare(S);
 root.OfficeRingfax?.prepareFans(S);
 makeOffers();save();return S;
}
function goalList(){const n=S.season;return [
 n<=5?{id:'rep',text:`Reach reputation ${Math.min(100,40+(n-1)*15)}`,done:S.rep>=Math.min(100,40+(n-1)*15)}:
 {id:'rep',text:'Work two programme chapters this season',done:(S.goals?.programmeChapters||0)>=2},
 {id:'union',text:'Get a booking with Grand Union',done:!!S.goals.union},
 {id:'four',text:'Produce a four-star match',done:!!S.goals.four},
 {id:'solvent',text:'Finish the season in the black',done:S.cash>=0}
]}
function hydrate(x){
 if(!x || ![20,21,22].includes(x.v) || !Array.isArray(x.roster)||!Array.isArray(x.offers))return null;
 if(!Array.isArray(x.free))x.free=[];
 // The old release silently set this exact placeholder pair on legacy saves.
 // Migrate it once, while preserving a portrait the player selected.
 const legacy=!x.identity||(x.identity.manager===LEGACY_PLACEHOLDER.manager&&
  x.identity.stable===LEGACY_PLACEHOLDER.stable);
 const selectedPortrait=x.identity?.portrait;
 const identity=legacy?suggestIdentity(x.careerSeed??x.seed):x.identity;
 if(legacy&&Number.isInteger(selectedPortrait)&&selectedPortrait>=0&&selectedPortrait<16)
  identity.portrait=selectedPortrait;
 x.v=22;x.identity=normaliseIdentity(identity);x.careerSeed??=x.seed;x.systemErrors??=[];x.coach??=null;x.futureBookings??=[];x.circuitReviews??=[];for(const o of x.offers){o.eventAbs??=(x.season-1)*16+x.week;o.expiresAbs??=(x.season-1)*16+x.week;}x.focus=Number.isInteger(x.focus)?x.focus:2;x.monthReview??=null;x.business??={training:0,negotiated:0,meetings:0,kept:0,broken:0};x.books??=[];x.trainingReviews=Array.isArray(x.trainingReviews)?x.trainingReviews.slice(-12):[];x.goals??={};x.seasonResults??=(x.history||[]).slice().reverse().map(h=>({cid:h.cid||null,season:h.season,week:h.week,wid:h.wid,name:h.name,foe:h.foe,stars:h.stars}));x.resultIds??=[...x.seasonResults,...(x.history||[])].map(h=>h.cid).filter(Boolean).slice(-2048);
 root.OfficeAcademy?.restore(x);
 for(const w of x.roster){w.age??=D.findWrestler?.(w.id)?.age??30;w.training??='ring';w.intensity??='light';w.progress??={};w.flags??={};w.promise??=null;w.startSkills??={ring:w.ring,mic:w.mic,psych:w.psych,safe:w.safe};w.program??=null;w.prep??={};w.prepHistory??=[];w.trend??=[];w.session??=null;w.learned??=[];w.learning??=null;w.micWork??={};w.rehearsedAt??=null;w.wear??={};w.niggle??=0;w.nigglePart??=null;w.relapse??=null;if(w.injury && !Number.isInteger(w.injurySince))w.injurySince=(x.season-1)*16+x.week-1;}
 root.OfficeTerritory?.prepare(x);
 root.OfficeWorldV4?.activate(x);
 prepareCareerStatuses(x);
 prepareCareerLedger(x);
 prepareTitleHistory(x);
 prepareCareerMilestones(x);
 prepareCareerTimeline(x);
 prepareAnnualAwards(x);
 prepareHallOfFame(x);
 root.OfficeTagTeams?.reconcile(x);
 // Repair an in-progress first-week save affected by the old UI-only checklist.
 if(x.season===1&&x.week===1&&x.roster.some(w=>typeof w.session==='string'&&['rehearse','learn','mic','tag'].includes(sessionKind(w.session))))markTrainingConfigured(x);
 root.OfficeTagCircuit?.restore(x);
 root.OfficeRingfax?.prepareFans(x);
 return x;
}
// Import is transactional with respect to the active career reference. Reject
// malformed saves before they can replace it. Legacy version numbers remain valid.
function importCareer(x){
 if(!x||![20,21,22].includes(x.v)||!Number.isFinite(x.cash)||!Number.isInteger(x.season)||x.season<1||
  !Number.isInteger(x.week)||x.week<1||x.week>16||
  !['roster','offers','card','inbox','history','promoters'].every(k=>Array.isArray(x[k])))return false;
 try{const candidate=hydrate(JSON.parse(JSON.stringify(x)));if(!candidate)return false;S=candidate;return true;}
 catch(e){root.OfficeAcademy?.restore(S);return false;}
}
// Match snapshots are subordinate to the career ledger. A settled bout can
// never be replayed and a previous week's result cannot advance the current one.
function recoverNight(saved){
 if(!S)return null;
 const now=abs(),card=[...S.card.filter(c=>c.eventAbs===now),...(root.OfficeTagBookings?.pending(S)||[])].filter(c=>!resultRecorded(c)).sort((a,b)=>D.SLOTS[a.slot].rank-D.SLOTS[b.slot].rank),ids=card.map(c=>c.id);
 const pending=S.after?.autonomous;
 const resume=S.after?.resumeScene,scene=resume?.period===now&&['angle','follow','mic','done'].includes(resume.state?.stage)&&S.history.some(h=>h.cid===resume.state.cid&&(h.season-1)*16+h.week===now)?resume.state:null;
 const resultsFor=(queue,previous=[])=>queue.map(cid=>{
  const h=S.history.find(x=>x.cid===cid&&(x.season-1)*16+x.week===now);
  if(!h)return null;
  const old=previous.find(x=>x.cid===cid),baseConsequences=h.consequences?.map(x=>x.text)||h.notes||[];
  return {...old,name:h.name,foe:h.foe,stars:h.stars,cid:h.cid,wid:h.wid,rid:h.rid,pid:h.pid,season:h.season,week:h.week,actualOutcome:h.outcome,bookedFinish:h.finish,baseConsequences,consequences:[...new Set([...baseConsequences,...(h.after?.effects||[])])]};
 }).filter(Boolean);
 const required=pending?.required&&pending.stage!=='done'&&S.history.some(h=>h.cid===pending.cid&&(h.season-1)*16+h.week===now);
 const valid=!!saved&&Array.isArray(saved.queue)&&saved.queue.length>0&&new Set(saved.queue).size===saved.queue.length&&
  Number.isInteger(saved.i)&&saved.i>=0&&saved.i<=saved.queue.length&&(saved.period??saved.before?.abs)===now&&
  (saved.careerSeed==null||saved.careerSeed===S.careerSeed)&&
  saved.queue.every(id=>ids.includes(id)||S.history.some(h=>h.cid===id&&(h.season-1)*16+h.week===now));
 if(required||scene){
  const active=scene?.cid===pending?.cid?scene:required?pending:scene;
  const prefix=valid?saved.queue.filter(id=>resultRecorded({id})): [active.cid];
  if(!prefix.includes(active.cid))prefix.push(active.cid);
  const queue=[...prefix,...(valid?saved.queue.filter(id=>ids.includes(id)):ids),...ids.filter(id=>!valid||!saved.queue.includes(id))];
  const beta=valid&&saved.beta?.cid===active.cid?{...saved.beta,finalCheckpoint:saved.beta.finalCheckpoint||(saved.M?.done?saved.M:null)}:null;
  return {...(valid?saved:{}),beta,queue:[...new Set(queue)],i:prefix.length,stage:'after',after:JSON.parse(JSON.stringify(active)),afterReady:null,M:null,
   results:resultsFor(prefix,valid?saved.results||[]:[]),speed:valid?saved.speed||'slow':'slow',careerSeed:S.careerSeed,period:now};
 }
 if(!valid)return null;
 const current=saved.queue[saved.i];
 // Tags keep the queue index on the current bout through its paid result and
 // aftermath. Its stage/engine is atomically saved in the career itself.
 if(saved.stage==='tag'&&saved.queue.slice(0,saved.i).every(id=>resultRecorded({id}))){
  const fixture=S.tagBookings?.fixtures.find(c=>c.id===current&&c.week===now);
  if(fixture&&(ids.includes(current)||fixture.status==='complete'&&resultRecorded({id:current})))return {...saved,results:resultsFor(saved.queue.slice(0,saved.i),saved.results||[])};
 }
 const completed=saved.stage==='result'||saved.stage==='after';
 if(completed&&saved.i>0&&resultRecorded({id:saved.queue[saved.i-1]})&&
  (saved.stage==='result'?typeof saved.resultHTML==='string':saved.after?.cid===saved.queue[saved.i-1]&&['angle','follow','mic','done'].includes(saved.after.stage)))return {...saved,results:resultsFor(saved.queue.slice(0,saved.i),saved.results||[])};
 if(ids.includes(current)&&saved.stage!=='result'&&saved.stage!=='after'&&saved.queue.slice(0,saved.i).every(id=>resultRecorded({id})))return saved;
 // A refresh between settling a match and saving its presentation must not
 // restore that match engine. Resume the remaining card or a safe show summary.
 const done=saved.queue.filter(id=>resultRecorded({id}));
 const remaining=[...saved.queue.filter(id=>ids.includes(id)),...ids.filter(id=>!saved.queue.includes(id))];
 return {...saved,queue:[...done,...remaining],i:done.length,results:resultsFor(done,saved.results||[]),stage:remaining.length?'prep':'recovered-result',M:null,plan:null,promo:null,after:null,afterReady:null,signing:null,segment:null,seg:null,resultHTML:null};
}
function load(){
 for(const key of [STORE,PRIOR_STORE,LEGACY_STORE]){
  try{const x=hydrate(JSON.parse(careerStorage().getItem(key)));if(x){S=x;save();return S}}catch(e){}
 }
 return null;
}
// Synchronous settlements are persisted as a single complete career image.
// Nested saves (including the core's lexical save()) must never publish a
// half-applied match or week. A thrown error restores the previous state;
// a storage error leaves the complete in-memory career available for export.
function atomicSettlement(work){
 if(settlementDepth)return work();
 const previous=JSON.stringify(S);
 settlementDepth=1;
 let value;
 try{value=work();}
 catch(error){
  S=JSON.parse(previous);
  root.OfficeAcademy?.restore(S);
  throw error;
 }finally{settlementDepth=0;}
 save();return value;
}
function save(){
 if(settlementDepth)return true;
 try{
  root.OfficeTagTeams?.reconcile(S);
  root.OfficeTagCircuit?.reconcile(S);
  root.OfficeTagBookings?.reconcile(S);
  careerStorage().setItem(STORE,JSON.stringify(S));
  storageState={ok:true,lastSaved:Date.now()};
 }catch(e){
  // Never report that a change is safe if storage is blocked or full.
  storageState={ok:false,lastSaved:storageState.lastSaved};
 }
 if(typeof root.dispatchEvent==='function'&&typeof root.Event==='function')
  root.dispatchEvent(new root.Event('office-save-status'));
 return storageState.ok;
}
function hasSave(){try{return !!JSON.parse(careerStorage().getItem(STORE)||careerStorage().getItem(PRIOR_STORE)||careerStorage().getItem(LEGACY_STORE))?.v}catch(e){return false}}
function wipe(){try{careerStorage().removeItem(STORE)}catch(e){}}

/* ---------- lookups ---------- */
// W is an ownership check as well as a personal record lookup. Never
// return synthetic team profiles to wrestler management or mutation code.
const W=id=>S.roster.find(w=>w.id===id);
// Only contract negotiation can resolve a team as a negotiating party.
function negotiatingParty(id){
 const w=W(id);if(w)return w;
 const t=root.OfficeTagBookings?.profile(S,id);
 return t?.owner==='player'?t:undefined;
}
// Personal state survives a contract; market price and contract obligations do not.
const PERSONAL_FIELDS=['age','ceiling','ring','mic','psych','safe','heat','morale','loyal','fatigue',
 'injury','injurySince','wear','niggle','nigglePart','relapse','retireWarned',
 'learned','learning','micWork','progress','trend','prepHistory','matches','wins','starSum','best','startSkills',
 'tier','careerStage','standing','careerStatus'];
function personalRecord(w){
 const record={};
 for(const k of PERSONAL_FIELDS)if(w[k]!==undefined)record[k]=w[k];
 return JSON.parse(JSON.stringify(record));
}
function personnel(s,id){
 const base=D.findWrestler?.(id)||D.FOES.find(f=>f.id===id)||D.TALENT.find(f=>f.id===id);
 if(!base)return undefined;
 return {...base,...(s?.worldV4?.personnel?.[id]||{}),...(s?.free?.find(w=>w.id===id)||{})};
}
// Update the authoritative personnel record, not a detached lookup object.
 // Only personal fields survive a contract change; never overwrite contract terms.
 function updatePersonnel(s,id,patch){
  if(!s||!id||!patch)return null;
  const owned=s.roster.find(w=>w.id===id),worker=owned||personnel(s,id);
  if(!worker||s.worldV4?.contracts[id]?.owner==='retired')return null;
  const record=personalRecord(patch);
  if(owned){Object.assign(owned,record);return owned;}
  const world=s.worldV4;if(!world)return null;
  const merged=personalRecord({...worker,...record});
  world.personnel??={};world.personnel[id]=merged;
  const free=s.free.find(w=>w.id===id);if(free)Object.assign(free,personalRecord(merged));
  return personnel(s,id);
 }
 // Career records are independent of contracts and the rolling match reports.
 // A save predating this ledger has incomplete earlier evidence: keep its
 // surviving counters as a separate baseline, never invent missing outcomes.
 // A compact lineage per championship: one entry per reign, not per match.
 function titleHolderSnapshot(s,div,id,source){
  if(div!=='tags')return {holder:id,name:D.findWrestler(id)?.name||id,members:[id]};
  const team=s.tagTeams?.teams.find(t=>t.id===id);
  return {holder:id,name:source?.name||team?.name||id,members:[...(source?.members?.length?source.members:team?.members||[])]};
 }
 function startReign(s,div,id,week,how,source=null,partial=false){
  return {...titleHolderSnapshot(s,div,id,source),start:week,end:null,wonBy:how,endedBy:null,
   retentions:0,defenceWins:0,priorDefences:0,partial};
 }
 function prepareTitleHistory(s){
  if(s.titleHistory?.v===1)return s.titleHistory;
  const now=(s.season-1)*16+s.week,history={v:1,fromWeek:now,belts:{}};
  const seed=(pid,div,current,logs)=>{
   const key=pid+':'+div,line=history.belts[key]={pid,div,reigns:[],partial:now>1};
   for(const e of logs.slice().reverse()){
    if(e.pid!==pid||(div!=='tags'&&e.div!==div)||!Number.isInteger(e.week)||e.week>now)continue;
    const last=line.reigns.at(-1);
    if(last&&last.end===null&&last.holder!==e.to){last.end=e.week;last.endedBy=e.how;}
    if(e.to&&(!last||last.holder!==e.to||last.end!==null))
     line.reigns.push(startReign(s,div,e.to,e.week,e.how,e,now>1));
   }
   const last=line.reigns.at(-1);
   if(last&&last.end===null&&last.holder!==current?.holder){last.end=now;last.endedBy='earlier history incomplete';}
   if(current?.holder){
    let active=line.reigns.at(-1);
    if(!active||active.end!==null||active.holder!==current.holder){
     active=startReign(s,div,current.holder,Number.isInteger(current.since)?current.since:now,'existing champion',null,true);
     line.reigns.push(active);
    }
    active.priorDefences=current.defences||0;
   }
  };
  for(const p of D.PROMOS)for(const div of D.DIVISION_ORDER)
   seed(p.id,div,s.territory?.titles?.[p.id]?.[div],s.territory?.titleLog||[]);
  for(const [pid,p] of Object.entries(s.tagCircuit?.promotions||{}))
   seed(pid,'tags',p.title,s.tagCircuit.titleLog||[]);
  s.titleHistory=history;return history;
 }
 // Called at the actual belt mutation. Forecasts may use the same functions
 // on their own copy but never write the active career.
 function recordTitleHistory(s,pid,div,before,after,week,how,defence=null){
  if(!s?.titleHistory)return;
  const h=s.titleHistory,key=pid+':'+div,line=h.belts[key]??={pid,div,reigns:[],partial:false};
  let active=line.reigns.at(-1);
  if(active?.end!==null)active=null;
  // Imported or manually reconstructed titles may predate the available log.
  if((active?.holder||null)!==(before?.holder||null)){
   if(active){active.end=week;active.endedBy='history gap';}
   active=null;line.partial=true;
   if(before?.holder){
    active=startReign(s,div,before.holder,Number.isInteger(before.since)?before.since:week,'existing champion',null,true);
    active.priorDefences=before.defences||0;line.reigns.push(active);
   }
  }
  if(defence&&active&&before?.holder===after?.holder){active.retentions++;if(defence==='win')active.defenceWins++;return;}
  if((before?.holder||null)===(after?.holder||null))return;
  if(active){active.end=week;active.endedBy=how;}
  if(after?.holder){const reign=startReign(s,div,after.holder,week,how);line.reigns.push(reign);milestoneTitle(s,pid,div,reign);}
 }
 function titleLineage(s,pid,div){
  const line=s?.titleHistory?.belts?.[pid+':'+div],now=(s.season-1)*16+s.week;
  if(!line)return {pid,div,partial:false,reigns:[]};
  const out=JSON.parse(JSON.stringify(line));
  out.reigns=out.reigns.map(r=>({...r,weeks:Math.max(0,(r.end??now)-r.start)}));
  return out;
 }
 function wrestlerReigns(s,id){
  return Object.values(s?.titleHistory?.belts||{}).flatMap(b=>titleLineage(s,b.pid,b.div).reigns.filter(r=>r.members.includes(id)).map(r=>({...r,pid:b.pid,div:b.div}))).sort((a,b)=>b.start-a.start);
 }
 // CH3: dated, durable highlights with stable per-worker event keys.
 // These are observed career facts, not a reconstruction of unplayed history.
 function milestoneWorker(s,id){
  const all=s.careerMilestones?.workers;if(!all)return null;
  return all[id]??={events:[],everStar:false};
 }
 function addCareerMilestone(s,id,key,kind,week,detail={}){
  if(!s.careerMilestones||!id||!Number.isInteger(week)||week<1)return false;
  const row=milestoneWorker(s,id);
  if(row.events.some(e=>e.key===key))return false;
  row.events.push({key,kind,week,...detail});return true;
 }
 function milestoneTitle(s,pid,div,reign){
  for(const id of reign.members){
   const format=div==='tags'?'tag':'singles',detail={pid,div,holder:reign.holder,name:reign.name,how:reign.wonBy};
   addCareerMilestone(s,id,'first-reign:'+format,'first-reign',reign.start,detail);
   if(reign.wonBy==='match'||reign.wonBy==='tournament final')
    addCareerMilestone(s,id,'first-title-win:'+format,'first-title-win',reign.start,detail);
  }
 }
 function prepareCareerMilestones(s){
  if(s.careerMilestones?.v===1)return s.careerMilestones;
  const now=careerWeek(s);
  s.careerMilestones={v:1,fromWeek:now,workers:{}};
  for(const [id,contract] of Object.entries(s.worldV4?.contracts||{})){
   const w=s.roster.find(x=>x.id===id)||personnel(s,id);
   const row=milestoneWorker(s,id);
   row.everStar=w?.standing==='Star'||(w?.careerStatus?.starWeeks||0)>0||
    (w?.careerStatus?.history||[]).some(e=>e.from?.endsWith('Star')||e.to?.endsWith('Star'));
   if(w?.entrySeason&&id.startsWith('academy-'))
    addCareerMilestone(s,id,'academy','academy',(w.entrySeason-1)*16+1,{age:D.findWrestler(id)?.age??null});
   if(contract.owner==='retired'&&Number.isInteger(contract.retiredWeek))
    addCareerMilestone(s,id,'retired','retired',contract.retiredWeek,{age:w?.age??null});
   const old=s.careerLedger?.workers?.[id];
   if(old?.first)addCareerMilestone(s,id,'first-bout','first-bout',old.first,{debut:!!w?.entrySeason&&!old.prior?.matches&&s.careerLedger.fromWeek<=(w.entrySeason-1)*16+1});
   if(old?.bestMatch&&old.best>=4)addCareerMilestone(s,id,'previous-best','previous-best',old.bestMatch.week,{pid:old.bestMatch.pid,stars:old.best,opponents:old.bestMatch.opponents});
  }
  const reigns=Object.values(s.titleHistory?.belts||{}).flatMap(b=>b.reigns.map(r=>({r,pid:b.pid,div:b.div}))).sort((a,b)=>a.r.start-b.r.start);
  for(const {r,pid,div} of reigns)milestoneTitle(s,pid,div,r);
  return s.careerMilestones;
 }
 function milestoneStatus(s,w,patch,week){
  const row=milestoneWorker(s,w.id);if(!row)return;
  if(w.standing==='Star')row.everStar=true;
  if(patch.standing==='Star'&&w.standing!=='Star'){
   const returning=row.everStar;
   addCareerMilestone(s,w.id,returning?'star-return:'+week:'breakthrough',returning?'star-return':'breakthrough',week,{from:w.standing});
   row.everStar=true;
  }
  if(patch.careerStage!==w.careerStage&&['Prospect','Established','Veteran','Legend'].includes(patch.careerStage))
   addCareerMilestone(s,w.id,'stage:'+patch.careerStage,'stage',week,{stage:patch.careerStage});
 }
 function milestoneBout(s,wid,row,match){
  const w=s.roster.find(x=>x.id===wid)||personnel(s,wid);
  const detail={pid:match.pid,stars:match.stars,opponents:match.opponents,format:match.format};
  if(!row.matches)addCareerMilestone(s,wid,'first-bout','first-bout',match.week,{...detail,
   debut:!!w?.entrySeason&&!row.prior?.matches&&s.careerLedger.fromWeek<=(w.entrySeason-1)*16+1});
  if(match.outcome==='wins'&&!row.wins&&!row.prior?.wins)
   addCareerMilestone(s,wid,'first-win','first-win',match.week,detail);
  if(row.last&&match.week-row.last>=9)addCareerMilestone(s,wid,'return:'+match.week,'return',match.week,{...detail,absence:match.week-row.last-1});
  for(const threshold of [4,4.5,5]){
   if(match.stars>=threshold&&Math.max(row.best,row.prior?.best||0)<threshold)
    addCareerMilestone(s,wid,'rating:'+threshold,'rating',match.week,{...detail,threshold});
  }
  for(const threshold of [25,50,100,200,300,500]){
   if(row.matches+1===threshold)addCareerMilestone(s,wid,'matches:'+threshold,'matches',match.week,{matches:threshold});
  }
 }
 function careerMilestones(s,id){
  const record=s?.careerMilestones?.workers?.[id];
  return JSON.parse(JSON.stringify(record?.events||[])).sort((a,b)=>b.week-a.week);
 }
 // CH4: membership spells and aggregate head-to-head records are independent
 // of the active contracts, recent feud heat and detailed match reports.
 function ownershipSnapshot(s,c){
  if(!c)return null;
  return {owner:c.owner,agencyId:c.agencyId||null,name:c.owner==='player'?s.identity?.stable||'Your stable':c.owner==='ai'?s.territory?.teams.find(t=>t.id===c.agencyId)?.name||c.agencyId:c.owner==='market'?'Free agent':c.owner==='retired'?'Retired':'Independent'};
 }
 function recordOwnershipSpell(s,id,contract,week,partial=false){
  const t=s.careerTimeline;if(!t||!contract||!Number.isInteger(week))return;
  const rows=t.ownership[id]??=[],previous=rows.at(-1),next=ownershipSnapshot(s,contract);
  if(previous&&previous.owner===next.owner&&previous.agencyId===next.agencyId)return;
  if(previous){if(week<previous.start)return;previous.end=week;}
  rows.push({...next,start:week,end:null,partial});
 }
 function prepareCareerTimeline(s){
  if(s.careerTimeline?.v===1)return s.careerTimeline;
  const now=careerWeek(s);
  s.careerTimeline={v:1,fromWeek:now,ownership:{},pairs:{}};
  for(const [id,c] of Object.entries(s.worldV4?.contracts||{})){
   // Renewal dates are not reliable original joining dates. Older saves start
   // their recorded ownership spell at the migration date, not a guessed date.
   recordOwnershipSpell(s,id,c,c.owner==='retired'&&Number.isInteger(c.retiredWeek)?c.retiredWeek:now,now>1);
  }
  return s.careerTimeline;
 }
 function recordCareerPair(s,a,b,week,pid,winner,stars,format){
  const t=s.careerTimeline;if(!t)return;
  // Tag opposition is not a singles rivalry. Preserve it separately.
  const ids=[a,b].sort(),key=format+':'+ids.join(':');
  const row=t.pairs[key]??={ids,format,first:week,last:week,matches:0,wins:[0,0],noContests:0,starSum:0,best:0,bestAt:null,promotions:{}};
  row.matches++;row.last=week;
  if(winner===null)row.noContests++;else row.wins[ids.indexOf(winner)]++;
  row.starSum+=stars;
  if(row.bestAt===null||stars>row.best){row.best=stars;row.bestAt=week;}
  row.promotions[pid]=(row.promotions[pid]||0)+1;
 }
 function wrestlerTimeline(s,id){
  const t=s.careerTimeline,spells=JSON.parse(JSON.stringify(t?.ownership[id]||[]));
  const rivals=Object.values(t?.pairs||{}).filter(p=>p.ids.includes(id)).map(p=>{
   const i=p.ids.indexOf(id);
   return {opponent:p.ids[1-i],format:p.format,first:p.first,last:p.last,matches:p.matches,wins:p.wins[i],losses:p.wins[1-i],noContests:p.noContests,average:p.starSum/p.matches,best:p.best,bestAt:p.bestAt,promotions:{...p.promotions}};
  }).sort((a,b)=>b.matches-a.matches||b.best-a.best||a.opponent.localeCompare(b.opponent));
  const events=careerMilestones(s,id).map(e=>({...e,source:'milestone'}));
  for(const spell of spells)events.push({source:'ownership',kind:'ownership',week:spell.start,...spell});
  for(const reign of wrestlerReigns(s,id)){
   events.push({source:'title',kind:'title-reign',week:reign.start,...reign});
   if(reign.end!==null)events.push({source:'title',kind:'title-ended',week:reign.end,...reign});
  }
  return {fromWeek:t?.fromWeek??null,spells,rivals,events:events.sort((a,b)=>b.week-a.week)};
 }
 // CH5: annual evidence, retained winners rather than an unbounded match log.
 // The circuit is settled on entry to each week; player bouts settle during it.
 // Close awards at seasonEnd, before retirement, ageing and the next circuit.
 const AWARD_NAMES={wrestler:'Wrestler of the Year',match:'Match of the Year',newcomer:'Best Newcomer',improved:'Most Improved'};
 function awardSkill(w){
  const values=['ring','psych','mic','safe'].map(k=>w?.[k]);
  return values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0):null;
 }
 function startAwardSeason(s,season,complete){
  if(!s.annualAwards||s.annualAwards.current?.season===season)return;
  const baseline={};
  for(const w of statusWorkers(s)){
   baseline[w.id]={skill:awardSkill(w),newcomer:w.entrySeason===season||season===1&&w.careerStage==='Rookie'};
  }
  s.annualAwards.current={season,complete,workers:{},baseline,best:null,bouts:0};
 }
 function prepareAnnualAwards(s){
  if(s.annualAwards?.v===1)return s.annualAwards;
  s.annualAwards={v:1,fromWeek:careerWeek(s),archive:[],current:null};
  const played=s.careerLedger?.receipts?.week===careerWeek(s)&&s.careerLedger.receipts.ids.length||
   s.history?.some(h=>h.season===s.season&&h.week===s.week)||s.territory?.lastResults?.week===careerWeek(s);
  // No retrospective awards for seasons whose complete evidence is absent.
  startAwardSeason(s,s.season,s.week===1&&!played);
  return s.annualAwards;
 }
 function recordAwardBout(s,bout){
  const y=s.annualAwards?.current;if(!y||!y.complete||y.season!==s.season)return;
  const {id,week,pid,format='singles',a,b,winner,stars}=bout;
  y.bouts++;
  for(const [side,ids] of [['a',a],['b',b]])for(const wid of ids){
   const row=y.workers[wid]??={matches:0,wins:0,starSum:0,fourPlus:0};
   row.matches++;row.wins+=winner===side?1:0;row.starSum+=stars;row.fourPlus+=stars>=4?1:0;
  }
  // Do not award a non-finish as match of the year. Stable tie-break by
  // recorded date and receipt id; no RNG and no home-stable bonus.
  if(winner!==null&&(!y.best||stars>y.best.stars||stars===y.best.stars&&(week<y.best.week||week===y.best.week&&id<y.best.id)))
   y.best={id,week,pid,format,a:a.slice(),b:b.slice(),stars,winner};
 }
 function awardTitleWins(s,id,season){
  const first=(season-1)*16+1,last=season*16;
  return Object.values(s.titleHistory?.belts||{}).reduce((n,b)=>n+b.reigns.filter(r=>r.members.includes(id)&&r.start>=first&&r.start<=last&&['match','tournament final'].includes(r.wonBy)).length,0);
 }
 function settleAnnualAwards(s,season){
  const store=s.annualAwards,y=store?.current;
  if(!y||y.season!==season||store.archive.some(a=>a.season===season))return null;
  const archive={season,complete:y.complete,bouts:y.bouts,winners:[]};
  if(y.complete){
   const rows=Object.entries(y.workers).map(([id,r])=>{
    const avg=r.starSum/r.matches,titles=awardTitleWins(s,id,season);
    const w=s.roster.find(x=>x.id===id)||personnel(s,id),before=y.baseline[id]?.skill,after=awardSkill(w);
    const improvement=Number.isFinite(before)&&Number.isFinite(after)?after-before:null;
    // Quality is the largest contributor. Wins matter, but booking alone
    // cannot outscore sustained good performances. Cap volume/title bonuses.
    const score=avg*20+(r.wins/r.matches)*12+Math.min(12,r.matches)*.8+Math.min(3,titles)*3;
    return {id,name:w?.name||id,matches:r.matches,wins:r.wins,average:Math.round(avg*100)/100,fourPlus:r.fourPlus,titles,improvement,score,newcomer:!!y.baseline[id]?.newcomer};
   });
   const ordered=rows.filter(r=>r.matches>=6).sort((a,b)=>b.score-a.score||b.average-a.average||a.id.localeCompare(b.id));
   const newcomer=rows.filter(r=>r.newcomer&&r.matches>=4).sort((a,b)=>b.score-a.score||b.average-a.average||a.id.localeCompare(b.id))[0];
   const improved=rows.filter(r=>r.matches>=4&&r.improvement>0).sort((a,b)=>b.improvement-a.improvement||b.score-a.score||a.id.localeCompare(b.id))[0];
   for(const [kind,row] of [['wrestler',ordered[0]],['newcomer',newcomer],['improved',improved]])if(row)
    archive.winners.push({kind,ids:[row.id],name:row.name,evidence:{matches:row.matches,wins:row.wins,average:row.average,titles:row.titles,improvement:row.improvement}});
   if(y.best){
    const m=y.best,names=ids=>ids.map(id=>D.findWrestler(id)?.name||id).join(' & ');
    archive.winners.push({kind:'match',ids:[...m.a,...m.b],name:names(m.a)+' v '+names(m.b),evidence:{...m}});
   }
  }
  store.archive.push(archive);
  for(const winner of archive.winners)for(const id of winner.ids)
   addCareerMilestone(s,id,'award:'+season+':'+winner.kind,'award',season*16,{season,award:winner.kind,label:AWARD_NAMES[winner.kind]});
  if(s===S)msg({from:'Ringfax',subject:'Season '+season+' annual awards',kind:'info',body:archive.complete?
   archive.winners.length?archive.winners.map(w=>AWARD_NAMES[w.kind]+': '+w.name+'.'):['No awards made: insufficient eligible results.']:
   ['Awards were not issued because complete season records are unavailable.']});
  return archive;
 }
 function annualAwards(s){
  return JSON.parse(JSON.stringify(s?.annualAwards?.archive||[])).reverse();
 }
 // CH6: honour retired talent for recorded distinction, not authored reputation.
 const HALL_CRITERIA='Retired wrestlers need at least 32 recorded matches and a 3.20 average, plus one of: three earned titles and five defence wins; two Wrestler of the Year awards (or one award and two earned titles); or 48 recorded Star-standing weeks and 20 four-star or better matches.';
 function prepareHallOfFame(s){
  if(s.hallOfFame?.v===1)return s.hallOfFame;
  s.hallOfFame={v:1,fromWeek:careerWeek(s),inductees:{}};
  // Existing retired workers are assessed on the migration date, not an invented past date.
  reviewHallOfFame(s,careerWeek(s),false);
  return s.hallOfFame;
 }
 function hallEvidence(s,id){
  const w=personnel(s,id),r=careerRecord(s,id),reigns=wrestlerReigns(s,id);
  const titles=reigns.filter(r=>['match','tournament final'].includes(r.wonBy)).length;
  const defences=reigns.reduce((n,r)=>n+(r.defenceWins||0),0);
  const awards=(s.annualAwards?.archive||[]).filter(a=>a.complete&&a.winners.some(x=>x.kind==='wrestler'&&x.ids.includes(id))).length;
  const average=r.matches?r.starSum/r.matches:0,starWeeks=w?.careerStatus?.starWeeks||0;
  const reasons=[];
  if(r.matches>=32&&average>=3.2){
   if(titles>=3&&defences>=5)reasons.push('Championship legacy');
   if(awards>=2||awards>=1&&titles>=2)reasons.push('Annual award excellence');
   if(starWeeks>=48&&r.fourPlus>=20)reasons.push('Sustained star performances');
  }
  return {matches:r.matches,wins:r.wins,average:Math.round(average*100)/100,fourPlus:r.fourPlus,titles,defences,awards,starWeeks,fromWeek:r.fromWeek,reasons};
 }
 function reviewHallOfFame(s,week=careerWeek(s),notify=true){
  const store=s.hallOfFame;if(!store||!Number.isInteger(week)||week<1)return [];
  const added=[];
  for(const [id,contract] of Object.entries(s.worldV4?.contracts||{})){
   if(contract.owner!=='retired'||store.inductees[id])continue;
   const w=personnel(s,id);if(!w)continue;
   const evidence=hallEvidence(s,id);if(!evidence.reasons.length)continue;
   const row={id,name:w.name,retiredWeek:Number.isInteger(contract.retiredWeek)?contract.retiredWeek:null,inductedWeek:week,evidence};
   store.inductees[id]=row;added.push(row);
   addCareerMilestone(s,id,'hall-of-fame','hall-of-fame',week,{reasons:evidence.reasons.slice()});
  }
  if(notify&&s===S&&added.length)msg({from:'Ringfax',subject:'Circuit Hall of Fame',kind:'info',body:added.map(r=>r.name+' inducted: '+r.evidence.reasons.join('; ')+'.')});
  return JSON.parse(JSON.stringify(added));
 }
 function hallOfFame(s){
  return JSON.parse(JSON.stringify(Object.values(s?.hallOfFame?.inductees||{}))).sort((a,b)=>b.inductedWeek-a.inductedWeek||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 }
 // CH7: records are derived from the permanent ledgers, not cached rankings.
 // Retired wrestlers remain eligible; ties are preserved. Never combine legacy
 // counters with confirmed results, or infer the missing promotion/format cross-tab.
 function allTimeRecords(s,{pid=null,div=null}={}){
  const matchRows=[],titleRows={},reigns=[],awardRows={};
  const name=id=>D.findWrestler(id)?.name||id;
  const inDivision=id=>!div||div==='tags'||D.divisionOf(id)===div;
  const entry=(id,value,detail={})=>({id,name:name(id),members:[id],value,...detail});
  const board=(key,label,rows,format='number')=>{
   const eligible=rows.filter(x=>Number.isFinite(x.value)&&x.value>0);
   const best=eligible.reduce((max,x)=>Math.max(max,x.value),0);
   return {key,label,format,holders:eligible.filter(x=>x.value===best).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id))};
  };
  for(const [id,row] of Object.entries(s.careerLedger?.workers||{})){
   if(!inDivision(id))continue;
   const totals=div==='tags'?(pid?null:row.formats?.tag):pid?row.promotions?.[pid]:row;
   if(totals?.matches>0)matchRows.push({id,...totals});
  }
  for(const line of Object.values(s.titleHistory?.belts||{})){
   if(pid&&line.pid!==pid||div&&line.div!==div)continue;
   for(const reign of line.reigns){
    const earned=['match','tournament final'].includes(reign.wonBy);
    for(const id of reign.members){
     const row=titleRows[id]??={wins:0,defences:0};
     row.wins+=earned?1:0;row.defences+=reign.defenceWins||0;
    }
    // A partial reign may have begun before tracking. Do not award a length
    // record from an uncertain start or a fabricated end.
    if(!reign.partial&&reign.endedBy!=='history gap'&&reign.endedBy!=='earlier history incomplete'){
     const weeks=Math.max(0,(reign.end??careerWeek(s))-reign.start);
     reigns.push({id:line.pid+':'+line.div+':'+reign.start+':'+reign.holder,name:reign.name,members:reign.members.slice(),value:weeks,pid:line.pid,div:line.div,start:reign.start,end:reign.end});
    }
   }
  }
  if(!pid&&div!=='tags')for(const edition of s.annualAwards?.archive||[]){
   if(!edition.complete)continue;
   for(const winner of edition.winners)if(winner.kind==='wrestler')for(const id of winner.ids)if(inDivision(id))awardRows[id]=(awardRows[id]||0)+1;
  }
  const metrics=[];
  if(!(pid&&div==='tags')){
   metrics.push(board('matches','Most recorded matches',matchRows.map(r=>entry(r.id,r.matches))),
    board('wins','Most recorded wins',matchRows.map(r=>entry(r.id,r.wins))),
    board('fourPlus','Most four-star or better matches',matchRows.map(r=>entry(r.id,r.fourPlus))),
    board('average','Highest average rating (10+ matches)',matchRows.filter(r=>r.matches>=10).map(r=>entry(r.id,Math.round(100*r.starSum/r.matches)/100,{matches:r.matches})),'rating'),
    board('best','Highest match rating',matchRows.map(r=>entry(r.id,r.best)),'rating'));
  }
  metrics.push(board('titles','Most earned title wins',Object.entries(titleRows).map(([id,r])=>entry(id,r.wins))),
   board('defences','Most successful title defences',Object.entries(titleRows).map(([id,r])=>entry(id,r.defences))),
   board('reign','Longest confirmed reign',reigns,'weeks'));
  if(!pid&&div!=='tags')metrics.push(board('awards','Most Wrestler of the Year awards',Object.entries(awardRows).map(([id,n])=>entry(id,n))));
  return {pid,div,matchFrom:s.careerLedger?.fromWeek??null,titleFrom:s.titleHistory?.fromWeek??null,awardsFrom:s.annualAwards?.fromWeek??null,metrics};
 }
 // CH8: snapshot confirmed career facts before a match.
 function careerCommentary(s,wid,fid,pid){
  const lines=[],name=id=>D.findWrestler(id)?.name||id;
  const pair=Object.values(s.careerTimeline?.pairs||{}).find(p=>p.format==='singles'&&p.ids.includes(wid)&&p.ids.includes(fid));
  if(pair?.matches>=3){
   const [x,y]=pair.ids,lead=pair.wins[0]>pair.wins[1]?0:pair.wins[1]>pair.wins[0]?1:-1;
   lines.push(name(x)+' and '+name(y)+' have met '+pair.matches+' times on the recorded circuit'+(lead>=0?'; '+name(pair.ids[lead])+' leads '+pair.wins[lead]+' to '+pair.wins[1-lead]:'; their recorded wins are level')+'.');
  }
  for(const id of [wid,fid]){
   const row=s.careerLedger?.workers?.[id],local=row?.promotions?.[pid];
   if(local?.wins>=10)lines.push(name(id)+' has '+local.wins+' recorded wins for this promotion.');
   else if(row?.matches>=50)lines.push(name(id)+' has worked '+row.matches+' recorded matches on this circuit.');
   const wins=(s.annualAwards?.archive||[]).filter(e=>e.complete&&e.winners.some(w=>w.kind==='wrestler'&&w.ids.includes(id)));
   if(wins.length)lines.push(name(id)+' won Wrestler of the Year in season '+wins.at(-1).season+'.');
  }
  return lines.slice(0,4);
 }
 function emptyCareerTotals(){return {matches:0,wins:0,losses:0,noContests:0,starSum:0,best:0,fourPlus:0};}
 function prepareCareerLedger(s){
  if(s.careerLedger?.v===1)return s.careerLedger;
  const from=(s.season-1)*16+s.week;
  const ledger={v:1,fromWeek:from,workers:{},receipts:{week:0,ids:[]}};
  if(from>1||s.history?.length||s.territory?.lastResults?.matches?.length){
   for(const id of new Set([...Object.keys(s.worldV4?.contracts||{}),...s.roster.map(w=>w.id),...s.free.map(w=>w.id)])){
    const w=s.roster.find(x=>x.id===id)||personnel(s,id);
    if(!w||!Number.isFinite(w.matches)||w.matches<=0)continue;
    ledger.workers[id]={...emptyCareerTotals(),first:null,last:null,bestMatch:null,promotions:{},formats:{},
     prior:{matches:w.matches,wins:w.wins||0,starSum:w.starSum||0,best:w.best||0}};
   }
  }
  s.careerLedger=ledger;return ledger;
 }
 function careerRecord(s,id){
  const ledger=s?.careerLedger,row=ledger?.workers?.[id];
  return { ...JSON.parse(JSON.stringify(row||{...emptyCareerTotals(),first:null,last:null,bestMatch:null,promotions:{},formats:{}})),fromWeek:ledger?.fromWeek??null };
 }
 function accumulateCareer(t,stars,result){
  t.matches++;t[result]++;t.starSum+=stars;t.best=Math.max(t.best,stars);if(stars>=4)t.fourPlus++;
 }
 // Accept settled bouts only, not offers, previews, or the intended finish.
 // Receipts are bounded to the current settlement week; older events cannot
 // re-enter the ledger. All participants are validated before any mutation.
 function recordCareerBout(s,bout){
  const {id,week,pid,format='singles',a,b,winner,stars}=bout||{};
  const members=[...(Array.isArray(a)?a:[]),...(Array.isArray(b)?b:[])],size=format==='tag'?2:1;
  if(!Array.isArray(a)||!Array.isArray(b)||typeof id!=='string'||!id||!Number.isInteger(week)||week!==(s.season-1)*16+s.week||
   !D.PROMOS.some(p=>p.id===pid)||!['singles','tag'].includes(format)||
   a?.length!==size||b?.length!==size||new Set(members).size!==size*2||
   !members.every(id=>typeof id==='string'&&D.findWrestler?.(id))||
   ![null,'a','b'].includes(winner)||!Number.isFinite(stars)||stars<0||stars>5)return false;
  const l=prepareCareerLedger(s),r=l.receipts;
  if(week<l.fromWeek||week<r.week||week===r.week&&r.ids.includes(id))return false;
  if(r.week!==week){r.week=week;r.ids=[];}
  for(const [side,ids,opponents] of [['a',a,b],['b',b,a]]){
   const outcome=winner===null?'noContests':winner===side?'wins':'losses';
   for(const wid of ids){
    const row=l.workers[wid]??={...emptyCareerTotals(),first:null,last:null,bestMatch:null,promotions:{},formats:{}};
    const match={id,week,pid,format,stars,opponents:opponents.slice(),outcome};
    milestoneBout(s,wid,row,match);
    if(!row.bestMatch||stars>row.best)row.bestMatch=match;
    row.first??=week;row.last=week;
    accumulateCareer(row,stars,outcome);
    accumulateCareer(row.promotions[pid]??=emptyCareerTotals(),stars,outcome);
    accumulateCareer(row.formats[format]??=emptyCareerTotals(),stars,outcome);
   }
  }
  for(const x of a)for(const y of b)recordCareerPair(s,x,y,week,pid,winner===null?null:winner==='a'?x:y,stars,format);
  recordAwardBout(s,{id,week,pid,format,a,b,winner,stars});
  r.ids.push(id);return true;
 }
 const F=id=>personnel(S,id)||root.OfficeTagBookings?.profile(S,id)||undefined;
const P=id=>S.promoters.find(p=>p.id===id);
const feudKey=(wid,rid)=>wid+':'+rid;
const feud=(wid,rid)=>S.feuds[feudKey(wid,rid)];
// A contract's format and people. Singles contracts have one member per side; a tag
// contract carries sides.{w,f}.{teamId,name,members} and keeps wid/rid as each side's
// featured member, so modules that only know wid/rid still read a real wrestler.
const isTag=c=>c?.format==='tag'&&!!c.sides;
// A tag offer sits in the same offer list as singles offers, made for one of your teams.
const isTagOffer=o=>o?.format==='tag';
const participantsOf=c=>isTag(c)?[...c.sides.w.members,...c.sides.f.members]:[c?.wid,c?.rid].filter(Boolean);
const sideMembers=(c,side)=>isTag(c)?c.sides[side].members.slice():[side==='w'?c?.wid:c?.rid].filter(Boolean);
 // History records a tag result once, with the legal-at-bell wrestler in
 // wid/rid for backwards compatibility. Individual credit must use the
 // recorded side membership, not the present-day team or final legal pair.
 function historyOwnMember(h,id){
  if(!h||!id)return false;
  if(h.format==='tag'||h.members?.w||h.aMembers){
   const own=h.members?.w||h.aMembers;
   return Array.isArray(own)?own.includes(id):h.wid===id;
  }
  return h.wid===id;
 }
 const ownMatchHistory=(s,id)=>(s.history||[]).filter(h=>historyOwnMember(h,id));
function booked(wid){return S.card.some(c=>c.wid===wid)||(root.OfficeTagBookings?.reserved(S,abs())||[]).includes(wid)}
function bookedAt(wid,when){return (when===abs()?booked(wid):S.futureBookings.some(c=>c.wid===wid&&c.eventAbs===when))||(root.OfficeTagBookings?.reserved(S,when)||[]).includes(wid)}
function inCamp(w,when=abs()){return !!(w?.program?.type==='camp' && when>=abs() && when<abs()+w.program.left)}
function availableAt(w,when=abs()){return !!(w && when>=abs() && (!w.injury||w.injury<=(when-abs())) && w.restWeek!==when && !bookedAt(w.id,when) && !inCamp(w,when))}
// One opponent cannot be contracted twice on the same night, including as another player's opponent.
function bookingConflict(wid,rid,when){
 const circuit=root.OfficeTerritory?.circuitBusy?.(S,when);
 const occupied=[wid,rid].find(id=>circuit?.has(id));
 if(occupied)return (W(occupied)?.name||F(occupied)?.name||occupied)+' has already wrestled on the AI circuit this week.';
 const tag=(root.OfficeTagBookings?.reserved(S,when)||[]).find(id=>id===wid||id===rid);
 if(tag)return (W(tag)?.short||F(tag)?.short||tag)+' is committed to a tag match on this date.';
 const clash=[...S.card,...S.futureBookings].find(c=>c.eventAbs===when&&[wid,rid].some(id=>id===c.wid||id===c.rid));
 if(!clash)return null;
 const label='S'+(Math.floor((when-1)/16)+1)+' W'+((when-1)%16+1);
 if(clash.wid===wid||clash.rid===wid)return (W(wid)?.short||wid)+' isn’t free on '+label+'; already committed to another match.';
 return (F(rid)?.name||rid)+' is already booked on '+label+' against '+(W(clash.wid)?.name||F(clash.wid)?.name||clash.wid)+'.';
}
function available(w){return availableAt(w)}
function opponentReady(s,id,when=(s.season-1)*16+s.week){
 if(!id||s.worldV4?.contracts[id]?.owner==='retired')return false;
 const w=personnel(s,id);
 return !!w&&(!w.injury||w.injury<=Math.max(0,when-((s.season-1)*16+s.week)));
}
function wages(){return S.roster.reduce((t,w)=>t+w.wage,0)}
const OVERHEAD=100;function overhead(count=S.roster.length){return 60+count*25}

/* ---------- inbox ---------- */
function msgFor(s,m){s.inbox.unshift({id:'m'+Math.floor(Math.random()*1e9).toString(36),week:s.week,season:s.season,read:false,answer:null,...m});{const mandatory=s.inbox.filter(m=>m.kind==='decision'&&!m.answer);const keep=new Set(mandatory);const recent=s.inbox.filter(m=>!keep.has(m)).slice(0,Math.max(0,60-mandatory.length));s.inbox=s.inbox.filter(m=>keep.has(m)||recent.includes(m));}}
function msg(m){return msgFor(S,m);}
function pending(){return S.inbox.filter(m=>m.kind==='decision'&&!m.answer)}

/* ---------- contract ownership and booked opponents ----------
   An ownership change must never leave a wrestler contracted to fight their own stablemate,
   or leave a programme holding dates for somebody who is no longer on that side of the deal.
   Signed contracts use the usual cancellation machinery, including one programme withdrawal;
   unsigned offers are removed without a promoter penalty. */
function reconcileOwnership(id,{outgoing=false,reason='Roster change',playerCaused=!!W(id)}={}){
 if(!S||!id)return {cancelled:0,offers:0};
 if(outgoing)root.OfficeBackstagePolitics?.pruneMentors(S,abs(),id);
 root.OfficeTagBookings?.cancelForWorker(S,id,{reason,playerCaused});
 const before=[...S.card,...S.futureBookings];
 // Programmes are indivisible: close each once, even when three contracted beats refer to this ID.
 root.OfficeProgrammes?.withdrawForTransfer?.(id,reason,{playerCaused});
 for(const c of before){
  if(c.rid!==id&&c.wid!==id)continue;
  if(![...S.card,...S.futureBookings].some(x=>x.id===c.id))continue;
  if(playerCaused)root.OfficeGame?.unbook?.(c.id);
  else{
   S.card=S.card.filter(x=>x.id!==c.id);
   S.futureBookings=S.futureBookings.filter(x=>x.id!==c.id);
   root.OfficeRingfax?.voidPrediction?.(S,c.id);
   msg({from:'Your road agent',subject:'Booking cancelled by the promoter',kind:'info',body:[`${F(c.rid)?.name||'Your opponent'} · ${P(c.pid)?.name||'Promoter'} · week ${c.eventAbs}`,reason+'. No promoter trust penalty.']});
   root.OfficeNegotiationCareer?.promoterCancelled?.(c.id,reason);
  }
 }
 const removed=S.offers.filter(o=>(outgoing&&o.wid===id)||o.rid===id||(isTagOffer(o)&&o.participants?.includes(id))||
  (o.programme?.beats||[]).some(b=>b.rid===id)||(outgoing&&o.programme?.wid===id));
 if(removed.length){
  const ids=new Set(removed.map(o=>o.programme?.id).filter(Boolean));
  S.offers=S.offers.filter(o=>!removed.includes(o));
  const staged=S.territory?.programmes;
  if(staged?.offered)staged.offered=staged.offered.filter(p=>!ids.has(p.id)&&!p.beats?.some(b=>b.rid===id));
 }
 return {cancelled:before.length-[...S.card,...S.futureBookings].length,offers:removed.length};
}
/* Read-only, no-income estimate for a proposed free-agent contract.
   New signings start on free light drills; current training and coach costs
   are included. Do not assume unsigned offers or match purses will pay out. */
function runwayRisk(runway){return runway<1?'critical':runway<2?'tight':runway<4?'limited':'buffer'}
/* Read-only weekly bill and cash reserve for the current stable (FB05).
   Training includes the coach's wage. No purses or unsigned offers are assumed. */
function weeklyBudget(){
 const wagesNow=wages(),overheadNow=overhead(),training=trainingBill(),total=wagesNow+overheadNow+training;
 const runway=Math.max(0,Math.floor(S.cash/Math.max(1,total)));
 return {cash:S.cash,wages:wagesNow,overhead:overheadNow,training,total,runway,risk:runwayRisk(runway)};
}
function signingForecast(id){
 const w=S?.free.find(x=>x.id===id);if(!w)return null;
 const afterFee=S.cash-w.fee,weeklyWages=wages()+w.wage,weeklyOverhead=overhead(S.roster.length+1);
 const weeklyTraining=trainingBill()+INTENSITY.light.cost,weeklyCost=weeklyWages+weeklyOverhead+weeklyTraining;
 const runway=Math.max(0,Math.floor(afterFee/weeklyCost));
 return {fee:w.fee,afterFee,weeklyWages,weeklyOverhead,weeklyTraining,weeklyCost,
  afterWeek:afterFee-weeklyCost,runway,affordable:afterFee>=0&&S.roster.length<5,
  risk:runwayRisk(runway)};
}

/* Dennis offers three distinct starting points, not a combined shopping list.
   Rank only visible scouting estimates; never spend, reserve, or assume match income. */
function signingRecommendations(){
 if(!S||S.roster.length>=5)return [];
 const estimate=(w,key)=>{const b=scoutBand(w,key);return (b.lo+b.hi)/2;};
 const options=S.free.filter(w=>!w.injury&&S.worldV4?.contracts?.[w.id]?.owner!=='retired')
  .map(w=>({w,f:signingForecast(w.id)}))
  .filter(x=>x.f?.affordable&&x.f.runway>=2);
 const reserve=(a,b)=>b.f.runway-a.f.runway||b.f.afterFee-a.f.afterFee||a.f.weeklyCost-b.f.weeklyCost||a.w.id.localeCompare(b.w.id);
 const fundamentals=w=>['ring','psych','safe'].reduce((sum,k)=>sum+estimate(w,k),0);
 const out=[];
 const take=(label,rank)=>{
  options.sort((a,b)=>rank(a,b)||reserve(a,b));
  const x=options.shift();if(x)out.push({...x,label});
 };
 take('Longest cash reserve',reserve);
 take('Best remaining estimated fundamentals',(a,b)=>fundamentals(b.w)-fundamentals(a.w));
 take('Best remaining crowd appeal',(a,b)=>estimate(b.w,'heat')-estimate(a.w,'heat'));
 return out;
}

/* FB05b: a recruit's two strongest and two weakest attributes, as the player can see them.
   Ranked by the visible scouting band's midpoint only, ties in fixed attribute order, so the
   ranking never reveals a hidden rating inside a band. Read-only. */
function recruitStrengths(w,count=2){
 const keys=D.SCOUT_ATTRIBUTES;
 const rows=keys.map((key,i)=>{const b=scoutBand(w,key);return {key,label:D.ATTRIBUTE_HELP[key].label,lo:b.lo,hi:b.hi,exact:b.exact,i,mid:(b.lo+b.hi)/2};});
 const ranked=rows.slice().sort((a,b)=>b.mid-a.mid||a.i-b.i).map(({key,label,lo,hi,exact})=>({key,label,lo,hi,exact}));
 const n=Math.min(count,Math.floor(ranked.length/2));
 return {strongest:ranked.slice(0,n),weakest:ranked.slice(-n).reverse()};
}

/* ---------- signing ---------- */
function sign(id){
 const firstSigning=S.roster.length===0;
 const w=S.free.find(x=>x.id===id);
 if(!w)return 'Not available.';
 if(S.roster.length>=5)return 'Your locker room is full (five contracts).';
 if(S.cash<w.fee)return `You need ${money(w.fee)} to sign ${w.name}.`;
 reconcileOwnership(id,{reason:'The booked opponent joined your stable',playerCaused:true});
 if(S.scoutAssignment?.wid===id)delete S.scoutAssignment;
 S.cash-=w.fee;S.free=S.free.filter(x=>x.id!==id);
 S.roster.push({...w,trend:[],prepHistory:[],learned:[],learning:null,micWork:{},progress:{},startSkills:{ring:w.ring,mic:w.mic,psych:w.psych,safe:w.safe},injury:0,matches:0,wins:0,starSum:0,best:0,wear:{},niggle:0,nigglePart:null,relapse:null,ceiling:w.ceiling??clamp(Math.max(w.ring,w.mic,w.psych)+12,0,95),
  ...personalRecord(w),
  program:null,prep:{},session:null,rehearsedAt:null,training:'ring',intensity:'light',promise:null,lastRaise:0,flags:{},joined:abs()});
 snapshot(S.roster.at(-1));
 for(const m of pending())if(m.args?.[0]===id&&isWageRequest(m)){
  m.answer='expired';m.read=true;m.outcome='A new contract supersedes this wage request. No change to wages, morale or loyalty.';
 }
 if(S.worldV4)root.OfficeWorldV4?.markPlayer(S,id);
 // Keep the original invitations but guarantee a suitable current-week offer after the first signing.
 if(firstSigning&&S.week===1&&!S.offers.some(o=>!isTagOffer(o)&&o.eventAbs===abs()&&D.divisionOf(o.rid)===D.divisionOf(w))){
  const promoter=S.promoters.find(eligible);
  if(promoter){const offer=genOffer(promoter,0);if(offer.rid)S.offers.push(offer);}
 }
 save();return null;
}
// Preserve rating ranges already earned in older careers. New reports reveal only the skills assessed.
const SCOUT_STATS=['ring','mic','psych','safe'];
function scoutWidth(k){return k>=5?1:k>=3?5:k>=1?10:20}
function scoutBand(w,key){
 const v=Math.round(clamp(w[key]??0,0,99));
 if(!SCOUT_STATS.includes(key)||w.scoutedSkills?.includes(key))return {lo:v,hi:v,exact:true};
 const width=scoutWidth(w.knowledge||0);
 if(width===1)return {lo:v,hi:v,exact:true};
 const lo=Math.floor(v/width)*width;
 return {lo,hi:Math.min(99,lo+width-1),exact:false};
}
const SCOUT_WORK={
 tape:{label:'Study match footage',skills:['ring','psych']},
 drills:{label:'Observe training',skills:['safe']},
 promo:{label:'Review promo footage',skills:['mic']}
};
const SCOUT_NAMES={ring:'Ring skill',psych:'Psychology',safe:'Safety',mic:'Mic skill'};
function scoutingDesk(w){
 const job=S.scoutAssignment;
 if(job)return {status:SCOUT_WORK[job.focus].label+' · '+job.name+'. Report due in your inbox next week.',choices:[{id:'cancel',label:'Cancel scouting assignment'}]};
 const choices=Object.entries(SCOUT_WORK).filter(([,work])=>work.skills.some(k=>!scoutBand(w,k).exact))
  .map(([id,work])=>({id,label:work.label+' ('+work.skills.map(k=>SCOUT_NAMES[k].toLowerCase()).join(' and ')+')'}));
 return {status:choices.length?'Choose one scouting assignment for the week. Your road agent will report the selected ratings next week.':'All scouting ratings are known.',choices};
}
function assignScout(wid,focus){
 if(focus==='cancel'){delete S.scoutAssignment;save();return null;}
 const w=S.free.find(x=>x.id===wid);
 if(!w||!scoutingDesk(w).choices.some(c=>c.id===focus))return 'This scouting assignment is unavailable.';
 S.scoutAssignment={wid,focus,name:w.name};save();return null;
}
function deliverScoutReport(){
 const job=S.scoutAssignment;if(!job)return;
 delete S.scoutAssignment;
 const w=S.free.find(x=>x.id===job.wid),work=SCOUT_WORK[job.focus];
 if(!work)return;
 const body=w?[work.label+'.',...work.skills.map(k=>SCOUT_NAMES[k]+': '+Math.round(clamp(w[k]??0,0,99))+'/99.')]:
  [job.name+' has left the free-agent list. You can assign the road agent to another wrestler.'];
 if(w)w.scoutedSkills=[...new Set([...(w.scoutedSkills||[]),...work.skills])];
 msg({from:'Your road agent',subject:'Scouting report — '+job.name,kind:'info',body});
}
// The hidden ceiling (set at signing or at the first season end) slows training as a wrestler nears it.
function ceilingRoom(w,cur){if(w.ceiling==null)return 1;return cur>=w.ceiling?.1:cur>=w.ceiling-8?.5:1}
function returnToMarket(w,discount=false){
 const base=D.findWrestler?.(w.id)||D.TALENT.find(t=>t.id===w.id)||w;
 const record=personalRecord(w);
 if(S.worldV4){
  S.worldV4.personnel??={};S.worldV4.personnel[w.id]=record;
 }
 S.free=S.free.filter(x=>x.id!==w.id);
 S.free.push({...base,...personalRecord(w),fee:discount?Math.round(base.fee*.9):base.fee,knowledge:5});
 if(S.worldV4)root.OfficeWorldV4?.markMarket(S,w.id);
}
function release(id){
 const w=W(id);if(!w)return;
 reconcileOwnership(id,{outgoing:true,reason:'The wrestler was released from your stable'});
 S.roster=S.roster.filter(x=>x.id!==id);
 returnToMarket(w,true);
 msg({from:'The office',subject:`${w.name} released`,kind:'info',body:[`${w.name} cleared out the locker today. No hard feelings, on paper.`]});
 save();
}
// A successful management action completes the guide, regardless of its UI entry point.
function markTrainingConfigured(s=S){
 if(!s.firstWeek||typeof s.firstWeek!=='object'||Array.isArray(s.firstWeek))s.firstWeek={};
 s.firstWeek.trained=true;
}
function setTraining(id,kind){const w=W(id);if(!w||!D.TRAINING[kind]||w.injury)return 'Unavailable for training.';if(w.program)return 'Finish or cancel the development programme first.';w.training=kind;markTrainingConfigured();save();return null;}
const INTENSITY={
 light:{name:'Light drills',cost:0,gain:.3,fat:1,risk:0,hint:'Free, slow progress; a little fatigue.'},
 standard:{name:'Coached session',cost:55,gain:.85,fat:8,risk:.009,hint:'£55 per week; steady improvement and moderate fatigue.'},
 hard:{name:'Intensive camp',cost:140,gain:1.6,fat:23,risk:.045,hint:'£140 per week; faster improvement, exhaustion and injury risk.'}
};
/* v3.8 SESSIONS WITH DENNIS. On top of the weekly focus, a wrestler can spend a session with the
   road agent: rehearse for the next match, learn a big-spot move, or work on one style at the mic.
   Dennis has time for two sessions a week across the whole stable. */
const SESSION_CAP=2;
const MIC_STYLES={people:'Speaking for the crowd',proof:'Making it about the contest',imagery:'Painting a picture',accusation:'Questioning their character',swagger:'Owning the spotlight'};
const REHEARSAL_WEEKS=2;
function micLevel(w,style){return Math.floor(w.micWork?.[style]||0)}
function rehearsed(w){return w.rehearsedAt!=null&&abs()-w.rehearsedAt<=REHEARSAL_WEEKS}
function sessionKind(v){return !v||v==='none'?null:v.split(':')[0]}
function sessionsTaken(except){return S.roster.filter(w=>w.id!==except&&w.session).length}
function sessionOptions(w){
 const room=root.OfficeRoom,out=[{value:'none',label:'No session',hint:'Dennis has other things to do.'}];
 const busy=!!w.injury||w.program?.type==='camp';
 out.push({value:'rehearse',label:'Rehearse for the next match',hint:'Goes into the next match keener and better at sticking to the match layout. Counts for '+REHEARSAL_WEEKS+' weeks.',disabled:busy});
 for(const m of room?room.learnable(w):[]){
  const prog=w.learning?.move===m.id?w.learning.done:0;
  out.push({value:'learn:'+m.id,label:'Learn the '+m.label,hint:(prog?prog+' of '+m.weeks:m.weeks)+' weeks. Becomes '+w.short+'’s own big spot.'+(m.risk?' A risky move.':''),disabled:busy});
 }
 for(const [k,name] of Object.entries(MIC_STYLES)){
  const lv=micLevel(w,k);
  out.push({value:'mic:'+k,label:'Mic work: '+name.toLowerCase(),hint:lv>=2?'Fully practised. Keeps it sharp.':lv?'Practised once over. More work makes it suit '+w.short+' even better.':'Makes this kind of opening suit '+w.short+' better.',disabled:!!w.injury});
 }
 if(typeof w.session==='string'&&w.session.startsWith('tag:'))out.push({value:w.session,label:root.OfficeTagTeams?.DRILLS?.[w.session.slice(4)]?.name||'Paired team practice',hint:'Both Dennis slots reserved. Manage the paired session under Team practice.'});
 const tip=sessionTip(w);if(tip){const o=out.find(x=>x.value===tip.value);if(o){o.suggested=true;o.why=tip.why;}}
 return out;
}
// What the last match suggests, in Dennis's words.
function sessionTip(w){
 const last=ownMatchHistory(S,w.id)[0],room=root.OfficeRoom;
 const soon=booked(w.id)||bookedAt(w.id,abs()+1);
 if(last?.sheet&&last.sheet.missed+last.sheet.adapted>=2&&!rehearsed(w))return {value:'rehearse',why:'The last match drifted from the match layout.'};
 if(last?.promo&&(last.promo.quality??60)<50&&(last.format!=='tag'||last.promo.team?.speaker===w.id)){
  const v=room?.VOICE[w.id]||'stoic',style={grand:'imagery',sermon:'imagery',precise:'proof',stoic:'proof',eager:'people',earnest:'people',gruff:'accusation',slippery:'swagger'}[v];
  if(micLevel(w,style)<2)return {value:'mic:'+style,why:'Lost the room at the microphone last time.'};
 }
 if(soon&&!rehearsed(w))return {value:'rehearse',why:'Booked soon.'};
 const learn=room?.learnable(w)[0];
 if(learn&&!(w.learned||[]).length&&w.ring>=55)return {value:'learn:'+learn.id,why:'No big spot of '+w.short+'’s own yet.'};
 return null;
}

/* Pure weekly training plan shared by the forecast and settlement.
   No mutations or RNG draws here; only endWeek rolls injury risk. */
function trainingWeekPlan(w,context=null){
 if(!w)return null;
 const worked=context?.worked??(S.history.some(h=>historyOwnMember(h,w.id)&&h.season===S.season&&h.week===S.week)||(S.tagCircuit?.results||[]).some(h=>h.player&&h.week===abs()&&h.participants.includes(w.id)));
 const cost=trainingCost(w);
 if(w.injury||w.training==='rest'){
  return {kind:'rest',cost,worked,fatigue:clamp(w.fatigue-(worked?6:24)),detail:w.injury?'Injured: no skill training until recovered.':'Resting reduces fatigue.'};
 }
 if(w.training==='promo'){
  return {kind:'promo',cost,worked,fatigue:clamp(w.fatigue+2),heat:Math.round(1+w.mic/35),detail:'A recorded promo raises heat, not a training skill.'};
 }
 const stat=D.TRAINING[w.training]?.stat,intensity=INTENSITY[w.intensity||'light']||INTENSITY.light;
 if(!stat)return {kind:'other',cost,worked};
 const cur=w[stat],camp=w.program?.type==='camp',specialist=!context?.independent&&S.coach&&COACHES[S.coach].stat===stat?COACHES[S.coach].boost:0;
 const rookie=(w.careerStage||w.tier)==='Rookie'&&cur<68?1.4:1;
 const mentor=context?.independent?null:context&&Object.prototype.hasOwnProperty.call(context,'mentor')?context.mentor:root.OfficeBackstagePolitics?.mentorTraining(S,w,stat);
 const growth=((camp?1.9:intensity.gain)*(1+specialist)*rookie+(mentor?.bonus||0))*(cur>=88?.24:cur>=80?.5:1)*ceilingRoom(w,cur)*(w.fatigue>=70?.6:1);
 const bank=(w.progress?.[stat]||0)+growth;
 const fatigue=clamp(w.fatigue+(camp?13:intensity.fat)+(worked?5:0));
 const next=Math.min(99,cur+Math.floor(bank)),risk=(camp?.015:intensity.risk)*(fatigue>=65?2.5:1)*(worked?1.5:1);
 return {kind:'skill',stat,cost,worked,growth,skillAfter:next,gain:next-cur,progress:next>=99?0:Math.round((bank%1)*100),
   progressBank:bank-Math.floor(bank),fatigue,risk,riskPct:risk*100,coached:!!specialist,camp,...(mentor?{mentor:mentor.name}:{}),
   detail:'Projection of weekly training before any Dennis session or other end-of-week events.'};
}
function trainingForecast(w){
 const plan=trainingWeekPlan(w);
 if(!plan||plan.kind!=='skill')return plan;
 const {progressBank,risk,camp,...forecast}=plan;
 return forecast;
}
function trainingAdvice(w){
 if(!w)return [];
 const out=[],locked=!!w.program,injured=!!w.injury;
 const add=(priority,kind,value,title,why)=>out.push({priority,kind,value,title,why});
 if(injured)add('urgent','info',null,'Recovery first',w.short+' is injured for '+w.injury+' more week(s). Skill work is unavailable.');
 else if(w.fatigue>=70&&!locked&&w.training!=='rest')add('urgent','focus','rest','Give them a rest',w.short+' has '+w.fatigue+' fatigue. Another training week is likely to be less productive.');
 else if(w.fatigue>=55&&!locked&&w.intensity==='hard'&&w.training!=='rest'&&w.training!=='promo')add('urgent','intensity','light','Reduce the workload',w.short+' has '+w.fatigue+' fatigue. Intensive training raises exhaustion and injury risk.');
 else if(w.fatigue>=55&&locked)add('urgent','info',null,'Watch their fatigue',w.short+' has '+w.fatigue+' fatigue, but the current development programme locks the weekly settings.');
 const tip=sessionTip(w),slotOpen=!!w.session||sessionsTaken(w.id)<SESSION_CAP;
 if(w.session){
  const option=sessionOptions(w).find(o=>o.value===w.session);
  add('note','info',null,'Dennis is booked',option?.label||'A session is already assigned');
 }else if(tip){
  const option=sessionOptions(w).find(o=>o.value===tip.value);
  if(option&&!option.disabled&&slotOpen)add('normal','session',tip.value,option.label,tip.why+' '+option.hint);
  else if(!slotOpen&&!option?.disabled)add('normal','info',null,'Dennis is fully booked',tip.why+' Free one of the two sessions to make room.');
 }
 if(!injured&&!locked){
  const target=w.style==='Spectacle'&&w.safe<55?'safe':w.style==='Story'&&w.psych<55?'psych':w.mic<40?'mic':w.ring<55?'ring':null;
  if(target&&w.training!==target)add('normal','focus',target,'Develop '+D.TRAINING[target].name.toLowerCase(),
   'At '+w[target]+', this is a weak attribute for '+w.short+'. It will improve through the normal weekly training schedule.');
 }
 if(!out.length)add('note','info',null,'Stay with the plan','No pressing change indicated by condition, booking preparation or the last match.');
 const order={urgent:0,normal:1,note:2};
 return out.sort((a,b)=>order[a.priority]-order[b.priority]).slice(0,3);
}
function trainingReview(){return S.trainingReviews?.at(-1)||null;}

function setSession(id,value){
 const w=W(id);if(!w)return 'Unknown wrestler.';
 if(!value||value==='none'){root.OfficeTagTeams?.cancelPracticeFor(S,id);w.session=null;save();return null;}
 if(typeof w.session==='string'&&w.session.startsWith('tag:'))return value===w.session?null:'Cancel the paired team drill before changing this individual session.';
 const o=sessionOptions(w).find(x=>x.value===value);if(!o)return 'That session isn’t available.';
 if(o.disabled)return w.injury?'Injured wrestlers can only do mic work.':'Away at camp.';
 if(!w.session&&sessionsTaken(w.id)>=SESSION_CAP)return 'Dennis only has time for '+SESSION_CAP+' sessions a week. Free one up first.';
 w.session=value;
 if(sessionKind(value)==='learn'){const move=value.slice(6);if(w.learning?.move!==move){const m=root.OfficeRoom.learnable(w).find(x=>x.id===move);w.learning={move,label:m.label,done:0,need:m.weeks};}}
 markTrainingConfigured();save();return null;
}
function runSession(w,worked,lines){
 // Mic practice fades if it is not kept up.
 for(const k of Object.keys(w.micWork||{}))if(w.session!=='mic:'+k)w.micWork[k]=Math.max(0,w.micWork[k]-.1);
 const kind=sessionKind(w.session);if(!kind)return;
 if(w.program?.type==='camp')return;
 if(kind==='rehearse'){
  if(w.injury)return;
  w.rehearsedAt=abs();w.fatigue=clamp(w.fatigue+3);w.session=null;
  lines.push(`${w.short} rehearsed with Dennis. Ready for the next match.`);return;
 }
 if(kind==='learn'){
  if(w.injury)return;
  const L=w.learning;if(!L){w.session=null;return;}
  if(w.fatigue>=70){lines.push(`${w.short} was too tired to work on the ${L.label}.`);return;}
  L.done++;w.fatigue=clamp(w.fatigue+5);
  if(L.done>=L.need){
   w.learned=[...new Set([...(w.learned||[]),L.move])];w.learning=null;w.session=null;
   lines.push(`${w.short} has learned the ${L.label}. It’s theirs for the big spot now.`);
   msg({from:'Dennis',subject:`${w.short} has a new move`,kind:'info',body:[`${w.short} has the ${L.label} down. I’ve only been landed on twice.`,`It’ll come up as ${w.short}’s own big spot in the agents’ room.`]});
  }else lines.push(`${w.short}: working on the ${L.label}, ${L.done} of ${L.need} weeks.`);
  return;
 }
 if(kind==='mic'){
  const k=w.session.slice(4),before=micLevel(w,k);
  w.micWork[k]=Math.min(2,(w.micWork[k]||0)+.5);w.fatigue=clamp(w.fatigue+1);
  const after=micLevel(w,k);
  lines.push(`${w.short}: mic work on ${MIC_STYLES[k].toLowerCase()}${after>before?` — ${after>=2?'fully practised':'getting the hang of it'}`:''}.`);
 }
}
function useRehearsal(w){w.rehearsedAt=null;}
function setIntensity(id,mode){const w=W(id);if(!w||!INTENSITY[mode]||w.injury)return 'Unavailable for training.';if(w.program)return 'Finish or cancel the development programme first.';w.intensity=mode;markTrainingConfigured();save();return null;}
const COACHES={technical:{name:'Technical coach',stat:'ring',fee:230,wage:65,boost:.35},psychology:{name:'Match psychology coach',stat:'psych',fee:230,wage:65,boost:.35},safety:{name:'Safety & conditioning coach',stat:'safe',fee:250,wage:70,boost:.4},microphone:{name:'Promo coach',stat:'mic',fee:200,wage:60,boost:.35}};
function hireCoach(id){if(!COACHES[id])return 'Unknown specialist.';if(S.coach)return 'You already employ a specialist. Release them first.';if(S.cash<COACHES[id].fee)return 'Not enough cash for the hiring fee.';S.cash-=COACHES[id].fee;S.coach=id;msg({from:'The office',subject:'Specialist joins the stable',kind:'info',body:[`${COACHES[id].name} hired for ${money(COACHES[id].fee)} upfront and ${money(COACHES[id].wage)} each week. Training in ${COACHES[id].stat} is more effective.`]});save();return null}
function fireCoach(){if(!S.coach)return 'No specialist employed.';const name=COACHES[S.coach].name;S.coach=null;msg({from:'The office',subject:'Coaching contract ended',kind:'info',body:[`${name} has left. Future weekly coaching wages stop.`]});save();return null}
function coachWage(){return S.coach?COACHES[S.coach].wage:0}
function startProgram(id,type){const w=W(id);if(!w||w.injury)return 'Unavailable for development.';if(w.program)return 'This wrestler already has an active programme.';if(!['block3','block6','camp'].includes(type))return 'Unknown programme.';if(w.training==='rest'||w.training==='promo')return 'Choose a skill to develop first.';
 if(type==='camp'&&[0,1,2].some(delta=>bookedAt(w.id,abs()+delta)))return 'Cancel or complete the conflicting bookings first; a camp means three full weeks away.';
 w.program={type,left:type==='block6'?6:3,total:type==='block6'?6:3,focus:w.training,intensity:w.intensity,start:abs(),gains:0};if(type==='camp')w.intensity='hard';save();return null;
}
function cancelProgram(id){const w=W(id);if(!w?.program)return 'No active development programme.';const camp=w.program.type==='camp';w.program=null;w.intensity='light';if(camp){w.morale=clamp(w.morale-3);w.fatigue=clamp(w.fatigue+5)}save();return null;}

function trainingCost(w){return w.injury||w.training==='rest'?0:w.training==='promo'?40:w.program?.type==='camp'?185:INTENSITY[w.intensity||'light'].cost;}
function trainingBill(){return S.roster.reduce((t,w)=>t+trainingCost(w),coachWage());}
function monthStatus(){
 const h=playerResults().filter(h=>h.season===1&&h.week<=4),okMatch=h.some(x=>x.stars>=3),cash=S.cash>=750,rep=S.rep>=30;
 const developed=S.roster.some(w=>['ring','mic','psych','safe'].some(k=>w[k]-(w.startSkills?.[k]??w[k])>=2));
 return {okMatch,cash,rep,developed,passed:okMatch&&[cash,rep,developed].filter(Boolean).length>=2};
}

/* Two management meetings a week: spend them on a promoter OR a wrestler. */
function checkIn(id,choice){
 const w=W(id);if(!w)return {error:'That wrestler is no longer with your stable.'};
 if(S.focus<=0)return {error:'No management meetings left this week.'};
 if(!['listen','promise','bonus'].includes(choice))return {error:'Choose a conversation approach.'};
 if(choice==='promise'&&w.promise?.status==='open')return {error:`You already promised ${w.short} a featured match. Honour or break that first.`};
 if(choice==='bonus'&&S.cash<120)return {error:'A £120 bonus is beyond your available cash.'};
 S.focus--;S.business.meetings++;
 let result='';
 if(choice==='listen'){
  w.morale=clamp(w.morale+5);w.loyal=clamp(w.loyal+4);
  result=`You listened to ${w.short} without making a promise. Morale +5, loyalty +4.`;
 }else if(choice==='bonus'){
  S.cash-=120;w.morale=clamp(w.morale+6);w.loyal=clamp(w.loyal+9);
  result=`A £120 loyalty bonus reassures ${w.short}. Morale +6, loyalty +9. The money is gone.`;
 }else{
  w.promise={status:'open',type:'feature',start:abs(),deadline:abs()+2,matchesAt:w.matches};
  w.morale=clamp(w.morale+8);
  result=`You promised ${w.short} a future featured bout or main event within two weeks. Morale +8 now. Missing the deadline will damage trust.`;
 }
 msg({from:w.name,subject:'Private conversation',kind:'info',body:[result]});save();return {text:result};
}
function resolvePromises(){
 for(const w of S.roster){
  const pr=w.promise;if(!pr||pr.status!=='open')continue;
  const fulfilled=w.matches>(pr.matchesAt||0)&&S.history.some(h=>historyOwnMember(h,w.id)&&((h.season-1)*16+h.week)>=pr.start&&((h.season-1)*16+h.week)<=pr.deadline&&D.SLOTS[h.slot]?.rank>=D.SLOTS.feature.rank);
  if(fulfilled){pr.status='kept';w.morale=clamp(w.morale+6);w.loyal=clamp(w.loyal+7);S.business.kept++;
   msg({from:w.name,subject:'You kept your word',kind:'info',body:[`“You told me you'd get me a featured match. You did. That matters.”`,`${w.short}: morale +6, loyalty +7.`]});}
  else if(abs()>=pr.deadline){pr.status='broken';w.morale=clamp(w.morale-14);w.loyal=clamp(w.loyal-12);S.business.broken++;
   msg({from:w.name,subject:'You broke your promise',kind:'info',body:[`“Two weeks. You said you'd get me a featured match. Nothing.”`,`${w.short}: morale −14, loyalty −12.`]});}
 }
}
function abs(){return (S.season-1)*16+S.week}

// Contract pay reviews share a timestamp across standard demands, money ambitions
// and voluntary raises. A refusal is a review too, not permission to ask again.
const WAGE_REVIEW_GAP=4,WAGE_SETTLING_WEEKS=4;
function isWageRequest(m){
 return m.dtype==='raise'||(m.dtype==='amb_ask'&&m.options?.some(o=>o.id==='raise'));
}
function wageReviewAvailable(id,{demand=false,request=null}={}){
 const w=W(id);if(!w)return {error:'This wrestler is no longer in your stable.'};
 const joined=Number.isInteger(w.joined)&&w.joined>0?w.joined:1;
 const last=Number.isInteger(w.lastRaise)?w.lastRaise:0;
 if(request&&Number.isInteger(request.season)&&Number.isInteger(request.week)){
  const issued=(request.season-1)*16+request.week;
  if(issued<joined||(last>0&&issued<=last))return {error:'This request predates the latest contract or wage review.'};
 }
 const remaining=last>0?WAGE_REVIEW_GAP-(abs()-last):0;
 if(remaining>0)return {error:w.short+' has already had a wage review. Next review in '+remaining+' week'+(remaining===1?'':'s')+'.'};
 const settling=WAGE_SETTLING_WEEKS-(abs()-joined);
 if(demand&&settling>0)return {error:w.short+' is still settling into their new contract.'};
 if(!request&&pending().some(m=>m.args?.[0]===id&&isWageRequest(m)))
  return {error:'Answer '+w.short+'’s existing wage request in the inbox first.'};
 return {error:null};
}
function closeWageRequest(m,reason){
 m.answer='expired';m.read=true;m.outcome='Wage request closed: '+reason+' No change to wages, morale or loyalty.';
 save();return m.outcome;
}

/* ---------- offers ---------- */
function eligible(p){return p.blacklist<=0&&p.trust>=15&&S.rep>=p.minRep}
function makeOffers(){
 const now=abs();
 S.offers=S.offers.filter(o=>o.eventAbs>=now&&o.expiresAbs>=now&&eligible(P(o.pid)));
 const ps=S.promoters.filter(eligible);
 // The calendar contains immediate work and limited-window future commitments.
 if(S.season===1&&[6,10,14].includes(S.week)&&ps.length){
  const target=S.week+2,p=ps.slice().sort((a,b)=>b.reach-a.reach)[0];
  const labels={6:'Regional Showcase',10:'Television Audition',14:'Season Finale'};
  const extra={...genOffer(p,2,S.week===14?'main':'feature'),tag:labels[S.week],boost:S.week===14?1.65:1.35,expiresAbs:abs()+1};
  S.offers.unshift(extra);
  msg({from:p.voice+', '+p.name,subject:`Invitation: ${labels[S.week]} in week ${target}`,kind:'info',body:[`A ${D.SLOTS[extra.slot].name.toLowerCase()} booking is available for week ${target}. Reply no later than week ${S.week+1}; the event slot will not be kept open for you.`,`The agreed finish is ${D.FINISHES[extra.finish].name.toLowerCase()}. A training camp covering that date would prevent your wrestler from accepting.`,`See Bookings for the offer and negotiate the exact terms if you wish.`]});
 }
 for(const p of ps){
  S.offers.push(genOffer(p,0));
  if(rand()<.52){const delay=2+Math.floor(rand()*2);S.offers.push(genOffer(p,delay));}
 }
 for(const fd of Object.values(S.feuds)){
  // Team feuds bring tag rematches (tag-bookings.js), never a singles offer.
  if(fd.format==='tag'||fd.closed||W(fd.rid)||S.worldV4?.contracts[fd.rid]?.owner==='retired')continue;const w=W(fd.wid);if(!w||w.injury||D.divisionOf(w)!==D.divisionOf(fd.rid))continue;
  if(fd.heat>=70&&fd.matches>=2&&ps.length){const p=ps.slice().sort((a,b)=>b.reach-a.reach)[0];S.offers.unshift({...genOffer(p,2),rid:fd.rid,wid:fd.wid,slot:'main',tag:'Blow-off',finish:rand()<.55?'win_clean':'lose_clean',boost:1.4});}
  else if(fd.heat>=40&&rand()<.6&&ps.length){const p=one(ps),base=genOffer(p,1);S.offers.unshift({...base,rid:fd.rid,wid:fd.wid,slot:D.SLOT_ORDER[Math.min(3,D.SLOT_ORDER.indexOf(base.slot)+1)],tag:'Rematch',boost:1.15});}
 }
 const T=root.OfficeTerritory;
 if(T?.titleMatch)for(const p of ps)for(const div of D.DIVISION_ORDER){
  const open=[...S.offers,...S.card,...S.futureBookings].some(x=>x.title?.pid===p.id&&x.title?.div===div);
  const m=!open&&T.titleMatch(p.id,div);if(!m||!availableAt(W(m.wid),abs()+1))continue;
  const champion=m.kind==='defence',keep=rand()<(champion?.55:.3)+p.trust/300;
  S.offers.unshift({...genOffer(p,1,'main'),rid:m.rid,wid:m.wid,tag:champion?'Title defence':'Title match',title:{pid:p.id,div},boost:1.5,
   finish:champion?(keep?(rand()<.6?'win_clean':'win_dirty'):'lose_clean'):(keep?'win_clean':(rand()<.5?'lose_protected':'lose_clean'))});
 }
 // Keep a reliable route to weekly income, but offer future trade-offs too.
 const today=S.offers.filter(o=>!isTagOffer(o)&&o.eventAbs===now).length;
 for(let i=today;i<Math.min(3,ps.length);i++)S.offers.push(genOffer(one(ps),0));
 // Singles offers keep their own filter and cap; tag offers in the list are the
 // tag teams' and are renewed in the same round.
 const tagOffers=S.offers.filter(isTagOffer);
 S.offers=S.offers.filter(o=>!isTagOffer(o)&&o.rid&&opponentReady(S,o.rid,o.eventAbs)).sort((a,b)=>a.expiresAbs-b.expiresAbs||a.eventAbs-b.eventAbs).slice(0,11);
 S.offers.push(...tagOffers);
 reconcileCircuitOffers();
 root.OfficeTagBookings?.makeOffers(S,rand);
}

// The circuit settles after the ordinary offer round. Keep signed matches
// intact; retire only unsigned invitations that can no longer be fulfilled.
// Replace routine offers without another RNG draw or changing negotiated terms.
function reconcileCircuitOffers(){
 const T=root.OfficeTerritory,now=abs(),busy=T?.circuitBusy?.(S,now);
 if(!busy?.size)return 0;
 const conflicted=o=>!isTagOffer(o)&&(o.programme?.beats?.length?o.programme.beats.some(b=>b.at===now&&(busy.has(b.rid)||busy.has(o.programme.wid))):o.eventAbs===now&&(busy.has(o.rid)||busy.has(o.wid)));
 const kept=S.offers.filter(o=>!conflicted(o)),removed=S.offers.filter(conflicted);
 if(!removed.length)return 0;
 const used=new Set(kept.filter(o=>!isTagOffer(o)&&o.eventAbs===now).map(o=>o.rid));
 for(const o of removed){
  // A named, negotiated, championship or programme invitation is not
  // interchangeable. Withdraw it rather than silently rewriting a promise.
  if(o.talk||o.wid||o.title||o.programme||o.tag||o.stip||o.haggled){
   if(o.programme&&S.territory?.programmes?.offered)S.territory.programmes.offered=S.territory.programmes.offered.filter(p=>p.id!==o.programme.id);
   msg({from:'Your road agent',subject:'Booking invitation withdrawn',kind:'info',body:[(F(o.rid)?.name||'The opponent')+' has already worked this week. The unsigned '+(o.tag||'booking')+' is no longer available. No promoter trust penalty applies.']});
   continue;
  }
  const p=P(o.pid);if(!p||!eligible(p)||o.expiresAbs<now)continue;
  const div=D.divisionOf(o.rid);
  const free=w=>w&&D.divisionOf(w)===div&&!W(w.id)&&T.contracted(S,w.id)&&opponentReady(S,w.id,now)&&!bookingConflict(null,w.id,now);
  const ranked=T.promotionRank(o.pid,div).filter(free);
  const spare=(D.ALL||D.FOES).filter(free);
  const choices=[...ranked.filter(w=>w.slot===o.slot),...ranked,...spare];
  const replacement=choices.find(w=>!used.has(w.id))||choices[0];
  if(!replacement)continue;
  used.add(replacement.id);
  kept.push({...o,id:o.id+'-replacement',rid:replacement.id});
 }
 S.offers=kept.sort((a,b)=>a.expiresAbs-b.expiresAbs||a.eventAbs-b.eventAbs);
 save();
 return removed.length;
}
function genOffer(p,delay=0,requestedSlot){
 const ranks=S.rep<30?['opener','opener','mid','mid','feature']:S.rep<50?['opener','mid','mid','feature','feature','main']:['mid','feature','feature','main','main'];
 const established=root.OfficeTerritory?.promotionRank(p.id).find(w=>w.owned&&w.matches>0&&D.SLOTS[w.slot].rank>=2);
 if(established)ranks.push(established.slot,established.slot);
 const slot=requestedSlot||one(ranks);
 const pw=.28+p.trust/300+S.rep/400;
 const finish=rand()<pw?(rand()<.55?'win_clean':'win_dirty'):(rand()<.5?'lose_protected':'lose_clean');
 const div=S.roster.length?D.divisionOf(one(S.roster)):one(D.DIVISION_ORDER);
 const opponents=root.OfficeTerritory?.opponents(p.id,slot,div)||D.FOES;
 return {id:uid('o'),pid:p.id,rid:one(opponents)?.id??null,slot,finish,wid:null,tag:null,boost:1,haggled:false,eventAbs:abs()+delay,expiresAbs:abs()+(delay?1:0)};
}
function purse(o,w){
 // A tag offer pays the team: every fee calculation, negotiation included, uses the team fee.
 if(isTagOffer(o))return root.OfficeTagBookings?.teamFee(S,o)??0;
 const p=P(o.pid),s=D.SLOTS[o.slot],fin=D.FINISHES[o.finish];
 const tier=w?.standing==='Star'?1.5:w?.standing==='Rising star'?1.2:
  {Star:1.5,Veteran:1.1,Prospect:1,Rookie:.8,'Lower card':.85,'Mid-card':1}[w?.tier]||1;
 // Reputation improves terms quickly in the early career, but national
 // exposure is already priced into promoter reach and the card position.
 // Diminishing returns prevent those three premiums from compounding unchecked.
 const reputationPremium=Math.min(40,S.rep)*1.5+Math.max(0,S.rep-40)*.5;
 const base=100+p.reach*3.5+reputationPremium;
 const appearances=S.territory?.cards[p.id]?.[w?.id]?.matches||0;
 const localDraw=1+Math.min(.25,appearances*.05);
 return r10(base*s.mult*fin.purse*tier*(1+((w?.heat||40)-40)/200)*localDraw*(o.boost||1)*(o.bump||1));
}
/* Explicit promoter conversation; no one-shot dice roll and no reaction-time mechanic. */
function meeting(oid,wid){
 const o=S.offers.find(x=>x.id===oid),tag=isTagOffer(o),w=tag?negotiatingParty(wid):W(wid);
 if(tag&&o.tagProgramme?.beats)return {error:'A tag programme is signed as a complete package; its chapters cannot be negotiated separately.'};
 // A tag offer is negotiated by the team it was made for, while both partners can work the date.
 if(tag&&(!w||w.id!==o.a||!offerCandidates(o).length))return {error:'Both partners must be free on the event date.'};
 if(!tag&&(!o||!w||!availableAt(w,o.eventAbs)))return {error:'Choose a wrestler available on the event date.'};
 if(!tag){const busy=root.OfficeTerritory?.circuitBusy?.(S,o.eventAbs);if(busy?.has(o.rid)||busy?.has(wid))return {error:'The wrestler has already worked on the AI circuit this week.'};}
 if(o.wid&&o.wid!==wid)return {error:'This offer is reserved for another wrestler.'};
 if(!tag&&D.divisionOf(w)!==D.divisionOf(o.rid))return {error:`This is a ${D.DIVISIONS[D.divisionOf(o.rid)].name.toLowerCase()} match.`};
 if(o.talk&&o.talk.wid!==wid)return {error:`These negotiated terms belong to ${negotiatingParty(o.talk.wid)?.name||'another wrestler'}.`};
 const p=P(o.pid);
 if(!o.talk){o.talk={wid,step:'start',topic:null,turns:0,original:{slot:o.slot,finish:o.finish,bump:o.bump||1,fee:purse(o,w)},log:[{who:p.voice,text:`${w.name} versus ${F(o.rid).name}. ${D.SLOTS[o.slot].name}, ${D.FINISHES[o.finish].name.toLowerCase()}, ${money(purse(o,w))}. That's the offer.`}]};save()}
 return {talk:o.talk,offer:o};
}
const TALK_TOPICS={fee:'Increase the appearance fee',protect:'Protect a clean loss',slot:'Move higher on the card'};
const ARGUMENTS={crowd:'Show the drawing power',reliability:'Promise a professional match',trade:'Offer a financial compromise'};
function talkMove(oid,wid,move){
 const found=meeting(oid,wid);if(found.error)return found;
 const {talk:t,offer:o}=found,w=isTagOffer(o)?negotiatingParty(wid):W(wid),p=P(o.pid);if(t.step==='done'){
  if(move==='revert'&&t.verdict!=='original'){
   o.slot=t.original.slot;o.finish=t.original.finish;o.bump=t.original.bump;t.verdict='original';t.detail=`Restored original terms, ${money(t.original.fee)}.`;
   t.log.push({who:'You',text:"I'll take the original terms instead."},{who:p.voice,text:'Very well. The first offer still stands.'});save();return {talk:t,offer:o};
  }
  return {error:'That discussion is complete. Sign the terms or close the meeting.'};
 }
 if(t.step==='start'){
  const topic=move.replace('ask:','');if(!move.startsWith('ask:')||!TALK_TOPICS[topic])return {error:'Choose what you want to negotiate.'};
  if(topic==='protect'&&o.finish!=='lose_clean')return {error:'This loss is already protected, or the wrestler is booked to win.'};
  if(topic==='slot'&&o.slot==='main')return {error:'This is already the main event.'};
  if(S.focus<1)return {error:'No management meetings remain this week. You can accept the original offer.'};
  S.focus--;t.topic=topic;t.step='reason';t.turns++;
  const ask=topic==='fee'?`I'd like ${money(Math.round(purse(o,w)*1.2/10)*10)} for ${w.short}.`:
    topic==='protect'?`${w.short} will take the loss, but needs to look competitive.`:`I want ${w.short} one place higher on the card.`;
  t.log.push({who:'You',text:ask},{who:p.voice,text:p.personality==='cold'?`What do I get in return? Give me a business reason.`:p.personality==='aggressive'?`You want something, you have to sell me on it.`:p.personality==='traditional'?`Why would I change a card I've already written?`:`Go on. Make the case.`});
  save();return {talk:t,offer:o};
 }
 if(t.step!=='reason'||!move.startsWith('arg:'))return {error:'Choose an argument.'};
 const arg=move.slice(4);if(!ARGUMENTS[arg])return {error:'Unknown argument.'};
 const topic=t.topic,base=p.trust*.38+w.heat*.27+w.pro*.13+S.rep*.12+(D.STYLE_PLAN[w.style]===p.likes?10:0);
 const boost=arg==='crowd'?Math.round(w.heat*.20+(p.personality==='showman'?9:0)):
   arg==='reliability'?Math.round(w.pro*.16+(p.personality==='traditional'?9:0)):
   Math.round(13+(p.personality==='cold'?8:0));
 const strength=base+boost-(p.personality==='cold'?7:0);
 const threshold={fee:58,protect:62,slot:69}[topic];
 t.log.push({who:'You',text:arg==='crowd'?`${w.name} gets a reaction, and a stronger position on this card will sell tickets.`:
  arg==='reliability'?`You know ${w.short} will turn up, protect the finish and deliver what you paid for.`:
  `I'll make the financial side easier if you give us the career opportunity.`});
 const oldFee=purse(o,w);let verdict='refused',detail='';let c=0;
 if(strength>=threshold){verdict='agreed';c=1}else if(strength>=threshold-17){verdict='counter';c=.5}
 if(topic==='fee'){
  if(c){o.bump=+( (o.bump||1)*(c===1?1.20:1.10)).toFixed(4);detail=`${money(purse(o,w))} instead of ${money(oldFee)}. ${c===1?'Twenty':'Ten'} per cent more for the appearance.`}
  else detail=`The original fee of ${money(oldFee)} stands.`;
 }else if(topic==='protect'){
  if(c){o.finish='lose_protected';o.bump=+((o.bump||1)*(c===1?.92:.84)).toFixed(4);detail=`Protected loss, with a guaranteed fee of ${money(purse(o,w))} instead of ${money(oldFee)}.`}
  else detail='The booked clean loss is unchanged.';
 }else if(topic==='slot'){
  if(c){o.slot=D.SLOT_ORDER[D.SLOT_ORDER.indexOf(o.slot)+1];if(c===.5)o.bump=+((o.bump||1)*.9).toFixed(4);detail=`Moved to ${D.SLOTS[o.slot].name}; appearance fee ${money(purse(o,w))} instead of ${money(oldFee)}.`}
  else detail='The original card position stands.';
 }
 t.step='done';t.verdict=verdict;t.detail=detail;t.before=oldFee;
 t.log.push({who:p.voice,text:verdict==='agreed'?`All right. ${detail} We have a deal if you want it.`:
  verdict==='counter'?`I can't give you everything. Here's my counteroffer: ${detail} Take it or keep the original offer.`:
  `No. ${detail} I have to look after my own show.`});
 if(verdict==='refused'&&p.trust<35){p.trust=clamp(p.trust-1)}
 save();return {talk:t,offer:o};
}
function book(oid,wid){
 if(isTagOffer(S.offers.find(x=>x.id===oid))){const r=root.OfficeTagBookings?.book(S,oid);return r?.error||(r?null:'Tag teams are not available.');}
 const o=S.offers.find(x=>x.id===oid),w=W(wid);
 if(!o||!w)return 'Choose a wrestler.';if(!opponentReady(S,o.rid,o.eventAbs))return 'The opponent is unavailable.';if(!availableAt(w,o.eventAbs))return `${w.name} isn’t available on the offered date.`;if(o.expiresAbs<abs())return 'That offer has expired.';
 if(o.wid&&o.wid!==wid)return 'This offer is for a specific wrestler.';const conflict=bookingConflict(wid,o.rid,o.eventAbs);if(conflict)return conflict;if(D.divisionOf(w)!==D.divisionOf(o.rid))return `This is a ${D.DIVISIONS[D.divisionOf(o.rid)].name.toLowerCase()} match.`;if(o.talk&&o.talk.wid!==wid)return 'These terms were negotiated for a different wrestler.';
 if(o.title&&!root.OfficeTerritory.titleValid(S,S.territory,o,wid))return 'The championship booking is no longer valid. The booker must issue a new offer.';
 const fd=feud(wid,o.rid);
 if(o.talk?.step==='done')S.business.negotiated+=purse(o,w)-(o.talk.original?.fee||purse(o,w));
 const contract={id:uid('c'),pid:o.pid,rid:o.rid,wid,slot:o.slot,minutes:D.SLOTS[o.slot].mins+(o.tag==='Blow-off'?5:0),finish:o.finish,purse:purse(o,w),tag:o.tag,feudHeat:fd&&!fd.closed?fd.heat:0,blowoff:o.tag==='Blow-off',eventAbs:o.eventAbs,...(o.title?{title:{...o.title}}:{})};if(o.eventAbs===abs())S.card.push(contract);else S.futureBookings.push(contract);
 S.offers=S.offers.filter(x=>x.id!==oid);
 if(o.pid==='union')S.goals.union=true;
 root.OfficeRingfax?.publishPrediction(S,contract);
 save();return null;
}
function unbook(cid){const c=[...S.card,...S.futureBookings].find(x=>x.id===cid);if(!c)return;const p=P(c.pid);p.trust=clamp(p.trust-6);S.card=S.card.filter(x=>x.id!==cid);S.futureBookings=S.futureBookings.filter(x=>x.id!==cid);
 root.OfficeRingfax?.voidPrediction(S,cid);
 msg({from:p.voice+', '+p.name,subject:'Pulled from the card',kind:'info',body:[`“You’ve left me with a hole on the card. I’ll remember it.”`,`${p.name} trust −6.`]});save()}

/* ---------- results ---------- */
// Shared physical cost of working a bout, with side-specific finishing stamina.
 // What a wrestler brings to the bell from this week's training: extra tiredness and
 // the preparation record the engine reads (compliance, crowd, fit and risk).
 function matchPreparation(w){
  const trainingFatigue=w.training==='rest'?0:w.training==='promo'?0:w.program?.type==='camp'?8:w.intensity==='hard'?15:w.intensity==='standard'?5:0;
  const preparation={...w.prep};const focus=D.TRAINING[w.training]?.stat;
  if(focus&&!w.injury){preparation[focus]=(preparation[focus]||0)+(w.intensity==='hard'?2:w.intensity==='standard'?1.5:.6);}
  return {trainingFatigue,preparation};
 }
 // The plan a match runs on when none has been agreed: the starting wrestler's
 // style, and a free leash only for trusted veterans (every member, in a tag).
 function defaultPlan(workers){
  const list=(Array.isArray(workers)?workers:[workers]).filter(Boolean),lead=list[0]||{};
  return {game:D.STYLE_PLAN[lead.style],leash:list.length&&list.every(w=>w.psych>=75&&w.ego<75)?'free':'script',talk:'none'};
 }
 // A tag partner still works on the apron: moving, bracing, supporting
 // and recovering between legal stints. Count that time at half load.
 // AI bouts have no play-by-play, so assume equal time on each side.
 function tagWorkloadMinutes(activeSeconds,apronSeconds){
  const seconds=n=>Number.isFinite(n)?Math.max(0,n):0;
  return (seconds(activeSeconds)+.5*seconds(apronSeconds))/60;
 }
 function matchFatigue(worker,fin,side='w'){
  const stamina=fin.evidence?.stamina?.[side]??(side==='w'?fin.stamina:null);
  const minutes=Number.isFinite(fin.minutes)?fin.minutes:0;
  return Math.max(0,Math.round(minutes*1.15+(fin.plan==='spots'?6:fin.plan==='brawl'?4:fin.plan==='safe'?-3:0)+(Number.isFinite(stamina)&&stamina<25?5:0)+(worker.niggle>0?10:0)));
 }
 function settleOpponentCondition(f,fin,c){
  if(!f||!S.worldV4||W(f.id))return null;
  const fatigue=clamp((f.fatigue||0)+matchFatigue(f,fin,'f')),patch={fatigue,matches:(f.matches||0)+1,wins:(f.wins||0)+(root.OfficeOutcome.interpret(c,fin).winner==='f'?1:0),starSum:(f.starSum||0)+(fin.stars||0),best:Math.max(f.best||0,fin.stars||0)};
  // The current engine records opponent hurt as a boolean, not a duration.
  // A witnessed injury merits one week of rest; repeated injuries use the
  // existing wear mechanism. Never invent an anatomical location.
  const evidence=fin.evidence?.injured?.f;
  if(fin.foeHurt===true||evidence===true||typeof evidence==='string'&&evidence.length){
   const part=fin.foeInjuryPart||(typeof evidence==='string'?evidence:'body'),wear={...(f.wear||{})};
   const full=1+Math.min(2,wear[part]||0);wear[part]=(wear[part]||0)+1;
   Object.assign(patch,{injury:Math.max(f.injury||0,full),injurySince:abs(),wear,niggle:0,nigglePart:null,relapse:null});
  }
  return updatePersonnel(S,f.id,patch);
 }
 function applyResult(c,fin){
 if(resultRecorded(c))return [];
 {const rw=S.roster.find(x=>x.id===c.wid);if(rw&&fin?.rehearsed)useRehearsal(rw);}
 const w=W(c.wid),p=P(c.pid),f=F(c.rid),FN=D.FINISHES[c.finish],out=[];const add=(text,tone=0)=>out.push({text,tone});
 const double=fin.outcome==='double',nc=fin.outcome==='nc',won=double||(!nc&&FN.win);
 // money
 let pay=double?0:Math.round(c.purse*fin.adj.purseMul);
 if(!double&&!nc&&fin.stars>=4){const b=r10(c.purse*.15);pay+=b;add(`${p.name} paid a ${money(b)} bonus for a four-star match.`,1)}
 S.cash+=pay;add(double?`${p.name} refused to pay the purse.`:`Purse: ${money(pay)}${nc?' (half, no contest)':''}.`,double?-1:1);
 // reputation
 const rep=Math.round((fin.stars-1.75)*1.1*(.6+p.reach/100))+(double?4:0)+fin.adj.rep;
 S.rep=clamp(S.rep+rep);if(rep)add(`Reputation ${rep>0?'+':''}${rep}.`,Math.sign(rep));
 // A tag contract settles through these same rules. Once-per-match effects (purse,
 // reputation, promoter trust, feud, history) happen once. Each wrestler's own effects
 // run for every member, from that member's own condition in the match (fin.members).
 const tag=isTag(c);
 const mine=tag?c.sides.w.members.map(id=>W(id)).filter(Boolean):[w];
 const foes=tag?c.sides.f.members.map(id=>F(id)).filter(Boolean):[f];
 const own=x=>tag?{...fin,...(fin.members?.[x.id]||{})}:fin;
 const wName=tag?c.sides.w.name:w.short,fName=tag?c.sides.f.name:f.short;
 // heat
 for(const x of mine){
 let dh=(double?16:FN.heat)+(fin.crowd-55)/8+(fin.stars-2.5)*2+fin.adj.heat;dh=nc?0:Math.round(dh<0?dh*(.4+x.heat/100):dh*(1.25-x.heat/100));
 x.heat=clamp(x.heat+dh);if(dh)add(`${x.short}’s heat ${dh>0?'+':''}${dh}${!FN.win&&!double&&c.finish==='lose_clean'?' (a clean loss costs)':''}.`,Math.sign(dh));
 }
 // booker trust
 let dt=0;
 if(double){dt=-45;p.blacklist=6;for(const o of S.promoters)if(o!==p&&o.personality!=='showman'){o.trust=clamp(o.trust-8)}
  add(`${p.name} trust −45. They won’t book you for six weeks. Word spreads: other promoters −8.`,-1)}
 else{
  dt=Math.round((fin.stars-2.5)*3)+FN.trust-fin.botches*2+fin.adj.trust+(fin.script!==null&&fin.script>=.75?2:0)+(c.tag==='Favour'?6:0);
  if(fin.timeDefied){if(fin.stars>=4)add(`${p.voice} forgave the overrun. Four stars buys a lot.`,0);else{dt-=8;add(`${p.voice} hasn’t forgiven the overrun.`,-1)}}
 }
 p.trust=clamp(p.trust+(double?0:dt)+(double?-45:0));if(!double&&dt)add(`${p.name} trust ${dt>0?'+':''}${dt}.`,Math.sign(dt));
 p.matches++;p.best=Math.max(p.best,fin.stars);
 // morale and loyalty
 for(const x of mine){const xf=own(x);
 let dm=(won?4:c.finish==='lose_protected'?(x.ego>=70?-2:-1):(x.ego>=70?-6:-3))+(fin.stars>=3.5?3:0)+(xf.resent?-5:0)+fin.adj.morale+(double?8:0);
 x.morale=clamp(x.morale+dm);if(xf.resent)add(`${x.short} resented being kept to the match layout.`,-1);
 if(double){x.loyal=clamp(x.loyal+10);add(`${x.short} will never forget you backed them.`,1)}
 if(xf.refused)add(`${x.short} refused to break the finish. Pros don’t.`,0);
 }
 // body
 for(const x of mine){
 const tired=matchFatigue(x,own(x));
 x.fatigue=clamp(x.fatigue+tired);
 }
 for(const o of foes){const of=tag?{...fin,...(fin.members?.[o.id]||{})}:fin;
 const opponent=settleOpponentCondition(o,of,c);
 if(opponent&&(of.foeHurt===true||of.evidence?.injured?.f)){
  const part=of.foeInjuryPart||(typeof of.evidence?.injured?.f==='string'?of.evidence.injured.f:null);
  add(`${o.short} was injured${part?' ('+part+')':''}: unavailable for ${opponent.injury} week${opponent.injury===1?'':'s'}.`,0);
 }
 }
 for(const x of mine){const xf=own(x);
 if(xf.injury){
  const part=xf.injuryPart||'body',base=xf.injury+(xf.workingHurt?1:0);
  x.wear??={};const prior=x.wear[part]||0;x.wear[part]=prior+1;
  // A repeat injury to the same body part lasts longer, up to two extra weeks.
  const full=base+Math.min(2,prior),quick=Math.max(1,full-1);
  x.injury=Math.max(x.injury||0,full);x.injurySince=abs();x.niggle=0;x.nigglePart=null;x.relapse=null;
  add(`${x.short} is injured (${part}): out ${full} week${full>1?'s':''}, pending your decision.`,-1);
  msg({from:x.name,subject:`${x.short}’s ${part}`,kind:'decision',dtype:'injury',args:[x.id],part,full,quick,
   body:[`${x.name} has a ${part} injury. Full rest takes ${full} week${full>1?'s':''}. Get them back early and the injury may flare again.`],
   options:[
    {id:'rest',label:'Full rest',hint:`Out ${full} week${full>1?'s':''}. No setback risk.`},
    {id:'quick',label:'Quick return',hint:`Back in ${quick} week${quick>1?'s':''}, but a ${Math.round(INJURY_SETBACK*100)}% chance of a setback on return.`},
    {id:'work',label:'Work through it',hint:`Available now. Matches tire them more for about ${full} week${full>1?'s':''}, and the knock may flare (${Math.round(INJURY_FLARE*100)}% a match).`}]});
 }else if(x.niggle>0&&rand()<INJURY_FLARE){
  const part=x.nigglePart||'body';x.wear??={};x.wear[part]=(x.wear[part]||0)+1;
  x.injury=2;x.injurySince=abs();x.niggle=0;x.nigglePart=null;
  add(`${x.short}’s ${part} flares up from working hurt. Out 2 weeks.`,-1);
 }
 }
 if(fin.preparation?.note){add(fin.preparation.note,1);}
 for(const x of mine){
 if(x.prep){for(const key in x.prep)x.prep[key]=Math.max(0,x.prep[key]-2);}
 x.flags={};
 x.matches++;if(won)x.wins++;x.starSum+=fin.stars;x.best=Math.max(x.best,fin.stars);
 }
 // rivalry: a tag feud is between the two teams, never a pair of wrestlers.
 const k=tag?feudKey(c.sides.w.teamId,c.sides.f.teamId):feudKey(w.id,f.id);const fd=S.feuds[k]||(S.feuds[k]=tag?{wid:c.sides.w.teamId,rid:c.sides.f.teamId,format:'tag',heat:0,matches:0,closed:false,since:abs()}:{wid:w.id,rid:f.id,heat:0,matches:0,closed:false,since:abs()});
 if(c.blowoff){fd.closed=true;fd.matches++;const bonus=won?5:3;S.rep=clamp(S.rep+bonus);add(`The ${wName}–${fName} feud is over. A proper ending: reputation +${bonus}.`,1)}
 else{const fh=Math.round(5+fin.stars*4+(fin.crowd-50)/6);fd.heat=clamp(fd.heat+fh);fd.matches++;fd.last=abs();
  if(fd.heat>=70&&fd.matches>=2)add(`The ${wName}–${fName} rivalry is red hot. Expect a blow-off offer.`,1);
  else if(fd.heat>=40)add(`A rivalry is building with ${fName} (heat ${fd.heat}). Rematch offers likely.`,1);
  else add(`Rivalry with ${fName}: heat ${fd.heat}. Another good match and the promoters will want a rematch.`,0);}
 if(fin.stars>=4)S.goals.four=true;
 if(c.id){S.resultIds??=[];S.resultIds.push(c.id);if(S.resultIds.length>2048)S.resultIds=S.resultIds.slice(-2048);}
 // Keep a compact season ratings ledger when detailed commentary rolls off after 40 matches.
 const tagFields=tag?{format:'tag',teamIds:[c.sides.w.teamId,c.sides.f.teamId],members:{w:c.sides.w.members.slice(),f:c.sides.f.members.slice()},participants:participantsOf(c)}:null;
 S.seasonResults??=[];
 if(!S.seasonResults.some(x=>x.cid&&x.cid===c.id)){
  S.seasonResults.push({cid:c.id,season:S.season,week:S.week,wid:w.id,name:tag?wName:w.name,foe:tag?fName:f.name,stars:fin.stars,...tagFields});
  S.seasonResults=S.seasonResults.slice(-120);
  if(c.programme)S.goals.programmeChapters=(S.goals.programmeChapters||0)+1;
 }
 const result=root.OfficeOutcome.interpret(c,fin);
 recordCareerBout(S,{id:'player:'+c.id,week:abs(),pid:c.pid,format:tag?'tag':'singles',a:mine.map(x=>x.id),b:foes.map(x=>x.id),winner:result.winner==='w'?'a':result.winner==='f'?'b':null,stars:fin.stars});
 S.history.unshift({cid:c.id,week:S.week,season:S.season,wid:w.id,name:tag?wName:w.name,rid:f.id,foe:tag?fName:f.name,pid:p.id,promoter:p.name,slot:c.slot,finish:c.finish,bookedFinish:result.bookedFinish,contractHonoured:result.contractHonoured,outcome:result.actualOutcome,title:c.title?{...c.title}:null,stip:c.stip||null,programme:c.programme?{...c.programme}:null,stars:fin.stars,crowd:fin.crowd,purse:pay,tag:c.tag,notes:out.map(o=>o.text),log:(fin.log||[]).slice(-90),
  ...(tag?{...tagFields,scorer:fin.scorer||null,loser:fin.loser||null,route:fin.finishRoute||null}:{})});
 S.history=S.history.slice(0,40);
 root.OfficeRingfax?.settlePrediction(S,S.history[0]);
 S.card=S.card.filter(x=>x.id!==c.id);
 save();return out;
}

/* ---------- dilemmas ---------- */
const INJURY_SETBACK=.3,INJURY_FLARE=.15;
function eventScene(type,scenes){
 // The same situation may return, but its letter should acknowledge another week
 // in the territory. Stored counts make save/reload preserve the sequence.
 const seen=S.eventScenes??={};const index=seen[type]||0;seen[type]=index+1;
 return scenes[index%scenes.length];
}
const DILEMMAS={
 raise:{when:w=>w.heat>=60&&w.ego>=65&&!wageReviewAvailable(w.id,{demand:true}).error,
  make:w=>({from:w.name,subject:'About my money',body:[`“I’m the reason people buy tickets to these shows. I want that reflected in my pay. Another £50 a week.”`],
   options:[{id:'yes',label:'Give the raise',hint:'Wage +£50 a week. Morale and loyalty up.'},{id:'no',label:'Not now',hint:'Morale and loyalty drop. Rivals may smell an opportunity.'}]}),
  resolve:(m,w,o)=>{w.lastRaise=abs();if(o==='yes'){w.wage+=50;w.morale=clamp(w.morale+10);w.loyal=clamp(w.loyal+8);return `${w.short} shakes your hand.`}w.morale=clamp(w.morale-10);w.loyal=clamp(w.loyal-8);return `${w.short} walks out without a word.`}},
 poach:{when:w=>w.loyal<45&&w.heat>=55&&root.OfficeTerritory.canPoach(w),
  make:w=>({from:'A friend at Grand Union',subject:`They’re talking to ${w.short}`,body:[`“Thought you should hear it from me. Our people have been on the phone to ${w.name}. Serious money.”`],
   options:[{id:'bonus',label:'Pay a loyalty bonus (£400)',hint:'Loyalty +20. Costs £400 now.'},{id:'talk',label:'Talk them round',hint:'A coin flip. If it fails, they leave.'},{id:'sell',label:`Let them go, take the fee`,hint:`They leave today. You receive ${money(Math.round(w.fee*.6))}.`}]}),
  resolve:(m,w,o)=>{if(o==='bonus'){S.cash-=400;w.loyal=clamp(w.loyal+20);w.morale=clamp(w.morale+5);return `${w.short} stays. For now.`}
   if(o==='talk'){if(rand()<.35+w.morale/250){w.loyal=clamp(w.loyal+8);return `It works. ${w.short} turns them down.`}
    leave(w,0);const team=root.OfficeTerritory.poach(w);
    return team?`${w.short} has signed with ${team}.`:`${w.short} walks out and is now a free agent.`;}
   // Only sell if the buyer can still complete the deal; the fee is paid once the signing goes through.
   if(!root.OfficeTerritory.canPoach(w))return `North Circuit can no longer afford ${w.short}. The offer is withdrawn and ${w.short} stays.`;
   const fee=Math.round(w.fee*.6);leave(w,0);const team=root.OfficeTerritory.poach(w);
   if(!team)return `${w.short} has left, but the deal collapsed. No fee was paid and ${w.short} is now a free agent.`;
   S.cash+=fee;return `${w.short} joined ${team}. ${money(fee)} is in the account.`;}},
 dive:{when:w=>(w.style==='Spectacle'||w.ego>=70)&&!w.injury&&!w.flags.dive,
  make:w=>({from:w.name,...eventScene('dive',[
   {subject:'The balcony',body:[`“Next match, I want to dive off the balcony. People will be talking about it for years.”`]},
   {subject:'A spot above the aisle',body:[`“I walked the venue. There is a balcony above the aisle. Let me make the jump in my next match.”`]},
   {subject:'The balcony again',body:[`“The venue has a balcony above the aisle. If it fits the next match, I want to make the jump.”`]},
   {subject:'One more balcony pitch',body:[`“There is a way to make that balcony spot the moment people remember. Will you let me try it?”`]}]),
   options:[{id:'yes',label:'Do it',hint:'A guaranteed huge moment in the next match. If it goes wrong, it goes very wrong.'},{id:'no',label:'Absolutely not',hint:'Morale −6.'}]}),
  resolve:(m,w,o)=>{if(o==='yes'){w.flags.dive=true;return `${w.short} grins. The balcony it is.`}w.morale=clamp(w.morale-6);return `${w.short} sulks off.`}},
 hurt:{when:w=>w.fatigue>=55&&!w.injury,
  make:w=>({from:w.name,...eventScene('hurt',[
   {subject:'My back’s gone',body:[`“I can barely get out of the car. I’ll work if you need me, but I’m not right.”`]},
   {subject:'The miles are catching up',body:[`“I was stiff all the way home. I could use a week to recover, unless you need me on the card.”`]},
   {subject:'Not moving right',body:[`“I can still wrestle, but I am tired enough to make mistakes. Can we take a week?”`]},
   {subject:'A quiet week, please',body:[`“Another long drive and another match. I need a breather before something gives.”`]}]),
   options:[{id:'rest',label:'Rest this week',hint:'Training set to rest, fatigue −15 now. Any booking this week is pulled (booker trust −6).'},{id:'work',label:'You’re working',hint:'Morale +2. Their next match carries a much higher injury risk.'}]}),
  resolve:(m,w,o)=>{if(o==='rest'){w.training='rest';w.restWeek=abs();w.fatigue=clamp(w.fatigue-15);for(const c of S.card.filter(x=>x.wid===w.id))root.OfficeGame.unbook(c.id);root.OfficeTagBookings?.cancelForWorker(S,w.id,{when:abs(),reason:w.short+' is resting this week'});return `${w.short} is resting this week.`}
   w.flags.pushThrough=true;w.morale=clamp(w.morale+2);return `${w.short} nods. “Your call.”`}},
 injury:{resolve:(m,w,o)=>{
   if(!w.injury)return `${w.short} has already recovered. Nothing to decide.`;
   if(o==='rest')return `${w.short} takes the full layoff.`;
   if(o==='quick'){w.injury=Math.min(w.injury,m.quick);w.relapse={part:m.part,chance:INJURY_SETBACK};return `${w.short} is back in ${w.injury} week${w.injury>1?'s':''}. The doctor says it could go again.`}
   w.injury=0;w.niggle=Math.max(w.niggle||0,m.full);w.nigglePart=m.part;
   return `${w.short} wrestles through the ${m.part} knock. Expect a harder time for about ${m.full} week${m.full>1?'s':''}.`;}},
 unhappy:{when:w=>w.morale<25,
  make:w=>({from:w.name,subject:'I’m done',body:[`“I don’t enjoy this any more. I don’t enjoy the matches, I don’t enjoy the drives, and I don’t enjoy you telling me what to do.”`],
   options:[{id:'off',label:'Give them the week off',hint:'Training set to rest. Morale +12.'},{id:'pay',label:'Pay a £250 bonus',hint:'Morale +18. Costs £250.'},{id:'grow',label:'Tell them to grow up',hint:'Morale −5. They may walk out for good.'}]}),
  resolve:(m,w,o)=>{if(o==='off'){w.training='rest';w.morale=clamp(w.morale+12);return `${w.short} says thanks, quietly.`}if(o==='pay'){S.cash-=250;w.morale=clamp(w.morale+18);return `${w.short} takes the money. Something thaws.`}
   w.morale=clamp(w.morale-5);if(rand()<.4+(w.ego-50)/150){leave(w,0);return `${w.short} has walked out. The contract is torn up.`}return `${w.short} stays, barely speaking to you.`}},
 clash:{pair:true,when:(a,b)=>a.ego>=60&&b.ego>=60,
  make:(a,b)=>({from:'Your road agent',subject:`${a.short} and ${b.short} had words`,body:[`“They had to be pulled apart in the car park. Somebody needs to settle this, and both of them think it should be you.”`],
   options:[{id:'a',label:`Back ${a.short}`,hint:`${a.short} morale +6, ${b.short} morale −8.`},{id:'b',label:`Back ${b.short}`,hint:`${b.short} morale +6, ${a.short} morale −8.`},{id:'fine',label:'Fine them both £50',hint:'Both lose morale. £100 into the account.'}]}),
  resolve:(m,a,o,b)=>{if(o==='a'){a.morale=clamp(a.morale+6);b.morale=clamp(b.morale-8)}else if(o==='b'){b.morale=clamp(b.morale+6);a.morale=clamp(a.morale-8)}else{a.morale=clamp(a.morale-4);b.morale=clamp(b.morale-4);S.cash+=100}return 'The locker room goes quiet.'}},
 favour:{promoter:true,when:p=>eligible(p)&&p.trust>=40,
  make:p=>({from:`${p.voice}, ${p.name}`,...eventScene('favour',[
   {subject:'I need a favour',body:[`“One of my wrestlers needs a win over someone credible this week. Lend me one of yours to lose clean in the opener. I’ll pay well and I won’t forget it.”`]},
   {subject:`A slot on the ${p.name} card`,body:[`“I have an opener to fill. Your lowest-heat available wrestler could give my prospect a clean win. The fee is good.”`]},
   {subject:`Can you lend ${p.name} a hand?`,body:[`“One of mine needs a straightforward win. Send a credible opponent for the opener and I will remember it.”`]},
   {subject:'The opening match needs somebody',body:[`“I need one of yours to put my wrestler over clean in the opener. There is a proper purse in it.”`]}]),
   options:[{id:'yes',label:'Send someone',hint:'Your lowest-heat fit wrestler loses clean in the opener. Good money, trust +6 after.'},{id:'no',label:'Not this week',hint:`${p.name} trust −4.`}]}),
  resolve:(m,p,o)=>{if(o==='no'){p.trust=clamp(p.trust-4);return `${p.voice} hangs up.`}
   const w=S.roster.filter(available).sort((a,b)=>a.heat-b.heat)[0];if(!w){p.trust=clamp(p.trust-2);return 'Nobody was free. They understood, mostly.'}
   const div=D.divisionOf(w),target=root.OfficeTerritory?.opponents(p.id,'opener',div)
    .find(f=>!W(f.id)&&f.id!==w.id&&!bookingConflict(w.id,f.id,abs()));
   if(!target){p.trust=clamp(p.trust-2);return 'The promoter could not secure an eligible opponent for the favour. No match was booked.';}
   const rid=target.id,o2={id:'fav',pid:p.id,rid,slot:'opener',finish:'lose_clean',boost:1.15};
   S.card.push({id:uid('c'),pid:p.id,rid,wid:w.id,slot:'opener',minutes:8,finish:'lose_clean',purse:purse(o2,w),tag:'Favour',feudHeat:0,blowoff:false,eventAbs:abs()});
   return `${w.short} is on the card: opener, losing clean to ${F(rid).name}.`}},
 poster:{promoter:true,when:p=>eligible(p)&&p.trust>=35&&S.roster.some(w=>w.heat>=40),
  make:p=>({from:`${p.voice}, ${p.name}`,subject:`${p.name} wants a poster face`,body:[`“We can put one of your lot on the next poster. I need someone willing to do the publicity, though.”`],
   options:[{id:'send',label:'Send your hottest wrestler',hint:'Their heat +5, promoter trust +2, fatigue +4.'},{id:'decline',label:'Leave the poster to someone else',hint:'Promoter trust −2.'}]}),
  resolve:(m,p,o)=>{if(o==='decline'){p.trust=clamp(p.trust-2);return `${p.voice} finds another face for the poster.`}
   const w=S.roster.slice().sort((a,b)=>b.heat-a.heat)[0];if(!w)return 'The stable has nobody available for publicity.';
   w.heat=clamp(w.heat+5);w.fatigue=clamp(w.fatigue+4);p.trust=clamp(p.trust+2);return `${w.short} does the publicity for ${p.name}.`}},
 late:{promoter:true,when:p=>eligible(p)&&p.trust>=25&&S.roster.some(w=>w.fatigue>=20),
  make:p=>({from:`${p.voice}, ${p.name}`,subject:`An extra hand at ${p.name}`,body:[`“We are short of hands packing up after the show. Could one of your lot stay back to help?”`],
   options:[{id:'stay',label:'Stay and help',hint:'Promoter trust +4. Your most tired wrestler gains 6 fatigue.'},{id:'leave',label:'Keep the original travel plan',hint:'Promoter trust −3. Nobody takes extra fatigue.'}]}),
  resolve:(m,p,o)=>{if(o==='leave'){p.trust=clamp(p.trust-3);return `${p.voice} finds someone else to help pack up.`}
   const w=S.roster.slice().sort((a,b)=>b.fatigue-a.fatigue)[0];if(!w)return 'Nobody is on the road for your stable now.';
   w.fatigue=clamp(w.fatigue+6);p.trust=clamp(p.trust+4);return `${w.short} stays late. ${p.voice} remembers the favour.`}},
 travel:{when:w=>!w.injury&&w.fatigue>=15,
  make:w=>({from:w.name,subject:`The drive home, ${w.short}`,body:[`“I can make the next booking, but the travelling is catching up with me. Give me a lighter week?”`],
   options:[{id:'light',label:'Give them a lighter week',hint:'Training set to rest; fatigue −10, morale +3.'},{id:'push',label:'Keep the schedule',hint:'Heat +2 from the extra visibility; fatigue +5, morale −3.'}]}),
  resolve:(m,w,o)=>{if(o==='light'){w.training='rest';w.fatigue=clamp(w.fatigue-10);w.morale=clamp(w.morale+3);return `${w.short} gets a quieter week.`}
   w.heat=clamp(w.heat+2);w.fatigue=clamp(w.fatigue+5);w.morale=clamp(w.morale-3);return `${w.short} takes the booking, but the miles add up.`}},
 interview:{when:w=>!w.injury&&w.mic<80,
  make:w=>({from:w.name,subject:`The local radio slot: ${w.short}`,body:[`“The station wants me on air. We could practise the interview first, or I can just go in cold.”`],
   options:[{id:'rehearse',label:'Rehearse with Dennis',hint:'Mic +1, fatigue +3.'},{id:'live',label:'Let them speak freely',hint:'Heat +3, but morale −2 if they are a poor talker.'},{id:'pass',label:'Turn down the interview',hint:'No change.'}]}),
  resolve:(m,w,o)=>{if(o==='pass')return `${w.short} leaves the station to find another guest.`;
   if(o==='rehearse'){w.mic=clamp(w.mic+1);w.fatigue=clamp(w.fatigue+3);return `Dennis runs lines with ${w.short} before the interview.`}
   w.heat=clamp(w.heat+3);if(w.mic<45)w.morale=clamp(w.morale-2);return `${w.short} handles the interview without a script.`}},
 kit:{when:w=>!w.injury&&w.heat>=30,
  make:w=>({from:w.name,subject:`New gear for ${w.short}`,body:[`“The old gear is falling apart. I could put something together myself, or we could pay for a proper replacement.”`],
   options:[{id:'buy',label:'Buy new gear (£120)',hint:'Costs £120. Heat +4 and morale +4.'},{id:'mend',label:'Mend what they have',hint:'No cost. Morale −2.'}]}),
  resolve:(m,w,o)=>{if(o==='buy'){S.cash-=120;w.heat=clamp(w.heat+4);w.morale=clamp(w.morale+4);return `${w.short} walks out in new gear.`}
   w.morale=clamp(w.morale-2);return `${w.short} gets the sewing kit out.`}},
 footage:{when:w=>!w.injury&&w.matches>=2,
  make:w=>({from:'Your road agent',subject:`The tape on ${w.short}`,body:[`“I watched the last few bouts back with ${w.short}. We could spend a session studying the mistakes, or keep the current training plan.”`],
   options:[{id:'study',label:'Study the tape',hint:'Psychology +1, fatigue +3.'},{id:'keep',label:'Keep the training plan',hint:'No change.'}]}),
  resolve:(m,w,o)=>{if(o==='keep')return `Dennis leaves ${w.short}’s training plan in place.`;
   w.psych=clamp(w.psych+1);w.fatigue=clamp(w.fatigue+3);return `${w.short} stays to study the tape with Dennis.`}},
 charity:{when:w=>!w.injury&&w.morale>=35,
  make:w=>({from:w.name,subject:`A community show for ${w.short}`,body:[`“The local youth club asked me to appear at their fundraiser. It is unpaid, but it matters to me.”`],
   options:[{id:'go',label:'Let them do the fundraiser',hint:'Morale +5, heat +2, fatigue +4.'},{id:'no',label:'Keep them at the office',hint:'Morale −5.'}]}),
  resolve:(m,w,o)=>{if(o==='no'){w.morale=clamp(w.morale-5);return `${w.short} lets the youth club know they cannot make it.`}
   w.morale=clamp(w.morale+5);w.heat=clamp(w.heat+2);w.fatigue=clamp(w.fatigue+4);return `${w.short} spends the evening at the fundraiser.`}},
 second:{when:w=>!w.injury&&w.pro>=50&&w.fatigue>=15,
  make:w=>({from:w.name,subject:`Working two shows: ${w.short}`,body:[`“I have another date on my own time. I can work both, but I will be tired when I get back.”`],
   options:[{id:'allow',label:'Let them take the date',hint:'Morale +5, fatigue +10.'},{id:'refuse',label:'Ask them to stay fresh',hint:'Fatigue −3, morale −4.'}]}),
  resolve:(m,w,o)=>{if(o==='refuse'){w.fatigue=clamp(w.fatigue-3);w.morale=clamp(w.morale-4);return `${w.short} cancels the other date.`}
   w.fatigue=clamp(w.fatigue+10);w.morale=clamp(w.morale+5);return `${w.short} works the extra show.`}},
 apprentice:{when:w=>!w.injury&&w.ring>=55&&w.matches>=3,
  make:w=>({from:'Your road agent',subject:`A rookie wants ${w.short}’s time`,body:[`“A young wrestler asked ${w.short} for a lesson after the show. It will take time, but people notice who helps.”`],
   options:[{id:'teach',label:'Let them teach',hint:'Loyalty +4, fatigue +4.'},{id:'decline',label:'Keep them focused',hint:'No change.'}]}),
  resolve:(m,w,o)=>{if(o==='decline')return `${w.short} heads home instead.`;
   w.loyal=clamp(w.loyal+4);w.fatigue=clamp(w.fatigue+4);return `${w.short} stays to help the rookie.`}}
};
// Distinct decisions, not extra event rolls. Each entry takes an existing
// dilemma slot and has its own premise, available responses and saved effects.
const EXTRA_EVENTS=[
 {id:'boots',subject:'The boots are splitting',body:'{W} needs a new pair of boots before the next show.',when:w=>!w.injury,
  choices:[['replace','Buy proper boots (£90)','£90; safety +1, morale +3.',{cash:-90,safe:1,morale:3},'{W} gets a proper pair of boots.'],['patch','Patch them for now','No cost; morale −2.',{morale:-2},'{W} patches the old boots.']]},
 {id:'physio',subject:'An appointment with the physio',body:'{W} has been offered a treatment slot after a hard run of shows.',when:w=>w.fatigue>=30&&!w.injury,
  choices:[['book','Pay for treatment (£80)','£80; fatigue −14.',{cash:-80,fatigue:-14},'{W} returns from the physio less sore.'],['wait','Let the soreness settle','No cost; fatigue −3.',{fatigue:-3},'{W} takes it gently for now.']]},
 {id:'new_finish',subject:'A different finishing sequence',body:'{W} wants time to rehearse the last thirty seconds of a match.',when:w=>w.matches>=2&&!w.injury,
  choices:[['rehearse','Work through it with Dennis','Psychology +1; fatigue +4.',{psych:1,fatigue:4},'{W} stays to rehearse the finish.'],['later','Keep the current preparation','No change.',{},'{W} leaves the idea for another week.']]},
 {id:'entrance',subject:'The entrance needs work',body:'{W} thinks their entrance loses the room before they reach the ring.',when:w=>w.heat<85&&!w.injury,
  choices:[['practice','Rehearse the entrance','Heat +3; fatigue +3.',{heat:3,fatigue:3},'{W} finds a stronger entrance.'],['keep','Keep it understated','Morale −2.',{morale:-2},'{W} keeps the old entrance.']]},
 {id:'mat_session',subject:'A session on the mat',body:'{W} asks for an extra grappling session with Dennis.',when:w=>w.ring<90&&!w.injury,
  choices:[['train','Make time for the session','Ring +1; fatigue +5.',{ring:1,fatigue:5},'{W} gets the extra mat time.'],['skip','Stay with the current schedule','No change.',{},'{W} keeps the regular training schedule.']]},
 {id:'mic_work',subject:'Finding the right words',body:'{W} asks for a quiet microphone rehearsal away from the crowd.',when:w=>w.mic<90&&!w.injury,
  choices:[['practice','Rehearse with Dennis','Mic +1; fatigue +3.',{mic:1,fatigue:3},'{W} spends the afternoon practising.'],['pass','Save it for the next show','No change.',{},'{W} puts the microphone away.']]},
 {id:'safe_landing',subject:'That landing on the tape',body:'Dennis has spotted a landing {W} could make safer before it becomes a habit.',when:w=>w.matches>=2&&w.safe<90&&!w.injury,
  choices:[['drill','Drill the landing','Safety +1; fatigue +4.',{safe:1,fatigue:4},'{W} works on the landing.'],['leave','Leave the session alone','No change.',{},'{W} watches the tape and moves on.']]},
 {id:'cardio',subject:'Running out of breath',body:'{W} wants an extra conditioning session after tiring late in a match.',when:w=>w.matches>=2&&w.fatigue<85&&!w.injury,
  choices:[['train','Run the conditioning session','Ring +1; fatigue +7.',{ring:1,fatigue:7},'{W} finishes the conditioning session.'],['rest','Recover instead','Fatigue −5.',{fatigue:-5},'{W} takes a recovery day.']]},
 {id:'film_study',subject:'Studying the opponent',body:'{W} has notes on the last opponent and wants Dennis to go through them.',when:w=>w.matches>=2&&w.psych<90&&!w.injury,
  choices:[['review','Go through the notes','Psychology +1; fatigue +2.',{psych:1,fatigue:2},'{W} and Dennis compare their notes.'],['skip','Leave the notes for later','No change.',{},'{W} puts the notes away.']]},
 {id:'local_paper',subject:'The local paper called',body:'The sports page wants a short interview with {W} about life on the circuit.',when:w=>w.mic>=35&&!w.injury,
  choices:[['talk','Take the interview','Heat +3; fatigue +2.',{heat:3,fatigue:2},'{W} gives the paper an interview.'],['decline','Keep the week quiet','No change.',{},'{W} passes on the interview.']]},
 {id:'merch_photo',subject:'Photographs for the stall',body:'A photographer will take fresh pictures of {W} for the merchandise table.',when:w=>w.heat>=35&&!w.injury,
  choices:[['sit','Do the photo session (£50)','£50; heat +4.',{cash:-50,heat:4},'{W} has new pictures for the stall.'],['reuse','Use the old pictures','No change.',{},'{W} keeps the existing photographs.']]},
 {id:'fan_letters',subject:'A bag of letters',body:'{W} has been getting letters from fans and wants to answer them properly.',when:w=>w.heat>=40&&!w.injury,
  choices:[['answer','Give them time to reply','Morale +4; fatigue +2.',{morale:4,fatigue:2},'{W} writes back to the fans.'],['later','Leave it until after the show','Morale −2.',{morale:-2},'{W} leaves the letters in the bag.']]},
 {id:'family_day',subject:'A day at home',body:'{W} asks to make room for a family commitment this week.',when:w=>!w.injury&&!w.program,
  choices:[['allow','Give them the day','Morale +6; training set to rest.',{morale:6,training:'rest'},'{W} makes the family commitment.'],['refuse','Keep the training appointment','Morale −6.',{morale:-6},'{W} misses the day at home.']]},
 {id:'early_train',subject:'The first train home',body:'{W} can catch an early train if the office wraps up promptly.',when:w=>w.fatigue>=20&&!w.injury,
  choices:[['go','Let them leave early','Fatigue −7; morale +2.',{fatigue:-7,morale:2},'{W} makes the early train.'],['stay','Ask them to stay','Fatigue +3; morale −2.',{fatigue:3,morale:-2},'{W} misses the train.']]},
 {id:'old_partner',subject:'A call from an old tag partner',body:'{W} has been invited to a reunion training session with an old partner.',when:w=>w.matches>=2&&!w.injury,
  choices:[['go','Let them attend','Loyalty +3; fatigue +4.',{loyal:3,fatigue:4},'{W} goes to the reunion session.'],['decline','Keep the week free','Morale −2.',{morale:-2},'{W} calls to decline.']]},
 {id:'locker_advice',subject:'Someone asked for advice',body:'A younger wrestler has asked {W} for advice after the show.',when:w=>w.pro>=55&&w.matches>=3&&!w.injury,
  choices:[['help','Let them stay and help','Loyalty +3; fatigue +3.',{loyal:3,fatigue:3},'{W} stays to offer advice.'],['home','Send them home','Fatigue −2.',{fatigue:-2},'{W} heads home.']]},
 {id:'bad_review',subject:'A harsh review',body:'{W} has read a harsh review of their last match and wants to talk about it.',when:w=>w.matches>=2&&w.morale<85,
  choices:[['listen','Talk it through','Morale +4; psychology +1.',{morale:4,psych:1},'{W} listens and takes the useful criticism.'],['brush','Tell them to ignore it','Morale −3.',{morale:-3},'{W} is left to stew on the review.']]},
 {id:'ring_crew',subject:'Helping set up the ring',body:'The ring crew are short-handed; {W} offers to help before doors open.',when:w=>w.pro>=50&&!w.injury,
  choices:[['help','Let them help','Loyalty +3; fatigue +5.',{loyal:3,fatigue:5},'{W} helps the crew set up.'],['save','Keep them fresh','Fatigue −2.',{fatigue:-2},'{W} stays off the ring crew.']]},
 {id:'late_rehearsal',subject:'One more rehearsal',body:'{W} asks to run through tomorrow’s match preparation one more time.',when:w=>w.fatigue>=20&&!w.injury,
  choices:[['run','Stay for rehearsal','Psychology +1; fatigue +5.',{psych:1,fatigue:5},'{W} runs through it again.'],['home','Send them home to rest','Fatigue −6.',{fatigue:-6},'{W} gets a proper night off.']]},
 {id:'new_town',subject:'A first visit to town',body:'{W} wants to meet the locals before the next show in a new town.',when:w=>w.heat<80&&!w.injury,
  choices:[['visit','Make the visit','Heat +3; fatigue +3.',{heat:3,fatigue:3},'{W} spends time meeting the local crowd.'],['pass','Conserve their energy','Fatigue −3.',{fatigue:-3},'{W} stays in the hotel.']]},
 {id:'food_stop',subject:'A proper meal on the road',body:'{W} asks to stop for a proper meal instead of another motorway sandwich.',when:w=>w.fatigue>=20&&!w.injury,
  choices:[['stop','Buy the meal (£30)','£30; morale +3, fatigue −4.',{cash:-30,morale:3,fatigue:-4},'{W} gets a proper meal.'],['drive','Keep driving','Fatigue +2; morale −2.',{fatigue:2,morale:-2},'{W} eats on the road again.']]},
 {id:'promo_tape',subject:'Watching the old promos',body:'{W} has found old television promos they want to study with Dennis.',when:w=>w.mic<90&&!w.injury,
  choices:[['watch','Study the promos','Mic +1; fatigue +2.',{mic:1,fatigue:2},'{W} studies the tapes.'],['skip','Stick to regular training','No change.',{},'{W} leaves the tapes for later.']]},
 {id:'physio_followup',subject:'Follow-up on an old knock',body:'{W} wants a check-up before another small knock becomes an injury.',when:w=>Object.values(w.wear||{}).some(n=>n>0)&&!w.injury,
  choices:[['check','Pay for a check-up (£60)','£60; safety +1, fatigue −4.',{cash:-60,safe:1,fatigue:-4},'{W} gets the knock checked.'],['wait','Wait and see','No change.',{},'{W} keeps an eye on it.']]},
 {id:'training_partner',subject:'A different training partner',body:'{W} asks to work with somebody outside the stable for one session.',when:w=>w.matches>=2&&!w.injury,
  choices:[['arrange','Arrange the session','Ring +1; fatigue +5.',{ring:1,fatigue:5},'{W} works with the visiting partner.'],['decline','Keep the existing routine','No change.',{},'{W} keeps the normal training routine.']]},
 {id:'flyers',promoter:true,subject:'The handbills are late',body:'{P} needs help distributing the show handbills before doors open.',when:p=>eligible(p),
  choices:[['pay','Help with printing (£60)','£60; promoter trust +4.',{cash:-60,trust:4},'{P} gets the handbills out.'],['leave','Leave it to the promotion','Promoter trust −2.',{trust:-2},'{P} handles the handbills alone.']]},
 {id:'venue_crew',promoter:true,subject:'The venue is short-staffed',body:'{P} asks whether your stable can cover a small share of the venue crew cost.',when:p=>eligible(p)&&p.trust>=30,
  choices:[['contribute','Contribute £75','£75; promoter trust +5.',{cash:-75,trust:5},'{P} thanks you for covering the gap.'],['decline','Decline the expense','Promoter trust −3.',{trust:-3},'{P} finds another solution.']]},
 {id:'programme_ad',promoter:true,subject:'Space in the programme',body:'{P} offers your stable a paid advert in the printed show programme.',when:p=>eligible(p),
  choices:[['buy','Buy the advert (£100)','£100; reputation +2.',{cash:-100,rep:2},'The stable appears in the show programme.'],['pass','Pass on the advert','No change.',{},'The programme goes to print without the advert.']]},
 {id:'press_call',promoter:true,subject:'An interview before doors',body:'{P} has arranged a short press call and wants your stable represented.',when:p=>eligible(p)&&S.roster.length>0,
  choices:[['send','Send someone to speak','Promoter trust +3; reputation +1.',{trust:3,rep:1},'{P} gets a representative from your stable.'],['decline','Decline the press call','Promoter trust −2.',{trust:-2},'{P} conducts the press call alone.']]},
 {id:'sponsor_visit',promoter:true,subject:'The sponsor is visiting',body:'{P} asks your stable to greet a local sponsor at the venue.',when:p=>eligible(p)&&p.trust>=35,
  choices:[['attend','Make the introduction','Promoter trust +4; reputation +1.',{trust:4,rep:1},'{P} introduces the stable to the sponsor.'],['skip','Keep to the dressing room','Promoter trust −3.',{trust:-3},'{P} handles the visitor alone.']]},
 {id:'merch_table',promoter:true,subject:'A table by the exit',body:'{P} offers your stable a paid place for merchandise by the venue exit.',when:p=>eligible(p),
  choices:[['rent','Rent the table (£80)','£80; reputation +2.',{cash:-80,rep:2},'Your stable takes the table by the exit.'],['pass','Leave the space free','No change.',{},'{P} offers the table to someone else.']]},
 {id:'sound_check',promoter:true,subject:'The microphone is playing up',body:'{P} asks for help paying to repair the venue microphone before the show.',when:p=>eligible(p),
  choices:[['help','Contribute £50','£50; promoter trust +4.',{cash:-50,trust:4},'{P} gets the microphone repaired.'],['decline','Leave it to the venue','Promoter trust −2.',{trust:-2},'{P} deals with the venue directly.']]},
 {id:'community_visit',promoter:true,subject:'A visit to the local club',body:'{P} asks your stable to join a short community visit before the show.',when:p=>eligible(p)&&S.roster.length>0,
  choices:[['attend','Send a representative','Promoter trust +3; reputation +1.',{trust:3,rep:1},'Your stable visits the local club.'],['pass','Decline the visit','Promoter trust −2.',{trust:-2},'{P} makes the visit without you.']]}
];
for(const e of EXTRA_EVENTS){
 DILEMMAS[e.id]={promoter:!!e.promoter,when:e.when,
  make:person=>{const name=e.promoter?person.name:person.short;
   const fill=s=>s.replaceAll('{W}',name).replaceAll('{P}',person.name);
   return {from:e.promoter?`${person.voice}, ${person.name}`:person.name,subject:fill(e.subject),body:[fill(e.body)],
    options:e.choices.map(([id,label,hint])=>({id,label,hint}))}},
  resolve:(m,person,id)=>{const choice=e.choices.find(o=>o[0]===id);if(!choice)return 'Choose one of the available responses.';
   const effect=choice[3];if(effect.cash)S.cash+=effect.cash;
   if(effect.rep)S.rep=clamp(S.rep+effect.rep);
   const trainingLocked=!!(effect.training&&person.program);
   if(effect.training&&!trainingLocked)person.training=effect.training;
   for(const stat of ['fatigue','morale','heat','loyal','ring','mic','psych','safe','trust'])
    if(effect[stat])person[stat]=clamp(person[stat]+effect[stat]);
   return choice[4].replaceAll('{W}',person.short).replaceAll('{P}',person.voice||person.name)+(trainingLocked?' Their active development programme remains unchanged.':'')}
 };
}
function leave(w,fee){if(!w||!W(w.id))return;w=W(w.id);reconcileOwnership(w.id,{outgoing:true,reason:'The wrestler left your stable'});S.cash+=fee;S.roster=S.roster.filter(x=>x.id!==w.id);returnToMarket(w);}
function makeDilemmas(){
 let made=0,varietyMade=false;const recent=S.recentTypes;
 const ok=t=>!recent[t]||abs()-recent[t]>=4;
 const roster=S.roster.slice().sort(()=>rand()-.5);
 const pool=['poster','late','travel','interview','kit','footage','charity','second','apprentice',...EXTRA_EVENTS.map(e=>e.id)];
 const variety=(salt)=>{
  const candidates=[];
  for(const next of pool){
   const d=DILEMMAS[next];if(!ok(next)||pending().some(m=>m.dtype===next))continue;
   const people=(d.promoter?S.promoters:roster).filter(person=>d.when(person)&&
    !pending().some(m=>m.args?.includes(person.id)));
   if(people.length)candidates.push({type:next,people});
  }
  if(!candidates.length)return null;
  // Prefer unseen or longest-unseen eligible scenes instead of repeatedly
  // drawing the same small subset from a large catalogue.
  const oldest=Math.min(...candidates.map(c=>recent[c.type]||0));
  const fresh=candidates.filter(c=>(recent[c.type]||0)===oldest);
  const base=identityHash(S.careerSeed+'|'+abs()+'|'+salt+'|pool');
  const candidate=fresh[base%fresh.length],person=candidate.people[(base>>>8)%candidate.people.length];
  return {type:candidate.type,args:[person.id],make:()=>DILEMMAS[candidate.type].make(person)};
 };
 const tryMake=(type,args,make)=>{
  let chosen={type,args,make};
  // Preserve urgent safety, morale, wage and promoter decisions. Only
  // discretionary spectacle/relationship slots can change into other scenes.
  if(!varietyMade&&['dive','clash'].includes(type)&&identityHash(S.careerSeed+'|'+abs()+'|'+type+'|'+args.join(':'))%100<75){
   const alternative=variety(type+'|'+args.join(':'));
   if(alternative){chosen=alternative;varietyMade=true;recent[chosen.type]=abs();}
  }
  msg({...chosen.make(),kind:'decision',dtype:chosen.type,args:chosen.args});recent[type]=abs();made++;
 };
 for(const w of roster){if(made>=2)break;
  // Approaches for your wrestlers now come from the rival managers themselves (rival-managers.js).
  // The old North Circuit scene is no longer raised; its resolver stays so a pending one in a save can be answered.
  for(const type of ['unhappy','hurt','raise','dive']){const d=DILEMMAS[type];if(ok(type)&&d.when(w)&&rand()<({unhappy:.8,hurt:.65,raise:.45,dive:.3}[type])){tryMake(type,[w.id],()=>d.make(w));break}}
 }
 if(made<2&&ok('clash')&&roster.length>=2&&rand()<.25){const [a,b]=roster;if(DILEMMAS.clash.when(a,b))tryMake('clash',[a.id,b.id],()=>DILEMMAS.clash.make(a,b))}
 if(made<2&&ok('favour')&&S.roster.length&&rand()<.3){const p=one(S.promoters.filter(x=>DILEMMAS.favour.when(x)));if(p)tryMake('favour',[p.id],()=>DILEMMAS.favour.make(p))}
 // Busy stables shouldn't depend entirely on an occasional balcony pitch or
 // personality clash for variety. Fill at most one otherwise-unused slot,
 // no more than once every two weeks, without crowding out urgent decisions.
 const lastVariety=Math.max(0,...pool.map(t=>recent[t]||0));
 if(made<2&&!varietyMade&&roster.length>=2&&roster.some(w=>w.matches>=2)&&
    (!lastVariety||abs()-lastVariety>=2)&&!pending().some(m=>pool.includes(m.dtype))){
  const alternative=variety('quiet-week');
  if(alternative)tryMake(alternative.type,alternative.args,alternative.make);
 }
}
function answer(mid,opt){
 const m=S.inbox.find(x=>x.id===mid);if(!m||m.answer)return null;
 if(m.dtype==='raise'){
  if(!m.options?.some(o=>o.id===opt))return 'Choose one of the available responses.';
  const review=wageReviewAvailable(m.args[0],{demand:true,request:m});
  if(review.error)return closeWageRequest(m,review.error);
 }
 if(m.dtype==='poach'&&opt==='bonus'&&S.cash<400)return 'Not enough cash for the £400 bonus. Choose another response.';
 if(m.dtype==='unhappy'&&opt==='pay'&&S.cash<250)return 'Not enough cash for a £250 bonus. Choose another response.';
 if(m.dtype==='kit'&&opt==='buy'&&S.cash<120)return 'Not enough cash for the £120 gear. Choose another response.';
 const extra=EXTRA_EVENTS.find(e=>e.id===m.dtype),choice=extra?.choices.find(o=>o[0]===opt);
 if(choice?.[3]?.cash<0&&S.cash< -choice[3].cash)return `Not enough cash for ${choice[1]}. Choose another response.`;
 const d=DILEMMAS[m.dtype];let text='';
 if(d.promoter){const p=P(m.args[0]);text=p?d.resolve(m,p,opt):'That promoter has moved on.'}
 else if(m.dtype==='clash'){const a=W(m.args[0]),b=W(m.args[1]);text=a&&b?d.resolve(m,a,opt,b):'They’ve both moved on.'}
 else{const w=W(m.args[0]);text=w?d.resolve(m,w,opt):'That situation has resolved itself.'}
 m.answer=opt;m.outcome=text;m.read=true;save();return text;
}

/* Twelve-week regional circuit follows the initial four-week sponsor trial.
   Three checkpoints are evaluated against actual show results, not button presses. */
const CIRCUIT_TARGETS={
 8:{title:'Regional Showcase',reward:250,required:2,quality:3,feature:false},
 12:{title:'Television Audition',reward:400,required:4,quality:3.5,feature:true},
 16:{title:'Season Finale',reward:650,required:6,quality:4,feature:true}
};
// Tag results settle into S.history like singles. Results from before that change are
// read from the tag ledger once, never alongside their own history entry.
function playerResults(){const seen=new Set(S.history.map(h=>h.cid));return [...S.history,...(root.OfficeTagBookings?.results(S)||[]).filter(h=>!seen.has(h.id)).map(h=>({...h,season:Math.floor((h.week-1)/16)+1,week:(h.week-1)%16+1}))];}
function circuitStatus(week=8){const t=CIRCUIT_TARGETS[week];if(!t)return null;
 const hist=playerResults().filter(h=>h.season===1&&h.week>=5&&h.week<=week),qualityMet=hist.some(h=>h.stars>=t.quality),feature=hist.some(h=>D.SLOTS[h.slot]?.rank>=D.SLOTS.feature.rank);
 return {...t,week,played:hist.length,qualityMet,hasFeature:feature,met:hist.length>=t.required&&qualityMet&&(!t.feature||feature)};
}
function reviewCircuit(){if(S.season!==1||!CIRCUIT_TARGETS[S.week]||S.circuitReviews.some(r=>r.week===S.week))return;
 const r=circuitStatus(S.week);S.circuitReviews.push({...r});if(r.met)S.cash+=r.reward;
 msg({from:'Your regional backer',subject:`${r.title} review — ${r.met?'bonus earned':'target missed'}`,kind:'info',body:[
  `Required: ${r.required} matches from week 5 onward, at least one ${r.quality}-star performance${r.feature?', plus a featured/main-event booking':''}.`,
  `Delivered: ${r.played} matches. Match quality: ${r.qualityMet?'YES':'NO'}. Featured appearance: ${r.hasFeature?'YES':'NO'}.`,
  r.met?`${money(r.reward)} earned. The territory has noticed ${S.identity.stable}.`:'No milestone bonus. The next show is still an opportunity to recover.'
 ]});
}
/* ---------- the week turns ---------- */
function snapshot(w){
 w.trend=[...(w.trend||[]).filter(x=>x.a!==abs()),{a:abs(),ring:w.ring,mic:w.mic,psych:w.psych,safe:w.safe,heat:w.heat,morale:w.morale}].slice(-40);
}
function endWeek(){
 root.OfficeTagBookings?.reconcile(S);
 if(root.OfficeTagBookings?.pending(S).length)throw Error('Complete or cancel the signed tag matches before advancing the week.');
 const teamPractice=root.OfficeTagTeams?.practicePlans(S)||[];
 const trainingBefore=S.business.training;
 const lines=[];const pay=wages(),oh=overhead(),cw=coachWage();
 const mentorPlans=new Map(S.roster.map(w=>[w.id,root.OfficeBackstagePolitics?.mentorTraining(S,w,D.TRAINING[w.training]?.stat)||null]));
 const review={a:abs(),coachCost:cw,entries:[]};S.cash-=pay+oh+cw;lines.push(`Wages ${money(pay)}, overheads ${money(oh)}${cw?`, coach ${money(cw)}`:''}.`);if(S.rep>30){S.rep--;}
 for(const w of S.roster){
  const before={ring:w.ring,mic:w.mic,psych:w.psych,safe:w.safe,fatigue:w.fatigue,heat:w.heat,injury:w.injury||0};
  const plan=trainingWeekPlan(w,{mentor:mentorPlans.get(w.id)});
  const focus=w.training,intensityName=w.intensity,session=w.session||null,weeklyCost=plan.cost,lineStart=lines.length;
  const worked=plan.worked,isInjured=!!w.injury;
  if(plan.kind==='rest'){
   w.fatigue=plan.fatigue;if(!worked)w.morale=clamp(w.morale+2);
  }else if(plan.kind==='promo'){
   S.cash-=plan.cost;S.business.training+=plan.cost;const g=plan.heat;w.heat=clamp(w.heat+g);w.fatigue=plan.fatigue;
   const hot=Object.values(S.feuds).filter(f=>f.wid===w.id&&!f.closed).sort((a,b)=>b.heat-a.heat)[0];if(hot)hot.heat=clamp(hot.heat+6);
   lines.push(`${w.short} recorded a promo: −£40, heat +${g}${hot?', rivalry +6':''}.`);
  }else if(plan.kind==='skill'){
   const {stat,camp,risk,gain:gained,cost:spent}=plan;
   const intensity=INTENSITY[w.intensity||'light']||INTENSITY.light;
   S.cash-=spent;S.business.training+=spent;w.progress??={};w.progress[stat]=plan.progressBank;
   w[stat]=plan.skillAfter;w.fatigue=plan.fatigue;
   w.prep??={};w.prep[stat]=Math.min(4,(w.prep[stat]||0)+1+(camp?1:0));
   if(risk>0&&rand()<risk){w.injury=Math.max(w.injury||0,ri(1,3));w.injurySince=abs();lines.push(`${w.short} strained something in training. Out ${w.injury} week(s).`)}
   if(plan.mentor)lines.push(w.short+': psychology drills with '+plan.mentor+' (extra training progress).');
   if(spent||gained)lines.push(`${w.short}: ${camp?'residential camp':intensity.name.toLowerCase()} in ${D.TRAINING[focus].name.toLowerCase()}, ${money(spent)}; ${gained?`${stat} +${gained}`:'progress banked'}, fatigue ${w.fatigue}.`);if(w.program)w.program.gains+=gained;
  }
  runSession(w,worked,lines);
  if(w.program&&!isInjured){w.program.left--;if(w.program.left<=0){const old=w.program;w.prepHistory??=[];w.prepHistory.unshift({week:abs(),focus:old.focus,type:old.type,gains:old.gains});w.prepHistory=w.prepHistory.slice(0,8);w.program=null;w.intensity='light';w.training='rest';lines.push(`${w.short} completes ${old.total}-week development (${old.gains} skill points gained). Rest scheduled next week.`);}}
  if(isInjured&&w.injury && (w.injurySince??abs()-1)<abs()){w.injury--;if(!w.injury)lines.push(`${w.short} is fit again.`)}
  if(w.niggle>0){w.niggle--;if(!w.niggle){w.nigglePart=null;lines.push(`${w.short}’s knock has settled.`)}}
  if(w.relapse&&!w.injury){const r=w.relapse;w.relapse=null;w.wear??={};
   if(rand()<INJURY_SETBACK){w.injury=2;w.injurySince=abs();w.wear[r.part]=(w.wear[r.part]||0)+1;lines.push(`${w.short} has set back the ${r.part} injury on the return. Out 2 more weeks.`)}
   else lines.push(`${w.short} is cleared to wrestle again.`)}
  w.morale=clamp(w.morale+(w.morale<60?2:w.morale>75?-1:0)+(w.fatigue>70?-2:0));
  const delta={};for(const k of ['ring','mic','psych','safe','fatigue','heat'])if(w[k]!==before[k])delta[k]=w[k]-before[k];
  review.entries.push({id:w.id,name:w.name,focus,intensity:intensityName,session,cost:weeklyCost,worked,delta,
   injuryBefore:before.injury,injuryAfter:w.injury||0,notes:lines.slice(lineStart)});
 }
 root.OfficeTagTeams?.settlePractice(S,teamPractice,review,lines);
 resolvePromises();
 for(const fd of Object.values(S.feuds)){if(!fd.closed&&fd.last!==abs())fd.heat=clamp(fd.heat-7)}
 for(const p of S.promoters){if(p.blacklist>0)p.blacklist--;p.trust=clamp(p.trust+(p.trust<45?1:p.trust>65?-1:0))}
 if(S.season===1&&S.week===4&&!S.monthReview){
  const st=monthStatus();S.monthReview={...st,season:1,week:4};
  const grant=st.passed?450:0;S.cash+=grant;S.monthReview.best=Math.max(0,...playerResults().filter(h=>h.season===1&&h.week<=4).map(h=>h.stars));S.monthReview.business={...S.business};
  msg({from:'Your backer',subject:st.passed?'The first month — investment approved':'The first month — no investment',kind:'info',body:[
   `Three-star match: ${st.okMatch?'YES':'NO'}. Cash of at least £750: ${st.cash?'YES':'NO'}. Reputation 30: ${st.rep?'YES':'NO'}. One wrestler develops by two skill points: ${st.developed?'YES':'NO'}.`,
   st.passed?'You made the grade. £450 has been transferred to the stable.':`You didn't deliver the combination I asked for. No bonus this month. The campaign continues.`,
   `Best match: ${S.monthReview.best} stars. Coaching/promo spent: ${money(S.business.training)}. Net negotiated contract improvements: ${money(S.business.negotiated)}. Wrestler promises kept: ${S.business.kept}, broken: ${S.business.broken}.`,
   `Bank after review: ${money(S.cash)}.`]});
 }
 reviewCircuit();
 // v3.8 records for the graphs: kept short so saves stay small.
 const trained=S.business.training-trainingBefore;
 review.trainingCost=trained;
 S.trainingReviews=[...(S.trainingReviews||[]),review].slice(-12);
 S.books=[...(S.books||[]),{a:abs(),cash:S.cash,wages:pay,other:oh+cw+trained}].slice(-48);
 for(const w of S.roster)snapshot(w);
 S.focus=2;
 root.OfficeWorldV4?.developPersonnel(S,abs());
 root.OfficeWorldV4?.recoverPersonnel(S,abs());
 reviewCareerStatuses(S,abs());
 root.OfficeRingfax?.advanceFans(S);
 S.week++;
 if(S.week>16){seasonEnd();}
 deliverScoutReport();
 root.OfficeBackstagePolitics?.pruneMentors(S,abs());
 // Pre-signed bookings move onto the live card when their date arrives.
 const due=S.futureBookings.filter(c=>c.eventAbs===abs());S.futureBookings=S.futureBookings.filter(c=>c.eventAbs>abs());
 for(const c of due){const w=W(c.wid);if(!opponentReady(S,c.rid)){msg({from:'Your road agent',subject:'Opponent unavailable',kind:'info',body:[`${F(c.rid)?.name||'The opponent'} cannot work the scheduled match. The booking has been cancelled without a trust penalty.`]});continue;}if(!w||w.injury||inCamp(w)){const p=P(c.pid);if(p)p.trust=clamp(p.trust-4);msg({from:'Your road agent',subject:'Booking lost to unavailability',kind:'info',body:[`${w?.name||'A wrestler'} cannot fulfil the ${P(c.pid)?.name||'promoter'} booking this week. Trust −4. Plan around injuries and training commitments.`]});}else S.card.push(c)}
 // Optional Switch Edition safety net, after ordinary costs and objectives.
 // The regular game and existing standard careers never enter this branch.
 if(switchEdition&&S.switchDifficulty==='relaxed'&&S.cash<750){
  const support=750-S.cash;S.cash+=support;
  const entry=S.books.at(-1);if(entry)entry.switchSupport=support;
  lines.push(`Relaxed career support: ${money(support)}. Bank restored to ${money(S.cash)}.`);
 }
 if(S.cash<-500){S.over={reason:'bankrupt'};save();return}
 msg({from:'The accountant',subject:`Week ${S.week===1?16:S.week-1} accounts`,kind:'info',body:[...lines,`Balance: ${money(S.cash)}.`]});
 makeDilemmas();makeOffers();save();
}
function seasonEnd(){
 const g=goalList(),done=g.filter(x=>x.done).length,grant=S.rep*8+done*200;
 S.cash+=grant;
 msg({from:'The office',subject:`Season ${S.season} review`,kind:'info',body:[`${done} of 4 objectives met.`,...g.map(x=>(x.done?'✓ ':'✗ ')+x.text),`Sponsorship and bonuses: ${money(grant)}.`]});
 settleAnnualAwards(S,S.season);
 const aged=ageRoster();
 root.OfficeWorldV4?.agePersonnel(S,S.season);
 root.OfficeTerritory?.settleRetiredTitles(S);
 reviewHallOfFame(S,S.season*16+1);
 S.season++;S.week=1;S.goals={};
 root.OfficeAcademy?.intake(S,S.season);
 prepareCareerStatuses(S);
 startAwardSeason(S,S.season,true);
 msg({from:'The office',subject:`Season ${S.season} objectives`,kind:'info',body:[`This season, ${S.identity.stable} is expected to:`,...goalList().map(x=>'• '+x.text)]});
 return aged;
}
// Season-end ageing. Rumours come one season before a retirement, so the player gets warning.
// Player retirement uses the career RNG; the wider circuit uses independent seeded decisions.
function retireChance(age){return age>=38?Math.min(.6,(age-37)*.12):0}
// Career stage measures experience; standing measures current drawing power.
 // All state lives with the worker, not with the contract or static cast.
 const STANDING=['Lower card','Mid-card','Rising star','Star'];
 const careerWeek=s=>(s.season-1)*16+s.week;
 function careerStageOf(w,record){
  const years=Math.max(0,(w.age||record.debutAge)-record.debutAge);
  if(record.legend)return 'Legend';
  if(years>=12)return 'Veteran';
  if(years<2&&(w.age||0)<29)return 'Rookie';
  if(years<5&&(w.age||0)<31)return 'Prospect';
  return 'Established';
 }
 function legacyTier(stage,standing){
  if(stage==='Rookie'||stage==='Prospect')return stage;
  if(standing==='Star')return 'Star';
  if(stage==='Veteran'||stage==='Legend')return 'Veteran';
  return standing;
 }
 function statusLabel(w){
  return w?.careerStage&&w?.standing?[w.careerStage,w.standing].join(' · '):(w?.tier||'Circuit wrestler');
 }
 function statusWorkers(s){
  const ids=new Set([...s.roster.map(w=>w.id),...s.free.map(w=>w.id),
   ...Object.keys(s.worldV4?.contracts||{}).filter(id=>s.worldV4.contracts[id].owner!=='retired')]);
  return [...ids].map(id=>s.roster.find(w=>w.id===id)||personnel(s,id)).filter(Boolean);
 }
 function careerStatusPatch(w,record,standing){
  const careerStage=careerStageOf(w,record);
  return {careerStatus:record,careerStage,standing,tier:legacyTier(careerStage,standing)};
 }
 function prepareCareerStatuses(s){
  const now=careerWeek(s);
  for(const w of statusWorkers(s)){
   const base=D.findWrestler?.(w.id)||w,age=Number.isFinite(w.age)?w.age:base.age||30;
   const old=w.careerStatus;
   if(old?.v===1&&Number.isFinite(old.debutAge)&&STANDING.includes(w.standing)){
    const patch=careerStatusPatch(w,old,w.standing);
    if(w.careerStage!==patch.careerStage||w.tier!==patch.tier){
     if(w.careerStage&&w.careerStage!==patch.careerStage){
      const change={id:w.id,week:now,from:statusLabel(w),to:statusLabel(patch)};
      patch.careerStatus={...old,history:[...(old.history||[]),change].slice(-12)};
      milestoneStatus(s,w,patch,now);
     }
     updatePersonnel(s,w.id,patch);
    }
    continue;
   }
   const initial=base.tier||w.tier||(age>=35?'Veteran':(w.heat||0)>=65?'Star':age<=25?'Prospect':'Established');
   const prior=initial==='Rookie'?0:initial==='Prospect'?2:initial==='Veteran'?Math.max(12,(base.age||age)-21):Math.max(5,(base.age||age)-22);
   const debutAge=(base.age||age)-prior;
   const standing=initial==='Star'?'Star':initial==='Rookie'?'Lower card':'Mid-card';
   const record={v:1,debutAge,lastReview:now-1,matches:w.matches||0,starSum:w.starSum||0,idleWeeks:0,pending:null,streak:0,starWeeks:0,titleWins:0,legend:false,history:[]};
   // Old saves migrate using the years already aged since the authored profile.
   // Do not manufacture prior championship wins or historical promotions.
   updatePersonnel(s,w.id,careerStatusPatch({...w,age},record,standing));
  }
 }
 function reviewCareerStatuses(s,week){
  if(week%4!==0)return [];
  prepareCareerStatuses(s);
  const changes=[],titleLog=s.territory?.titleLog||[],cards=s.territory?.cards||{};
  // Read the promotion ladders once. A high slot alone is not enough to be a star.
  const prominence=new Map();
  for(const [pid,card] of Object.entries(cards)){
   for(const div of D.DIVISION_ORDER){
    const ranked=Object.entries(card).filter(([id])=>D.divisionOf(id)===div&&['player','ai','independent'].includes(s.worldV4?.contracts?.[id]?.owner))
     .sort((a,b)=>b[1].score-a[1].score||b[1].wins-a[1].wins||a[0].localeCompare(b[0]));
    for(const [i,[id,row]] of ranked.entries()){
     if(!row.matches)continue;
     const slot=i*12<2*ranked.length?2:i*12<5*ranked.length?1:0;
     prominence.set(id,Math.max(prominence.get(id)||0,slot));
    }
   }
  }
  for(const w of statusWorkers(s)){
   const old=w.careerStatus;if(!old||old.lastReview>=week)continue;
   const record={...old,history:[...(old.history||[])]};
   const elapsed=Math.min(4,week-old.lastReview),matches=Math.max(0,(w.matches||0)-old.matches),sum=Math.max(0,(w.starSum||0)-old.starSum);
   const form=matches?sum/matches:0,billing=prominence.get(w.id)||0;
   let heat=w.heat||0;
   record.idleWeeks=matches?0:old.idleWeeks+elapsed;
   record.titleWins=old.titleWins+titleLog.filter(t=>t.how==='match'&&t.to===w.id&&t.week>old.lastReview&&t.week<=week).length;
   const champion=Object.values(s.territory?.titles||{}).some(divs=>Object.values(divs).some(t=>t?.holder===w.id));
   // AI and independent talent need the same opportunity to build a following
   // as a managed wrestler. Use settled performance, not the booked winner.
   // Market inactivity gradually costs existing drawing power.
   const offRoster=!s.roster.some(x=>x.id===w.id);
   if(offRoster){
    const momentum=matches?Math.round((form-2.5)*3)+(billing===2?2:billing===1?1:0)+(champion?1:0):
     record.idleWeeks>=8?-3:0;
    heat=clamp(heat+Math.max(-4,Math.min(5,momentum)));
   }
   const agePressure=Math.max(0,Math.min(12,((w.age||30)-38)*1.5));
   const draw=heat+Math.max(-12,Math.min(16,(form-2.5)*12))+billing*6+(champion?8:0)-agePressure;
   let target=draw>=78&&matches>=2&&form>=2.85&&(billing===2||champion)?3:
    draw>=59&&matches>=1&&form>=2.55&&(billing>=1||champion)?2:
    heat>=32&&(matches>0||record.idleWeeks<8)?1:0;
   // A star can weather a short injury or bad month; sustained weak form or
   // inactivity costs standing. Strong experienced workers can earn it back.
   if(w.standing==='Star'&&draw>=68&&matches>=1&&form>=2.65&&(billing>=1||champion))target=3;
   if(record.idleWeeks>=8)target=Math.min(target,1);
   const current=Math.max(0,STANDING.indexOf(w.standing));
   const direction=Math.sign(target-current);
   record.pending=direction||null;
   record.streak=!direction?0:old.pending===direction?old.streak+1:1;
   let standing=w.standing;
   if(record.streak>=2){
    standing=STANDING[current+Math.sign(target-current)];record.streak=0;record.pending=null;
   }
   if(standing==='Star'&&matches>0&&form>=2.65)record.starWeeks+=elapsed;
   if(record.starWeeks>=48&&record.titleWins>=3&&careerStageOf(w,record)==='Veteran')record.legend=true;
   record.matches=w.matches||0;record.starSum=w.starSum||0;record.lastReview=week;
   const patch=careerStatusPatch(w,record,standing);
   if(patch.careerStage!==w.careerStage||standing!==w.standing){
    const change={id:w.id,week,from:statusLabel(w),to:statusLabel(patch)};
    record.history=[...record.history,change].slice(-12);changes.push(change);
    milestoneStatus(s,w,patch,week);
   }
   updatePersonnel(s,w.id,{...patch,...(offRoster?{heat}:{})});
  }
  if(s===S){
   const own=changes.filter(c=>s.roster.some(w=>w.id===c.id));
   if(own.length)msg({from:'Your road agent',subject:'Career standing review',kind:'info',body:own.map(c=>W(c.id).name+': '+c.from+' → '+c.to+'.')});
  }
  return changes;
 }
 function ageWorker(w){
 w.age=(w.age??30)+1;
 w.ceiling??=clamp(Math.max(w.ring,w.mic,w.psych)+12,0,95);
 if(w.age<=25){
  const gain=Math.max(0,Math.ceil((w.ceiling-w.ring)*.3));
  w.ring=clamp(w.ring+gain);
  w.mic=clamp(Math.min(w.mic+1,Math.max(w.mic,w.ceiling)));
  w.psych=clamp(Math.min(w.psych+1,Math.max(w.psych,w.ceiling)));
 }
 if(w.age>=34)w.psych=clamp(w.psych+1);
 if(w.age>=35)w.ring=clamp(w.ring-(w.age>=37?2:1));
 return w;
}
function ageRoster(){
 const retired=[];
 // 1. Wrestlers rumoured last season retire now, 70% of the time. Otherwise they stay another year.
 for(const w of [...S.roster]){
  if(!w.retireWarned)continue;
  w.retireWarned=false;
  if(rand()<.7){retired.push(w);continue}
  msg({from:'Ringfax',subject:`${w.short} is staying on`,kind:'info',body:[`${w.name} has said the retirement talk was premature. They will keep wrestling for now.`]});
 }
 for(const w of retired){
  reconcileOwnership(w.id,{outgoing:true,reason:`${w.name} retired`});
  S.roster=S.roster.filter(x=>x.id!==w.id);
  root.OfficeWorldV4?.markRetired(S,w,abs());
  msg({from:'The office',subject:`${w.name} has retired`,kind:'info',body:[`${w.name} (${w.age}) has left the roster. Any bookings for them were cancelled.`]});
 }
 // 2. Everyone left gets a year older: rookies grow towards a hidden ceiling, mid-30s trade ring for psychology, veterans decline.
 for(const w of S.roster)ageWorker(w);
 // 3. Veterans over 38 may be rumoured to retire next season. The rumour is the advance signal.
 for(const w of S.roster){
  const p=retireChance(w.age);
  if(!p||w.retireWarned||rand()>=p)continue;
  w.retireWarned=true;
  msg({from:'Ringfax',subject:`Retirement whispers: ${w.short}`,kind:'info',body:[`Sources say ${w.name} is considering hanging up the boots. Expect an announcement at the end of next season.`]});
 }
 return {retired:retired.map(w=>w.id)};
}
// Read-only office briefing: offers are alternatives, not guaranteed additive income.
function offerCandidates(o){
 if(!o||!P(o.pid)||o.expiresAbs<abs()||o.eventAbs<abs())return [];
 // A tag offer is for the team it was made for, while both partners can work the date.
 if(isTagOffer(o))return root.OfficeTagBookings?.candidates(S,o)||[];
 const dates=o.programme?.beats?.length?o.programme.beats:[{at:o.eventAbs,rid:o.rid,title:o.title}];
 return S.roster.filter(w=>(!o.wid||o.wid===w.id)&&(!o.talk?.wid||o.talk.wid===w.id)&&(!o.programme?.wid||o.programme.wid===w.id)&&
  dates.every(b=>D.divisionOf(w)===D.divisionOf(b.rid)&&availableAt(w,b.at)&&opponentReady(S,b.rid,b.at)&&!bookingConflict(w.id,b.rid,b.at)&&
   (!b.title||root.OfficeTerritory.titleValid(S,S.territory,{...b,pid:o.pid,rid:b.rid,title:b.title},w.id))));
}
function officeBrief(){
 const now=abs(),today=[],deadline=[];
 for(const o of S.offers){
  const candidates=offerCandidates(o);if(!candidates.length)continue;
  const row={id:o.id,wids:candidates.map(w=>w.id)};
  if(o.eventAbs===now||o.programme?.beats?.some(b=>b.at===now))today.push(row);
  else if(o.expiresAbs===now)deadline.push(row);
 }
 const income=S.card.filter(c=>c.eventAbs===now).reduce((n,c)=>n+c.purse,0)+(root.OfficeTagBookings?.pending(S)||[]).reduce((n,c)=>n+c.purse,0),cost=wages()+overhead()+trainingBill();
 return {today,deadline,unbooked:[...new Set(today.flatMap(o=>o.wids))],income,cost,after:S.cash+income-cost};
}
function projected(){return S.card.reduce((t,c)=>t+c.purse,0)+(root.OfficeTagBookings?.pending(S)||[]).reduce((n,c)=>n+c.purse,0)-wages()-overhead()-trainingBill()}

// Match settlement stages are declared in their historical inner-to-outer
// order. Registration no longer makes the chain depend on script order.
// Factories receive the previous stage so existing pre/post logic, argument
// substitution, return values and early exits can be preserved exactly.
const RESULT_STAGE_ORDER=Object.freeze([
 'territory','story','memory','agents-room','relationships','rivalry','ambitions',
 'programmes','disqualify','stipulations','mouthpiece','programme-arcs','negotiation-career'
]);
const resultStageFactories=new Map();
let resultPipeline=applyResult;
function registerResultStage(id,factory){
 if(!RESULT_STAGE_ORDER.includes(id)||typeof factory!=='function'||resultStageFactories.has(id))
  throw new Error('Invalid or duplicate match settlement stage: '+id);
 // Publish a new pipeline only if every registered factory returns a function.
 // A broken registration must not poison the previously valid pipeline.
 const pending=new Map(resultStageFactories);
 pending.set(id,factory);
 const pipeline=RESULT_STAGE_ORDER.reduce((next,key)=>{
  const registered=pending.get(key);
  if(!registered)return next;
  const handler=registered(next);
  if(typeof handler!=='function')throw new Error('Invalid match settlement handler: '+key);
  return handler;
 },applyResult);
 resultStageFactories.set(id,factory);
 resultPipeline=pipeline;
}
function resultStageOrder(){return RESULT_STAGE_ORDER.filter(id=>resultStageFactories.has(id));}
function applyRegisteredResult(c,fin){
 const missing=RESULT_STAGE_ORDER.filter(id=>!resultStageFactories.has(id));
 if(missing.length)throw new Error('Incomplete match settlement pipeline: '+missing.join(', '));
 return resultPipeline.apply(this,arguments);
}
root.OfficeGame={wageReviewAvailable,isWageRequest,closeWageRequest,get S(){return S},set S(x){S=hydrate(x)},prepareCareerStatuses,reviewCareerStatuses,statusLabel,prepareCareerLedger,careerRecord,recordCareerBout,prepareTitleHistory,recordTitleHistory,titleLineage,wrestlerReigns,prepareCareerMilestones,addCareerMilestone,careerMilestones,prepareCareerTimeline,recordOwnershipSpell,wrestlerTimeline,prepareAnnualAwards,settleAnnualAwards,annualAwards,AWARD_NAMES,prepareHallOfFame,reviewHallOfFame,hallOfFame,HALL_CRITERIA,allTimeRecords,careerCommentary,rand,matchPreparation,defaultPlan,isTag,isTagOffer,participantsOf,sideMembers,historyOwnMember,ownMatchHistory,msg,msgFor,fresh,normaliseIdentity,suggestIdentity,IDENTITY_ARCHIVE,setIdentity,load,save,saveStatus,atomicSettlement,reportError,systemErrors,resultRecorded,importCareer,recoverNight,hasSave,wipe,sign,signingForecast,signingRecommendations,recruitStrengths,weeklyBudget,release,setTraining,setIntensity,setSession,sessionOptions,sessionTip,trainingForecast,trainingAdvice,trainingReview,rehearsed,micLevel,MIC_STYLES,SESSION_CAP,startProgram,cancelProgram,COACHES,hireCoach,fireCoach,coachWage,checkIn,INTENSITY,trainingCost,trainingBill,monthStatus,circuitStatus,CIRCUIT_TARGETS,meeting,talkMove,makeOffers,reconcileCircuitOffers,purse,book,unbook,applyResult:applyRegisteredResult,registerResultStage,resultStageOrder,answer,pending,endWeek,goalList,W,F,P,negotiatingParty,feud,leave,available,availableAt,bookingConflict,reconcileOwnership,inCamp,booked,bookedAt,wages,OVERHEAD,money,projected,overhead,abs,eligible,clamp,ageRoster,retireChance,scoutBand,scoutingDesk,assignScout,personalRecord,personnel,updatePersonnel,tagWorkloadMinutes,matchFatigue,trainingWeekPlan,ageWorker,opponentReady,offerCandidates,officeBrief,REHEARSAL_WEEKS};
})(typeof window!=='undefined'?window:globalThis);
