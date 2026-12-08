'use strict';
// QA1 D2: the four called moves shown on "Finish & spots" are the ones the
// player agrees. Opening the backstage structure objection scene must not
// silently re-pick every suggestion (it used structureSeed with refresh, which
// also excludes each slot's own current move, so all four always changed).
const assert=require('node:assert/strict'),vm=require('node:vm');
const {core,promoBanks}=require('./_source.cjs');const root={addEventListener(){}};
vm.runInNewContext(core,{window:root,Date,Math,JSON,console});
const {OfficeData:D,OfficeRoom:R,OfficePromoIdentity:I,OfficeSheets:S}=root;
const labels=st=>JSON.stringify(Object.fromEntries(Object.entries(st.structureBoard||{}).map(([k,v])=>[k,v.action||null])));
let rooms=0,checked=0,finishChanged=0;
for(const structure of S.STRUCTURES.catalogue())for(const lead of ['w','f'])for(const plan of ['story','technical','brawl','spots','safe'])for(const finish of ['win_clean','lose_clean','win_dirty']){
 const w=D.ALL[(rooms*7)%D.ALL.length],f=D.ALL.find(x=>x.id!==w.id&&D.divisionOf(x)===D.divisionOf(w)),p=D.PROMOS[rooms%D.PROMOS.length];
 const c={id:'qa1-d2-'+rooms++,wid:w.id,rid:f.id,pid:p.id,slot:'mid',finish,minutes:8,eventAbs:40,feudHeat:0,purse:300};
 const opts={structure:{id:structure.id,lead},structurePlanning:true,planningCareer:{},planningInitiative:true,planningProposal:true,planningDialogue:true,planningBanks:promoBanks(I.bankId(w),I.bankId(f))};
 const st=R.begin(c,w,f,p,opts);
 R.act(st,'plan_'+plan);
 // Exercise the finish change as well: Dennis may revise his pencil marks then.
 const route=R.options(st).find(o=>/^route_/.test(o.id)&&o.id!=='route_'+st.board.finish?.route);
 if(route){R.act(st,route.id);finishChanged++;}
 const shown=labels(st);
 st.queue=['structure_objection','structure_huddle'];st.at=0;
 R.act(st,'board_ok');
 const issue=st.structureObjection||st.structureTalk?.objection;
 // A genuinely prohibited/unsafe call may be raised by the objection itself;
 // only calls the scene did not object to must survive unchanged.
 const flagged=new Set((st.structureObjections||[]).map(o=>o.objective||o.id));
 const now=JSON.parse(labels(st)),before=JSON.parse(shown);
 for(const k of Object.keys(before)){
  if(flagged.has(k)||issue?.objective===k)continue;
  assert.equal(now[k],before[k],'agreed call for '+k+' changed after "Agree finish and spots" in '+c.id+' '+structure.id+'/'+lead+'/'+plan+'/'+finish+': '+shown+' -> '+labels(st));
  checked++;
 }
}
assert.ok(rooms>=100&&checked>=rooms*3,'meaningful coverage '+rooms+' rooms, '+checked+' calls');
assert.ok(finishChanged>rooms/2,'finish change path exercised '+finishChanged);
console.log('PASS planning agreed calls: '+checked+' agreed calls kept across '+rooms+' rooms ('+finishChanged+' with a finish change).');
