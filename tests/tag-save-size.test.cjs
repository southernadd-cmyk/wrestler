'use strict';
// A tag match's commentary and tape are stored once. The archived match report
// (tagBookings.results[].analysis) keeps the commentary; the shared history entry
// and the archive do not repeat it; the public circuit archive keeps the full tape
// only for the week of the match, then only the witnessed evidence later systems read.
// Older saves shrink on their next save without losing anything the screens show.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const {root:r}=engine(43,null,{features:{tagTeams:true}});
const {OfficeGame:G,OfficeTagBookings:B,OfficeTagMatch:E,OfficeTagCircuit:C,OfficeTagTeams:TT}=r;
const EVIDENCE=new Set(['tag_refused','tag_contact','double_team','illegal_interference','cheap_shot']);
const size=x=>JSON.stringify(x).length;
G.fresh();const s=G.S;s.cash=99999;
assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
const team=TT.create(s,'kit','sol','Test Pair').team;

function play(){
 let o=null;for(let i=0;i<30&&!o;i++){B.makeOffers(G.S,G.rand,{only:team.id});o=B.offers(G.S,team.id).find(o=>o.eventAbs===G.abs()&&!o.tagProgramme);}
 if(!o)return null;
 const c=B.book(G.S,o.key).booking;
 B.plan(G.S,c.id,{game:'story',starter:'kit',tags:'normal'},{insist:true});B.promoDone(G.S,c.id,null);
 const T=B.start(G.S,c.id);let n=0;
 while(!T.done&&n++<4000){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
 assert.ok(T.done,'the tag match finishes');
 G.atomicSettlement(()=>B.settle(G.S,c.id));
 return c;
}
const next=()=>{for(const m of G.pending())G.answer(m.id,m.options[0].id);for(const c of B.pending(G.S))B.cancel(G.S,c.id);G.endWeek();};

const played=[];
for(let wk=0;wk<12&&played.length<3;wk++){const c=play();if(c)played.push(c);next();}
assert.ok(played.length>=2,'at least two tag matches played');
const c=played.at(-1);

// 1. The night of the match: the full tape is available to the result screen and after-bell.
{
 const id=played[0].id;
 // Replay the night state for the latest match by checking it before the week advanced is
 // covered by the existing after-bell suites; here we check what survives the week.
 const archived=B.results(G.S).find(x=>x.id===id);
 assert.ok(archived.analysis?.fin?.log?.length>20,'the match report keeps its commentary');
 assert.equal(archived.log,undefined,'the archive does not repeat the commentary');
 const h=G.S.history.find(x=>x.cid===id);
 if(h)assert.equal(h.log,undefined,'the shared history entry does not repeat the commentary');
 assert.deepEqual(B.commentary(G.S,id),archived.analysis.fin.log,'commentary lookup returns the report commentary');
 console.log('PASS a tag match keeps one copy of its commentary');
}

// 2. After its week, the public circuit copy keeps the result and the evidence, not the tape.
{
 for(const x of played){
  const pub=G.S.tagCircuit.results.find(y=>y.id===x.id);if(!pub)continue;
  assert.ok(pub.week<G.abs());
  assert.equal(pub.log,undefined,'no commentary in the public archive');
  assert.equal(pub.layoutObjectives,undefined);
  assert.ok((pub.events||[]).every(e=>EVIDENCE.has(e.id)),'only witnessed evidence events remain');
  for(const k of ['winner','scorer','loser','finish','stars','participants','aMembers','bMembers','condition','performance'])
   assert.ok(k in pub,'public archive keeps '+k);
 }
 console.log('PASS the public circuit archive keeps results and evidence after the week');
}

// 3. Old saves shrink on their next save and show the same reports and scouting.
{
 const id=played[0].id,rival=played[0].b;
 const tape=s=>JSON.stringify(B.scout(s,rival).observations.filter(o=>played.some(c=>c.id===o.id)));
 const before={scout:tape(G.S),commentary:JSON.stringify(B.commentary(G.S,id))};
 // Rebuild the pre-fix shape: every copy carries the commentary and the full tape.
 const old=JSON.parse(JSON.stringify(G.S));
 for(const x of old.tagBookings.results)if(x.analysis?.fin?.log)x.log=x.analysis.fin.log.slice(-90);
 for(const h of old.history)if(h.format==='tag'){const a=old.tagBookings.results.find(x=>x.id===h.cid);if(a?.analysis?.fin?.log)h.log=a.analysis.fin.log.slice(-90);}
 for(const x of old.tagCircuit.results)if(x.player){x.log=Array.from({length:110},(_,i)=>({t:'0'+i,text:'Old tape line '+i}));x.events=[...(x.events||[]),...Array.from({length:40},(_,i)=>({id:'lockup',t:i}))];x.layoutObjectives=[{label:'Old objective'}];}
 const oldSize=size(old);
 G.S=old;G.save();
 const migrated=G.S;
 assert.ok(migrated.tagBookings.results.every(x=>!x.analysis?.fin?.log||x.log===undefined),'archive logs removed where the report has commentary');
 assert.ok(migrated.history.filter(h=>h.format==='tag').every(h=>h.log===undefined||!B.results(migrated).find(x=>x.id===h.cid)?.analysis?.fin?.log),'history tag logs removed where the report has commentary');
 next();
 assert.ok(G.S.tagCircuit.results.filter(x=>x.player).every(x=>x.log===undefined&&(x.events||[]).every(e=>EVIDENCE.has(e.id))),'old public copies are compacted at the next week');
 assert.ok(size(G.S)<oldSize,'the save is smaller');
 assert.equal(tape(G.S),before.scout,'scouting your past matches reads the same evidence');
 assert.equal(JSON.stringify(B.commentary(G.S,id)),before.commentary,'the same commentary is shown');
 console.log('PASS older saves shrink without losing reports or scouting ('+Math.round(oldSize/1024)+' KB → '+Math.round(size(G.S)/1024)+' KB)');
}

// 4. The circuit card for the week of a player's match is a lean copy.
{
 const c2=play();
 if(c2){
  const pub=G.S.tagCircuit.results.find(x=>x.id===c2.id);
  assert.ok(pub.log?.length&&pub.events?.length,'the night keeps the full tape for the result screen and after-bell');
  const card=(G.S.territory.lastResults?.tagMatches||[]).find(x=>x.id===c2.id);
  if(card){assert.equal(card.log,undefined,'the weekly circuit card does not copy the tape');assert.deepEqual(card.participants,c2.participants);}
  console.log('PASS the match night keeps the full tape; the weekly card does not copy it');
 }else console.log('SKIP no tag offer for the match-night check');
}
