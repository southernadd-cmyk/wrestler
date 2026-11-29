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
 function archive(s,t,reason){
  if(!current(t))return;
  t.status='split';t.endedAt=at(s);t.reason=reason;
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
  if(t.status!=='paused'){t.status='paused';note(s,t,'paused','The partnership was put on hold. Both members remain registered.');}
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
 root.OfficeTagTeams={version:1,state,reconcile,teamOf,list,get,create,rename,pause,resume,split,stableOf};
})(typeof window!=='undefined'?window:globalThis);
