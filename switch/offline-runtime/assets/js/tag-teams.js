/* Tag teams TT1: persistent partnerships. Match bookings and psychology follow in later stages. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const current=t=>t.status==='active'||t.status==='paused';
 const at=s=>(s.season-1)*16+s.week;
 const pair=ids=>ids.slice().sort().join('|');
 const nameOf=(s,id)=>(s.roster||[]).find(w=>w.id===id)||root.OfficeData?.findWrestler?.(id);
 function stableOf(s,id){
  const c=s.worldV4?.contracts?.[id];
  if(s.worldV4?.contracts&&!c)return null;
  if(c)return c.owner==='player'&&(s.roster||[]).some(w=>w.id===id)?'player':
   c.owner==='ai'&&(s.territory?.teams||[]).some(t=>t.id===c.agencyId&&t.roster.includes(id))?c.agencyId:null;
  if((s.roster||[]).some(w=>w.id===id))return 'player';
  return (s.territory?.teams||[]).find(t=>t.roster.includes(id))?.id||null;
 }
 function state(s){
  if(!s)throw Error('Start or load a career first.');
  if(s.tagTeams==null)s.tagTeams={version:1,nextId:1,teams:[]};
  const v=s.tagTeams;
  if(v.version!==1||!Array.isArray(v.teams))throw Error('Unsupported tag-team save.');
  const ids=new Set(),members=new Set();
  for(const t of v.teams){
   if(!t||typeof t.id!=='string'||ids.has(t.id)||!Array.isArray(t.members)||t.members.length!==2||
    t.members.some(id=>typeof id!=='string'||!id)||t.members[0]===t.members[1]||
    !['active','paused','split'].includes(t.status)||typeof t.owner!=='string'||
    typeof t.name!=='string'||!Array.isArray(t.history)||!Array.isArray(t.spells))
     throw Error('Invalid tag-team record.');
   ids.add(t.id);
   if(current(t))for(const id of t.members){
    if(members.has(id))throw Error('A wrestler belongs to more than one tag team.');
    members.add(id);
   }
  }
  const highest=v.teams.reduce((n,t)=>Math.max(n,/^tt-\d+$/.test(t.id)?Number(t.id.slice(3)):0),0);
  v.nextId=Math.max(Number.isSafeInteger(v.nextId)&&v.nextId>0?v.nextId:1,highest+1);
  return v;
 }
 function note(s,t,kind,text){t.history.push({at:at(s),kind,text});}
 // Team drills use BOTH existing Dennis session slots, not a second
 // training economy. No practice can be completed by one partner alone.
 const DRILLS={timing:{name:'Tag timing and handovers',hint:'Chemistry +2 (up to 70); fatigue +3 each.',chemistry:2,trust:0,fatigue:3},trust:{name:'Communication and safe saves',hint:'Trust +2 each (up to 75); fatigue +1 each.',chemistry:0,trust:2,fatigue:1}};
 const drillSession=w=>typeof w?.session==='string'&&w.session.startsWith('tag:');
 function practiceStatus(s,t){
  const members=t.members.map(id=>s.roster.find(w=>w.id===id));
  const chosen=members.every(w=>drillSession(w)&&w.session===members[0].session)?members[0].session.slice(4):null;
  const reasons=[];
  if(t.owner!=='player'||t.status!=='active'||members.some(w=>!w))reasons.push('Both partners must be active in your stable.');
  for(const w of members.filter(Boolean)){
   if(w.injury)reasons.push(w.name+' is injured.');
   if(w.program?.type==='camp')reasons.push(w.name+' is away at camp.');
   if(w.fatigue>=60)reasons.push(w.name+' needs recovery.');
   if(w.session&&!drillSession(w))reasons.push(w.name+' already has a Dennis session.');
  }
  if(s.roster.some(w=>!t.members.includes(w.id)&&w.session))reasons.push('Both Dennis session slots must be free.');
  if(s.tagBookings?.active&&s.tagBookings.fixtures.some(c=>c.id===s.tagBookings.active.cid&&c.a===t.id))reasons.push('Finish the current match first.');
  return {chosen:DRILLS[chosen]?chosen:null,reasons,members:members.filter(Boolean).map(w=>({id:w.id,name:w.name,fatigue:w.fatigue,session:w.session||null})),last:t.practiceLog?.at(-1)||null};
 }
 function clearPractice(s,t){for(const w of s.roster.filter(w=>t.members.includes(w.id)&&drillSession(w)))w.session=null;}
 function cancelPracticeFor(s,id){const t=s.tagTeams?.teams.find(t=>current(t)&&t.members.includes(id));if(t)clearPractice(s,t);}
 function setPractice(s,id,key){
  const t=s.tagTeams?.teams.find(t=>t.id===id&&t.owner==='player'&&current(t));if(!t)return {error:'Team not available.'};
  if(key==='none'){clearPractice(s,t);return {team:t};}
  if(!DRILLS[key])return {error:'Unknown team drill.'};
  const p=practiceStatus(s,t);if(p.reasons.length)return {error:p.reasons.join(' ')};
  for(const w of s.roster.filter(w=>t.members.includes(w.id)))w.session='tag:'+key;
  return {team:t};
 }
 function practicePlans(s){return (s.tagTeams?.teams||[]).filter(t=>t.owner==='player'&&current(t)).flatMap(t=>{const p=practiceStatus(s,t);return p.chosen?[{id:t.id,key:p.chosen,reasons:p.reasons}]:[];});}
 function settlePractice(s,plans,review,lines){
  for(const p of plans){
   const t=s.tagTeams?.teams.find(t=>t.id===p.id),d=DRILLS[p.key];if(!t||!d)continue;
   if(t.practiceLog?.some(q=>q.week===review.a))continue;
   const status=practiceStatus(s,t),reasons=[...new Set([...p.reasons,...status.reasons])];
   if(status.chosen!==p.key)reasons.push('The paired session is no longer assigned.');
   const receipt={week:review.a,team:t.name,key:p.key,name:d.name,status:reasons.length?'skipped':'completed',reason:reasons.join(' '),chemistry:0,trust:{},fatigue:{}};
   if(!reasons.length){
    rel(t);const trust=Object.fromEntries(t.members.map(id=>[id,Math.max(0,Math.min(d.trust,75-t.trust[id]))]));
    const moved=relate(s,t,{chemistry:Math.max(0,Math.min(d.chemistry,70-t.chemistry)),trust},d.name+' with Dennis.','practice:'+review.a)||{};
    receipt.chemistry=moved.chemistry||0;receipt.trust=moved.trust||{};
    for(const w of s.roster.filter(w=>t.members.includes(w.id))){
     const old=w.fatigue;w.fatigue=clamp(old+d.fatigue);receipt.fatigue[w.id]=w.fatigue-old;
     const entry=review.entries.find(e=>e.id===w.id);if(entry){entry.delta.fatigue=(entry.delta.fatigue||0)+receipt.fatigue[w.id];entry.notes.push(d.name+' completed with partner.');}
    }
   }
   clearPractice(s,t);t.practiceLog=[...(t.practiceLog||[]),receipt].slice(-12);(review.teamPractice??=[]).push(receipt);
   lines.push(t.name+': '+d.name+' '+receipt.status+(receipt.reason?' — '+receipt.reason:'.'));
  }
 }
 function archive(s,t,reason){
  if(!current(t))return;
  clearPractice(s,t);t.status='split';t.endedAt=at(s);t.reason=reason;
  const spell=t.spells.at(-1);if(spell)spell.endedAt=at(s);
  note(s,t,'split',reason);
 }
 function reconcile(s){
  if(!s)return null;
  const v=state(s);
  for(const t of v.teams.filter(current)){
   if(!t.members.every(id=>stableOf(s,id)===t.owner))
    archive(s,t,'The partnership ended because a member left the stable.');
  }
  return v;
 }
 function teamOf(s,id){return reconcile(s).teams.find(t=>current(t)&&t.members.includes(id))||null;}
 function list(s,owner='player',includePast=false){
  return reconcile(s).teams.filter(t=>t.owner===owner&&(includePast||current(t)));
 }
 function get(s,id){return reconcile(s).teams.find(t=>t.id===id)||null;}
 function cleanName(value){
  if(typeof value!=='string')return '';
  return value.replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,42);
 }
 function create(s,a,b,value='',owner='player'){
  const v=reconcile(s);
  if(!a||!b||a===b)return {error:'Choose two different wrestlers.'};
  if(stableOf(s,a)!==owner||stableOf(s,b)!==owner)return {error:'Both wrestlers must belong to this stable.'};
  if(teamOf(s,a)||teamOf(s,b))return {error:'A wrestler already belongs to a tag team. Paused teams still count.'};
  const label=cleanName(value)||cleanName((nameOf(s,a)?.short||a)+' & '+(nameOf(s,b)?.short||b));
  let t=v.teams.find(t=>t.owner===owner&&t.status==='split'&&pair(t.members)===pair([a,b]));
  if(t){
   t.status='active';t.name=label;delete t.endedAt;delete t.reason;
   t.spells.push({startedAt:at(s)});note(s,t,'reunion','The same partners reunited. Their previous history is retained.');
  }else{
   t={id:'tt-'+v.nextId++,name:label,owner,members:[a,b],formedAt:at(s),status:'active',
    chemistry:null,trust:{[a]:null,[b]:null},record:{matches:0,wins:0},
    spells:[{startedAt:at(s)}],history:[]};
   note(s,t,'formed','The partnership was formed.');v.teams.push(t);
  }
  return {team:t};
 }
 // ---- Phase F: the partnership itself ----
 // Chemistry: how well the two work together in the ring. Trust, each way: how much each
 // partner trusts the other (trust[id] is id's trust in their partner). Commitment, each:
 // how much each still wants the team. All 0 to 100, each change moved by something that
 // happened, applied once per cause, with its reason kept.
 const clamp=n=>Math.max(0,Math.min(100,Math.round(n)));
 function rel(t){
  if(!t)return null;
  if(!Number.isFinite(t.chemistry))t.chemistry=clamp(35+Math.min(25,(t.record?.matches||0)*2));
  if(!t.trust||typeof t.trust!=='object')t.trust={};
  if(!t.commitment||typeof t.commitment!=='object')t.commitment={};
  for(const id of t.members){if(!Number.isFinite(t.trust[id]))t.trust[id]=60;if(!Number.isFinite(t.commitment[id]))t.commitment[id]=65;}
  if(!Array.isArray(t.reasons))t.reasons=[];
  return t;
 }
 // Read-only portrait of a partnership, from the existing career state. A
 // wrestler's own trust/commitment determine their response, not their mate's.
 // Keep the underlying measures separate: long service is not automatic loyalty.
 function portrait(s,teamId,member){
  const t=s?.tagTeams?.teams?.find(t=>t.id===teamId);
  if(!t||!t.members.includes(member))return null;
  const mate=t.members.find(id=>id!==member),number=(v,d)=>Number.isFinite(v)?v:d;
  const matches=Math.max(0,number(t.record?.matches,0)),chemistry=number(t.chemistry,clamp(35+Math.min(25,matches*2)));
  const trust=number(t.trust?.[member],60),otherTrust=number(t.trust?.[mate],60);
  const commitment=number(t.commitment?.[member],65),otherCommitment=number(t.commitment?.[mate],65);
  const bond=number(s.bonds?.pairs?.[pair([member,mate])]?.score,0);
  const grievance=t.grievance?.member===member&&['open','crisis'].includes(t.grievance.status)?t.grievance.status:null;
  const reunited=(t.spells?.length||0)>1;
  const mode=grievance==='crisis'||trust<30||commitment<25||bond<=-20?'strained':
   grievance==='open'||trust<45||commitment<45||trust-otherTrust<-25||commitment-otherCommitment<-25?'uneasy':
   reunited&&matches>=1?'reunited':
   matches>=8&&chemistry>=65&&trust>=65&&commitment>=65?'established':
   matches<3?'new':'settled';
  return {mode,member,mate,matches,chemistry,trust,otherTrust,commitment,otherCommitment,bond,reunited,grievance};
 }
 function relate(s,t,change,text,source){
  if(!t||!change)return null;rel(t);
  if(source){t.relSeen??=[];if(t.relSeen.includes(source))return null;t.relSeen.push(source);t.relSeen=t.relSeen.slice(-80);}
  const moved={};
  if(change.chemistry){const b=t.chemistry;t.chemistry=clamp(b+change.chemistry);if(t.chemistry!==b)moved.chemistry=t.chemistry-b;}
  for(const key of ['trust','commitment'])for(const [id,d] of Object.entries(change[key]||{})){
   if(!t.members.includes(id)||!d)continue;const b=t[key][id];t[key][id]=clamp(b+d);
   if(t[key][id]!==b)(moved[key]??={})[id]=t[key][id]-b;
  }
  if(text&&Object.keys(moved).length){t.reasons.unshift({at:at(s),text,moved});t.reasons=t.reasons.slice(0,12);}
  return moved;
 }
 // One success per distinct settled bout, regardless of how many times
 // the same combination landed that night. Reunions keep the repertoire.
 function learnTandems(s,t,bout,events){
  if(!t||!bout||!root.OfficeTagMatch)return null;
  const members=t.members.map(id=>root.OfficeTagCircuit?.worker(s,id)).filter(Boolean);
  if(members.length!==2)return null;
  const options=root.OfficeTagMatch.tandemOptions(members);
  const landed=new Set((events||[]).filter(e=>e.id==='double_team'&&
   Array.isArray(e.by)&&e.by.length===2&&e.by.every(id=>t.members.includes(id))&&new Set(e.by).size===2&&
   e.refereeWarned&&options.some(o=>o.key===e.moveKey&&o.move===e.move)).map(e=>e.moveKey));
  if(!landed.size)return null;
  const old=t.tandems||{moves:{},bouts:[],signature:null};
  if(old.bouts.includes(bout))return null;
  t.tandems=old;old.bouts.push(bout);
  // The career settlement is exactly-once; keep a short replay guard as well.
  old.bouts=old.bouts.slice(-80);
  for(const key of landed)old.moves[key]=(old.moves[key]||0)+1;
  if(!old.signature){
   const chemistry=Number.isFinite(t.chemistry)?t.chemistry:35;
   const best=options.filter(o=>(old.moves[o.key]||0)>=3).sort((a,b)=>old.moves[b.key]-old.moves[a.key]||a.key.localeCompare(b.key))[0];
   if(best&&chemistry>=45){
    old.signature=best.key;
    note(s,t,'signature',t.name+' have established '+best.move+' as their trademark.');
    return best.move;
   }
  }
  return null;
 }
 function owned(s,id,owner){const team=get(s,id);return team&&current(team)&&team.owner===owner?team:null;}
 function rename(s,id,value,owner='player'){
  const t=owned(s,id,owner),label=cleanName(value);
  if(!t)return {error:'This team is no longer available.'};
  if(!label)return {error:'Give the team a name.'};
  if(t.name!==label){const old=t.name;t.name=label;note(s,t,'renamed',old+' became '+label+'.');}
  return {team:t};
 }
 function pause(s,id,owner='player'){
  const t=owned(s,id,owner);if(!t)return {error:'This team is no longer available.'};
  const error=root.OfficeTagBookings?.mutationError(s,id);if(error)return {error};
  if(t.status!=='paused'){clearPractice(s,t);t.status='paused';note(s,t,'paused','The partnership was put on hold. Both members remain registered.');}
  return {team:t};
 }
 function resume(s,id,owner='player'){
  const t=owned(s,id,owner);if(!t)return {error:'This team is no longer available.'};
  if(t.status!=='active'){t.status='active';note(s,t,'resumed','The partnership resumed.');}
  return {team:t};
 }
 function split(s,id,owner='player'){
  const t=owned(s,id,owner);if(!t)return {error:'This team is no longer available.'};
  const error=root.OfficeTagBookings?.mutationError(s,id);if(error)return {error};
  archive(s,t,'The manager ended the partnership.');return {team:t};
 }
 root.OfficeTagTeams={version:1,state,reconcile,teamOf,list,get,create,rename,pause,resume,split,stableOf,rel,relate,portrait,learnTandems,DRILLS,practiceStatus,setPractice,cancelPracticeFor,practicePlans,settlePractice};
})(typeof window!=='undefined'?window:globalThis);
