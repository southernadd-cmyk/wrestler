'use strict';
// QA1 D4: when a wrestler objects to a called move and the player answers
// "Keep ..." (paying the wrestler's mood), that call is the player's decision.
// A later finish change ("Revise the objectives" -> new finish) may replace
// calls that no longer fit, but must not silently drop a kept call that is
// still one of the legal moves listed for its objective.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {core,promoBanks}=require('./_source.cjs');const root={addEventListener(){}};
vm.runInNewContext(core,{window:root,Date,Math,JSON,console});
const {OfficeData:D,OfficeRoom:R,OfficePromoIdentity:I,OfficeSheets:S}=root;
let rooms=0,checked=0,refitted=0;const kept={structure_objection:0,structure_huddle:0};
for(const structure of S.STRUCTURES.catalogue())for(const lead of ['w','f'])for(const plan of ['story','technical','brawl','spots','safe'])for(const finish of ['win_clean','lose_clean','win_dirty','lose_dirty']){
 // Every third wrestler is worn down, so risky calls draw the safety objection.
 const base=D.ALL[(rooms*5)%D.ALL.length],w=rooms%3===0?{...base,fatigue:60}:base,peers=D.ALL.filter(x=>x.id!==base.id&&D.divisionOf(x)===D.divisionOf(base)),f=peers[rooms%peers.length],p=D.PROMOS[rooms%D.PROMOS.length];
 const c={id:'qa1-d4-'+rooms++,wid:w.id,rid:f.id,pid:p.id,slot:'mid',finish,minutes:12,eventAbs:40,feudHeat:0,purse:300};
 const st=R.begin(c,w,f,p,{structure:{id:structure.id,lead},structurePlanning:true,planningCareer:{},planningInitiative:true,planningProposal:true,planningDialogue:true,planningBanks:promoBanks(I.bankId(base),I.bankId(f))});
 R.act(st,'plan_'+plan);
 // Both the safety objection and the structure huddle offer a "keep" answer.
 st.queue=['structure_objection','structure_huddle'];st.at=0;R.act(st,'board_ok');
 let slot=null,label=null;
 for(let n=0;n<20&&st.stage!=='review';n++){
  const sit=st.queue[st.at],opts=R.options(st),keep=!slot&&st.stage==='scene'&&opts.find(o=>o.id==='keep');
  if(keep){
   slot=sit==='structure_objection'?st.structureObjection?.id:st.structureTalk?.objective;
   label=st.structureBoard?.[slot]?.label;
   assert.ok(slot&&label,'the kept call is on the board '+c.id+' '+sit);
   R.act(st,'keep');kept[sit]++;continue;
  }
  R.act(st,opts[0].id);
 }
 if(!slot)continue;
 assert.equal(st.stage,'review',c.id+' reaches review');
 R.act(st,'review_edit');
 assert.equal(st.stage,'board',c.id+' back at the board');
 for(const route of R.options(st).filter(o=>/^route_/.test(o.id)&&o.id!=='route_'+st.board.finish?.route)){
  const save=JSON.stringify(st);
  R.act(st,route.id);
  const view=R.boardView(st).find(v=>v.slot===slot);
  if(view?.cards.some(k=>k.label===label)){
   assert.equal(st.structureBoard[slot]?.label,label,'kept call "'+label+'" for '+slot+' was replaced after the finish changed to "'+route.label+'" in '+c.id+' '+structure.id+'/'+lead+'/'+plan+'/'+finish);
   checked++;
  }else refitted++;
  for(const k of Object.keys(st))delete st[k];Object.assign(st,JSON.parse(save));
 }
}
assert.ok(kept.structure_objection>=5&&kept.structure_huddle>=20,'both keep paths exercised '+JSON.stringify(kept)+' across '+rooms+' rooms');
assert.ok(checked>=20,'kept calls checked after a finish change: '+checked);
console.log('PASS QA1 D4: kept calls survive finish changes ('+JSON.stringify(kept)+' kept, '+checked+' still-legal checks, '+refitted+' legitimately refitted, '+rooms+' rooms).');
