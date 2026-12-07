'use strict';
// Phase E2: after the bell, for tag teams. One call for your team from what happened in the
// match; an agreed turn and a genuine betrayal leave different consequences; every scene
// settles once and survives a reload.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};
function booked(seed,{finish=null,setup=null,plan={}}={}){
 const {root:r}=engine(seed,null,{features:{tagTeams:true}});const G=r.OfficeGame,B=r.OfficeTagBookings;G.fresh();G.S.cash=100000;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
 let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(G.S,G.rand,{only:t.id});o=B.offers(G.S,t.id)[0];}
 const c=B.book(G.S,o.key).booking;while(G.abs()<c.week)G.endWeek();
 if(!B.pending(G.S).some(x=>x.id===c.id))return null;
 if(finish){c.finish=finish;c.winner=r.OfficeData.FINISHES[finish].win?c.a:c.b;}
 setup?.(r,G,c);
 const p=B.plan(G.S,c.id,{...PLAN,starter:c.aMembers[0],...plan});
 B.promoDone(G.S,c.id,null);
 return {r,G,B,TA:r.OfficeTagAfter,t,c,planned:p};
}
function play(b){
 const {r,G,B,c}=b,T=B.start(G.S,c.id);let n=0;
 while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
 G.atomicSettlement(()=>B.settle(G.S,c.id));
 return G.S.tagCircuit.results.find(x=>x.id===c.id);
}
const bondOf=(r,a,b)=>r.OfficeBonds.score(a,b);

// The switch keeps it out of the live game.
{
 const {root:r}=engine(43);assert.equal(r.OfficeTagAfter,undefined,'no tag after-bell with tag teams off');
}

// The options follow the result, and each call settles once with its own consequences.
{
 const seen={win:new Set(),loss:new Set()};let credited=0,protectedN=0,blamed=0,walked=0,stares=0,jumps=0;
 const want=['celebrate','credit','staredown','protect','blame','beatdown'];
 for(let seed=1;seed<=36;seed++){
  const finish=seed%2?'win_clean':'lose_clean',b=booked(seed,{finish});if(!b)continue;
  const {r,G,TA,c}=b,res=play(b);
  const st=TA.begin(G.S,c.id);assert.ok(st,'a scene for a finished tag match');
  if(st.stage==='done')continue; // a partnership ended on its own
  const opts=TA.options(G.S,st).map(o=>o.id),kind=res.winner===c.a?'win':res.winner?'loss':null;
  if(!kind)continue;
  opts.forEach(id=>seen[kind].add(id));
  if(kind==='win')assert.ok(!opts.includes('protect')&&!opts.includes('blame'),'no protecting or blaming after a win');
  else assert.ok(!opts.includes('celebrate')&&!opts.includes('credit'),'no lap of honour after a loss');
  for(const o of TA.options(G.S,st))assert.ok(o.tags.length&&o.label&&o.hint,'every option says what it can lead to');
  // Reload before the call: the same scene comes back, unchanged.
  const before=json(st);G.save();G.load();assert.deepEqual(json(TA.state(G.S)[c.id]),before,'the scene survives a reload');
  const pick=want[(seed>>1)%want.length],id=opts.includes(pick)?pick:opts[0];
  const [a,z]=c.aMembers,bond0=bondOf(r,a,z),fallen=res.loser,mate=c.aMembers.find(m=>m!==fallen),scorer=res.scorer,morale=Object.fromEntries(c.aMembers.map(m=>[m,G.W(m).morale]));
  const feud0=G.S.feuds[c.a+':'+c.b]?.heat||0,cash0=G.S.cash;
  assert.ok(TA.choose(G.S,c.id,id),'the call is accepted: '+id);
  assert.equal(TA.choose(G.S,c.id,id),false,'and made once');
  // The broadcast animates the people the scene names.
  const cast=TA.view(G.S,c.id).cast;assert.deepEqual(cast.ours,c.aMembers);assert.deepEqual(cast.theirs,c.bMembers);
  assert.equal(cast.scorer,res.winner===c.a&&c.aMembers.includes(res.scorer)?res.scorer:null);assert.equal(cast.fallen,res.winner&&res.winner!==c.a&&c.aMembers.includes(res.loser)?res.loser:null);
  assert.equal(TA.view(G.S,c.id).choice,id,'the scene records the call');
  const v=TA.view(G.S,c.id),d=bondOf(r,a,z)-bond0;
  if(v.stage==='reply'){
   G.save();G.load();assert.equal(TA.view(G.S,c.id).stage,'reply');
   if(TA.view(G.S,c.id).options.some(o=>o.id==='handmic')){
    assert.ok(TA.choose(G.S,c.id,'handmic'));assert.equal(TA.choose(G.S,c.id,'handmic'),false);
    assert.equal(TA.view(G.S,c.id).stage,'mic');assert.ok(!TA.view(G.S,c.id).demand);
    assert.ok(TA.choose(G.S,c.id,'micRematch'));
    if(TA.view(G.S,c.id).stage==='follow')assert.ok(TA.choose(G.S,c.id,'partner_private'));
    assert.equal(G.S.history.find(h=>h.cid===c.id).after.story.kind,'challenge');
   }else assert.ok(TA.choose(G.S,c.id,'support'));
  }else if(v.stage==='postAngle'){
   G.save();G.load();assert.equal(TA.view(G.S,c.id).stage,'postAngle');
   assert.ok(TA.choose(G.S,c.id,'endAngle'));assert.equal(TA.choose(G.S,c.id,'endAngle'),false);
  }else assert.equal(v.stage,'done');assert.ok(v.cons.length||id==='none','the call reports its consequences');
  if(id==='credit'){assert.ok(d===8||d===10,'credit moves the partners’ bond');assert.equal(G.W(c.aMembers.find(m=>m!==scorer)).morale,Math.min(100,morale[c.aMembers.find(m=>m!==scorer)]+4));credited++;}
  if(id==='protect'){assert.ok(d===8||d===12,'protecting moves the bond up');assert.ok(G.W(fallen).morale>morale[fallen]||morale[fallen]>=97,'and lifts the fallen partner');protectedN++;}
  if(id==='blame'){assert.ok(d<=-10,'blame moves the bond down');assert.ok(G.W(fallen).morale<morale[fallen]||morale[fallen]<=5,'and the fallen partner feels it');blamed++;if(v.log.some(l=>/walk out/.test(l)))walked++;}
  if(id==='staredown'){assert.ok(G.S.feuds[c.a+':'+c.b].heat>feud0||feud0>=96,'a stare-down moves the team feud');stares++;}
  if(id==='beatdown'){assert.ok(G.S.feuds[c.a+':'+c.b].heat>feud0||feud0>=88,'an attack moves the team feud');if(G.S.cash<cash0)assert.equal(cash0-G.S.cash,200,'an unagreed attack is fined');jumps++;}
  // Reload after the call: nothing repeats.
  const after=json(G.S);G.save();G.load();assert.equal(TA.begin(G.S,c.id).stage,'done');
  assert.equal(bondOf(r,a,z),after.bonds?.pairs?.[[a,z].sort().join('|')]?.score||0,'a reload never repeats the consequences');
  assert.deepEqual(check(r,G.S,'after the bell '+seed),[]);
 }
 for(const id of ['celebrate','staredown'])assert.ok(seen.win.has(id),'win option offered: '+id);
 for(const id of ['beatdown','staredown'])assert.ok(seen.loss.has(id),'loss option offered: '+id);
 assert.ok(credited+protectedN+blamed+stares+jumps>=6,'the calls were exercised');
 console.log('PASS tag after-bell calls: credit '+credited+', protect '+protectedN+', blame '+blamed+' ('+walked+' walk-outs), stare-down '+stares+', attack '+jumps+'; once each, reload-safe');
}

// An agreed turn: both must consent; the team splits and the relationship stays professional.
{
 // A partner with a big ego refuses to be left lying, and insisting drops the turn instead of forcing it.
 const refuse=booked(43,{setup:(r,G,c)=>{const v=G.W(c.aMembers[1]);v.ego=82;v.heat=0;v.mic=0;}});
 const c0=refuse.c;
 const p0=refuse.B.plan(refuse.G.S,c0.id,{...PLAN,starter:c0.aMembers[0],turn:c0.aMembers[0]});
 assert.ok(p0.objections?.some(x=>x.kind==='turn'&&x.firm),'the partner refuses the turn');assert.ok(p0.objections.every(x=>x.firm),'and nothing else is objected to');
 const morale=refuse.G.W(c0.aMembers[1]).morale,forced=refuse.B.plan(refuse.G.S,c0.id,{...PLAN,starter:c0.aMembers[0],turn:c0.aMembers[0]},{insist:true});
 assert.equal(forced.plan.turn,null,'insisting drops a refused turn');
 assert.equal(refuse.G.W(c0.aMembers[1]).morale,morale,'and costs no morale for it');
 let agreed=0;
 for(const seed of [43,17,91,11,36]){
  const b=booked(seed,{setup:(r,G,c)=>{for(const m of c.aMembers)G.W(m).ego=40;}});if(!b)continue;
  const {r,G,B,TA,c}=b,[t,v]=c.aMembers;
  const p=B.plan(G.S,c.id,{...PLAN,starter:t,turn:t});assert.equal(p.plan?.turn,t,'a turn both agree to is booked');
  play(b);assert.equal(b.t.status,'split','the booked turn settles without opening the scene');
  const bond0=bondOf(r,t,v),heat=G.W(t).heat;
  const st=TA.begin(G.S,c.id);
  assert.equal(st.stage,'done','an agreed turn decides the scene');
  assert.deepEqual({by:st.turn.by,on:st.turn.on,agreed:st.turn.agreed},{by:t,on:v,agreed:true});
  assert.equal(G.S.tagTeams.teams.find(x=>x.id===c.a).status,'split','the team splits');
  assert.equal(bondOf(r,t,v),bond0,'viewing the turn cannot repeat the bond effect');
  assert.equal(G.W(t).heat,heat,'replaying the scene cannot award heat again');
  assert.equal(G.S.history.find(h=>h.cid===c.id).after.story.kind,'attack');
  assert.deepEqual(check(r,G.S,'agreed turn '+seed),[]);agreed++;
 }
 assert.ok(agreed>=3,'agreed turns played ('+agreed+')');
 console.log('PASS agreed turn: the partner must consent, insisting cannot force it, the team splits, the relationship stays professional ('+agreed+')');
}

// A genuine betrayal: a sour partnership after a loss. Nobody agreed; the consequences are real.
{
 let betrayals=0,blameTurns=0;
 for(let seed=1;seed<=60&&betrayals<3;seed++){
  const b=booked(seed,{finish:'lose_clean',setup:(r,G,c)=>{
   const [a,z]=c.aMembers;for(const m of c.aMembers)G.W(m).ego=82;r.OfficeBonds.shift(a,z,-55,'friction','Set up for the test.','test:'+seed);
  }});if(!b)continue;
  const {r,G,TA,c}=b,res=play(b);if(!c.aMembers.includes(res.loser))continue;
  const fallen=res.loser,turner=c.aMembers.find(m=>m!==fallen),bond0=bondOf(r,turner,fallen),trust=G.P(c.pid).trust;
  let st=TA.begin(G.S,c.id);
  if(st.stage==='choose'&&TA.options(G.S,st).some(o=>o.id==='blame')){TA.choose(G.S,c.id,'blame');st=TA.state(G.S)[c.id];if(st.turn)blameTurns++;}
  if(!st.turn)continue;
  assert.equal(st.turn.agreed,false,'nobody agreed to it');assert.equal(st.turn.by,turner);
  assert.ok(bondOf(r,turner,fallen)-bond0<=-30,'the bond collapses');
  assert.equal(G.S.tagTeams.teams.find(x=>x.id===c.a).status,'split','the team splits');
  assert.ok(G.P(c.pid).trust<trust||trust<=2,'the promoter is not pleased');
  assert.ok(G.S.officeMemory?.entries?.[fallen]?.some(e=>e.kind==='grievance'),'the one betrayed remembers it');
  assert.deepEqual(check(r,G.S,'betrayal '+seed),[]);betrayals++;
 }
 assert.ok(betrayals>=1,'a sour partnership can end on its own ('+betrayals+')');
 console.log('PASS genuine betrayal: '+betrayals+' sour partnerships ended without agreement ('+blameTurns+' after a blame), bond collapses, team splits, promoter trust falls');
}

// Blame in front of a big ego: a walk-out, and on a partnership already near breaking point,
// a betrayal there and then.
{
 let walks=0,turns=0,blames=0;
 for(let seed=1;seed<=60&&(walks<1||turns<1);seed++){
  const b=booked(seed,{finish:'lose_clean',setup:(r,G,c)=>{
   const [a,z]=c.aMembers;for(const m of c.aMembers){G.W(m).ego=88;G.W(m).heat=0;G.W(m).mic=0;}r.OfficeBonds.shift(a,z,-34,'friction','Set up for the test.','test:'+seed);
  }});if(!b)continue;
  const {r,G,TA,c}=b,res=play(b);if(!c.aMembers.includes(res.loser))continue;
  const st=TA.begin(G.S,c.id);if(st.stage!=='choose'||!TA.options(G.S,st).some(o=>o.id==='blame'))continue;
  const fallen=res.loser,blamer=c.aMembers.find(m=>m!==fallen),bond0=bondOf(r,blamer,fallen);
  assert.ok(TA.choose(G.S,c.id,'blame'));blames++;
  const v=TA.view(G.S,c.id),walked=v.log.some(l=>/walk out and leave/.test(l));
  if(walked){walks++;assert.ok(bondOf(r,blamer,fallen)-bond0<=-18,'a walk-out costs the bond again');}
  if(v.turn){turns++;assert.equal(v.turn.agreed,false);assert.equal(v.turn.by,blamer);assert.equal(G.S.tagTeams.teams.find(x=>x.id===c.a).status,'split');}
  assert.deepEqual(check(r,G.S,'blame '+seed),[]);
 }
 assert.ok(walks>=1&&turns>=1,'blame can bring a walk-out ('+walks+') and a betrayal ('+turns+') in '+blames+' blames');
 console.log('PASS blame with big egos: '+walks+' walk-outs and '+turns+' betrayals in '+blames+' blames');
}

// Only a recorded refusal from this team opens the confrontation. Replaying
// the response after a reload must not award a second relationship change.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c}=b,r=play(b);
 const [from,to]=c.aMembers,st=TA.begin(G.S,c.id);
 const offered=()=>TA.options(G.S,st).some(o=>o.id==='confront');
 assert.equal(offered(),false);
 r.events.push({id:'tag_refused',side:'f',from:c.bMembers[0],to:c.bMembers[1]});
 assert.equal(offered(),false);
 r.events.push({id:'tag_refused',side:'w',from,to});
 assert.equal(offered(),true);assert.ok(TA.choose(G.S,c.id,'confront'));
 const saved=json(G.S);
 for(const response of ['hear','back','backstage']){
  G.S=json(saved);assert.equal(TA.view(G.S,c.id).stage,'refusal');
  assert.ok(TA.choose(G.S,c.id,response));assert.equal(TA.choose(G.S,c.id,response),false);
  const after=G.S.history.find(h=>h.cid===c.id).after;
  assert.equal(after.response,response);assert.deepEqual(json(after.refusal),{from,to});
  assert.match(after.story.text,/refused tag/);
 }
}

// Either member can speak. Only the chosen member takes the microphone, and
// replaying their demand cannot create another offer or another public story.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c}=b;play(b);
 const st=TA.begin(G.S,c.id);assert.equal(st.stage,'choose');
 const initial=json(G.S);
 for(const id of c.aMembers){
  G.S=json(initial);assert.ok(TA.choose(G.S,c.id,'talk:'+id));
  assert.equal(TA.view(G.S,c.id).stage,'mic');assert.ok(TA.choose(G.S,c.id,'micRematch'));
  if(TA.view(G.S,c.id).stage==='follow')assert.ok(TA.choose(G.S,c.id,'partner_private'));
  const after=G.S.history.find(h=>h.cid===c.id).after;
  assert.equal(after.story.kind,'challenge');assert.equal(after.talker,id);
  assert.equal(TA.choose(G.S,c.id,'micRematch'),false);
 }
}

// An angle and a microphone are distinct, reload-safe decisions.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c}=b,res=play(b);
 assert.equal(res.winner,c.a);
 const saver=c.aMembers.find(id=>id!==res.scorer);
 assert.ok(saver);
 res.condition[saver].saves=1;
 TA.begin(G.S,c.id);
 assert.ok(TA.choose(G.S,c.id,'credit'));
 const v=TA.view(G.S,c.id);
 assert.equal(v.stage,'postAngle');assert.equal(v.angle,'credit');
 const bond=bondOf(b.r,res.scorer,saver);
 G.save();G.load();
 assert.ok(TA.choose(G.S,c.id,'talk:'+saver));
 assert.ok(TA.choose(G.S,c.id,'micRematch'));
 if(TA.view(G.S,c.id).stage==='follow')assert.ok(TA.choose(G.S,c.id,'partner_private'));
 const after=G.S.history.find(h=>h.cid===c.id).after;
 assert.equal(after.angle,'credit');assert.equal(after.mic.target,c.b);
 assert.equal(after.talker,saver);assert.equal(after.story.kind,'challenge');
 assert.match(after.story.text,/broke up a count/);
 assert.match(TA.view(G.S,c.id).log.join(' '),/I broke up the count|I kept us in it/);
 assert.equal(bondOf(b.r,res.scorer,saver),bond);
 assert.equal(TA.choose(G.S,c.id,'micRematch'),false);
 if(TA.view(G.S,c.id).stage==='follow')assert.ok(TA.choose(G.S,c.id,'partner_private'));
 assert.equal(TA.begin(G.S,c.id).stage,'done');
}

 // A witnessed save in a defeat is not described as a victory; title change
 // commentary is an explicit earned option, with its own history entry.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c}=b,res=play(b);
 const speaker=c.aMembers[0];res.winner=c.b;res.loser=c.aMembers[1];res.condition[speaker].saves=1;
 res.titleChanged=true;
 TA.begin(G.S,c.id);assert.ok(TA.choose(G.S,c.id,'talk:'+speaker));
 assert.ok(TA.view(G.S,c.id).options.some(o=>o.id==='micBelts'));
 assert.ok(TA.choose(G.S,c.id,'micBelts'));
 const after=G.S.history.find(h=>h.cid===c.id).after;
 assert.equal(after.mic.id,'micBelts');
 assert.match(after.mic.speech,/not enough to get the win|did not settle the match/);
 assert.match(after.mic.text,/championship defeat/);
 assert.ok(after.mic.voice);
}

 // The second partner's response belongs to the public record, but never
 // changes the challenge's target or issues an extra booking request.
{
 const b=booked(43,{finish:'win_clean'}),{r,G,TA,c}=b;play(b);
 const [a,z]=c.aMembers,t=r.OfficeTagTeams.get(G.S,c.a);
 r.OfficeTagTeams.rel(t);t.record.matches=12;t.chemistry=80;t.trust[a]=t.trust[z]=80;t.commitment[a]=t.commitment[z]=80;
 TA.begin(G.S,c.id);const initial=json(G.S);
 for(const mode of ['established','strained']){
  G.S=json(initial);
  const team=r.OfficeTagTeams.get(G.S,c.a);if(mode==='strained')team.trust[z]=20;
  assert.ok(TA.choose(G.S,c.id,'talk:'+a));
  assert.ok(TA.choose(G.S,c.id,'micRematch'));
  if(TA.view(G.S,c.id).stage==='follow'){
   const pending=G.S.history.find(h=>h.cid===c.id).after;assert.equal(pending.terminal,false);assert.equal(pending.story,undefined);
   assert.ok(TA.choose(G.S,c.id,'partner_private'));
  }
  const after=G.S.history.find(h=>h.cid===c.id).after,reaction=after.mic.partnerReaction;
  assert.equal(reaction.id,z);assert.equal(reaction.mode,mode);assert.equal(after.mic.target,c.b);
  assert.equal(reaction.stance,mode==='strained'?'disagree':'support');
  assert.ok(after.story.text.includes(reaction.report));
  const v=TA.view(G.S,c.id);assert.match(v.log[reaction.index],new RegExp(G.W(z).short+':'));
  assert.equal(TA.choose(G.S,c.id,'micRematch'),false);
 }
}

 // The career, not the renderer, determines the performer and the moment.
{
 const b=booked(43,{finish:'win_clean'}),{r,G,TA,c}=b,res=play(b);
 const mate=c.aMembers.find(id=>id!==res.scorer);
 TA.begin(G.S,c.id);
 let v=TA.view(G.S,c.id);
 assert.equal(v.cues[0].id,'opening');
 assert.deepEqual(json(v.cues[0].actors),json(c.aMembers));
 assert.ok(TA.choose(G.S,c.id,'credit'));
 v=TA.view(G.S,c.id);
 const credit=v.cues.find(q=>q.id==='credit');
 assert.deepEqual(json(credit.actors),[res.scorer,mate]);
 assert.ok(TA.choose(G.S,c.id,'talk:'+mate));
 assert.ok(TA.choose(G.S,c.id,'micRematch'));
 v=TA.view(G.S,c.id);
 assert.equal(v.cues.find(q=>q.id==='takeMic').actors[0],mate);
 assert.equal(v.cues.find(q=>q.id==='micRematch').speaker,mate);
 if(v.mic.partnerReaction){
  const reaction=v.cues.find(q=>q.id==='partnerReaction');
  assert.equal(reaction.speaker,res.scorer);
  assert.equal(reaction.index,v.mic.partnerReaction.index);
 }
 assert.ok(v.cues.every(q=>Number.isInteger(q.index)&&q.index>=0&&q.index<v.log.length&&q.actors.every(id=>c.participants.includes(id))));
 const cues=json(v.cues);G.save();G.load();
 assert.deepEqual(json(TA.view(G.S,c.id).cues),cues);
}
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c}=b;play(b);TA.begin(G.S,c.id);
 assert.ok(TA.choose(G.S,c.id,'celebrate'));
 const v=TA.view(G.S,c.id);
 assert.deepEqual(json(v.cues.filter(q=>q.id!=='contextOpening').map(q=>q.id)),['opening','celebrate','lapReturn']);
 if(v.intervention)assert.equal(v.cues.filter(q=>q.id==='contextOpening').length,1);
 assert.ok(TA.choose(G.S,c.id,'endAngle'));
 assert.equal(TA.view(G.S,c.id).cues.at(-1).id,'endAngle');
}


// P8B: use actual legal identities, not the originally planned starters.
// A complete tape proves named fouls even across multiple legal pairings.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c}=b,r=play(b);
 const [a,z]=c.aMembers,[f,g]=c.bMembers;
 const facts=TA.capture(c,{...r,events:[
  {id:'cheap_shot',graph:true,preControl:'w',participants:{w:a,f:g},seq:3},
  {id:'illegal_interference',side:'f',by:f,on:z,seq:8},
  {id:'cheap_shot',graph:true,preControl:'w',participants:{w:'unrelated',f:g},seq:9}
 ],terminalDirty:null},null);
 assert.deepEqual(json(facts.fouls.map(e=>[e.by,e.on,e.seq])),[[a,g,3],[f,z,8]]);
 assert.deepEqual(json(facts.dirty),{w:true,f:true});
 const unknown=TA.capture(c,{finish:r.finish},null);
 assert.equal(unknown.dirty.w,null);assert.equal(unknown.condition[a].injured,null);
 // Fixture with an actual named rival injury: unsafe group contact is
 // unavailable and cannot be invoked by a stale selection ID.
 r.condition[g].injury=1;r.condition[g].injuryPart='knee';
 const st=TA.begin(G.S,c.id);
 assert.equal(st.facts.condition[g].injured,true);
 const options=TA.options(G.S,st).map(o=>o.id);
 for(const id of ['handshake','beatdown','staredown']){assert.ok(!options.includes(id));assert.equal(TA.choose(G.S,c.id,id),false);}
 assert.ok(options.includes('none'));assert.ok(options.includes('talk:'+a));
 const factsBefore=json(st.facts);G.save();G.load();assert.deepEqual(json(TA.view(G.S,c.id).facts),factsBefore);
}
{
 const seen=new Set();
 for(let seed=40;seed<64&&seen.size<2;seed++){
  const b=booked(seed,{finish:seed%2?'win_clean':'lose_clean'});if(!b)continue;
  const {r,G,TA,c}=b,res=play(b),st=TA.begin(G.S,c.id);
  const opt=TA.options(G.S,st).find(o=>o.id==='handshake');if(!opt)continue;
  const from=res.legalAtBell.w,to=res.legalAtBell.f;
  assert.ok(opt.label.includes(G.W(from).short));assert.ok(opt.tags[0].includes('%'));
  assert.ok(TA.options(G.S,st).some(o=>o.id==='beatdown'),'attack offered on either side of the result if healthy');
  const bond0=bondOf(r,from,to),before=json(res);
  assert.ok(TA.choose(G.S,c.id,'handshake'));const v=TA.view(G.S,c.id),h=v.handshake;
  assert.equal(h.from,from);assert.equal(h.to,to);assert.equal(h.chance,Number(opt.tags[0].match(/\d+/)[0]));seen.add(h.accepted);
  assert.equal(bondOf(r,from,to),Math.max(-100,Math.min(100,bond0+(h.accepted?12:-6))));
  assert.equal(v.stage,'postAngle');assert.equal(TA.choose(G.S,c.id,'handshake'),false);
  assert.ok(v.cues.some(q=>q.id===(h.accepted?'handshakeAccepted':'handshakeRefused')));
  assert.deepEqual(json(G.S.tagCircuit.results.find(q=>q.id===c.id)),before,'angle never rewrites the settled match');
  G.save();G.load();assert.deepEqual(json(TA.view(G.S,c.id).handshake),json(h));
  assert.ok(TA.choose(G.S,c.id,'endAngle'));assert.equal(TA.choose(G.S,c.id,'endAngle'),false);
  assert.equal(G.S.history.find(row=>row.cid===c.id).after.story.kind,h.accepted?'respect':'dispute');
  assert.equal(bondOf(r,from,to),Math.max(-100,Math.min(100,bond0+(h.accepted?12:-6))));
 }
 assert.deepEqual([...seen].sort(),[false,true],'both acceptance and refusal exercised');
 console.log('PASS P8B named handshake acceptance/refusal, actual odds, injury guard and reload');
}


// P8C: isolated evidence fixtures use a genuine settled career match,
// then vary only the recorded facts before the post-match scene begins.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c,r}=b,res=play(b);
 const before=json(G.S),[a,z]=c.aMembers,[f,g]=c.bMembers;
 const fixture=()=>{G.S=json(before);const rr=G.S.tagCircuit.results.find(q=>q.id===c.id),h=G.S.history.find(q=>q.cid===c.id);rr.events=[];rr.terminalDirty=null;rr.stars=4;for(const id of c.participants){rr.condition[id].injury=0;rr.condition[id].injuryPart=null;}delete h.ringside;delete h.rivalCorner;return {rr,h};};
 let {rr,h}=fixture();const clean=TA.openingCandidates(G.S,c.id);
 assert.ok(clean.some(q=>q.id==='respect_offer'));
 assert.ok(!clean.some(q=>q.id==='rival_protest'));
 rr.events.push({id:'cheap_shot',graph:true,preControl:'w',participants:{w:z,f:g},seq:1});
 const candidates=TA.openingCandidates(G.S,c.id);
 assert.ok(!candidates.some(q=>q.id==='respect_offer'));
 const grievance=candidates.find(q=>q.id==='rival_protest');assert.equal(grievance.actor,g);assert.equal(grievance.target,z);
 let st=TA.begin(G.S,c.id);assert.ok(TA.options(G.S,st).some(q=>q.id==='apologise'));
 const settled=json(rr);assert.ok(TA.choose(G.S,c.id,'apologise'));let v=TA.view(G.S,c.id);
 assert.equal(v.contextAngle.from,z);assert.equal(v.contextAngle.to,g);assert.ok(['accept_apology','reject_apology'].includes(v.contextAngle.reaction));
 assert.equal(TA.choose(G.S,c.id,'apologise'),false);
 G.save();G.load();assert.deepEqual(json(TA.view(G.S,c.id).contextAngle),json(v.contextAngle));
 if(TA.view(G.S,c.id).stage==='follow')assert.ok(TA.choose(G.S,c.id,'follow_leave'));
 assert.ok(TA.choose(G.S,c.id,'endAngle'));assert.deepEqual(json(G.S.tagCircuit.results.find(q=>q.id===c.id)),settled);
 ({rr,h}=fixture());rr.condition[g].injury=1;
 assert.ok(TA.openingCandidates(G.S,c.id).some(q=>q.id==='official_space'&&q.target===g));
 st=TA.begin(G.S,c.id);assert.ok(!TA.options(G.S,st).some(q=>['handshake','beatdown','staredown','acknowledge','apologise'].includes(q.id)));
 assert.ok(TA.choose(G.S,c.id,'check_injury:'+g));v=TA.view(G.S,c.id);
 assert.equal(v.contextAngle.to,g);assert.equal(v.stage,'done');assert.equal(v.contextAngle.kind,'care');
 ({rr,h}=fixture());h.rivalCorner={second:'test-second',secondName:'The Second',job:'runin',fired:true,ok:true,ejected:false};
 assert.ok(TA.openingCandidates(G.S,c.id).some(q=>q.id==='corner_protest'&&q.actor==='test-second'));
 h.rivalCorner.ejected=true;assert.ok(!TA.openingCandidates(G.S,c.id).some(q=>q.id==='corner_protest'));
 st=TA.begin(G.S,c.id);assert.ok(TA.options(G.S,st).some(q=>q.id==='confront_corner'));
 assert.ok(TA.choose(G.S,c.id,'confront_corner'));assert.equal(TA.view(G.S,c.id).contextAngle.corner,'test-second');
 // Audit deterministic opening budget across seeds, without starting
 // additional scenes or awarding any career consequences.
 ({rr,h}=fixture());rr.condition[z].injury=1;rr.condition[g].injury=1;
 let count=0,events=new Set();
 for(let i=0;i<200;i++){const c0=G.S.tagBookings.fixtures.find(q=>q.id===c.id);c0.seed=i;const event=TA.selectOpening(G.S,c.id);if(event){count++;events.add(event.id);assert.deepEqual(json(TA.selectOpening(G.S,c.id)),json(event));}}
 assert.ok(count>0&&count<100);assert.ok(events.has('own_assistance')&&events.has('official_space'));
 console.log('PASS P8C named protest, apology, medical care, corner eligibility, deterministic opening and reload');
}


// P8D: the original response is not replayed when a confrontation continues.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c,r}=b;play(b);
 const initial=json(G.S),[a,z]=c.aMembers,[f,g]=c.bMembers;
 let pending=null;
 for(let seed=1;seed<80&&!pending;seed++){
  G.S=json(initial);G.S.tagBookings.fixtures.find(q=>q.id===c.id).seed=seed;
  const rr=G.S.tagCircuit.results.find(q=>q.id===c.id);
  for(const id of c.participants)rr.condition[id].injury=0;
  rr.events=[{id:'cheap_shot',graph:true,preControl:'w',participants:{w:z,f:g},seq:1}];
  TA.begin(G.S,c.id);assert.ok(TA.choose(G.S,c.id,'apologise'));
  const v=TA.view(G.S,c.id);
  if(v.contextAngle.reaction==='reject_apology'){assert.equal(v.stage,'follow');pending=json(G.S);}
  else assert.equal(v.stage,'postAngle');
 }
 assert.ok(pending,'a rejected apology opens a follow-up');
 for(const id of ['follow_leave','follow_defuse','follow_press','follow_challenge']){
  G.S=json(pending);const v=TA.view(G.S,c.id),angle=json(v.contextAngle),offers=G.S.offers.length,result=json(G.S.tagCircuit.results.find(q=>q.id===c.id));
  assert.equal(v.follow.from,z);assert.equal(v.follow.to,g);assert.equal(v.options.length,4);
  G.save();G.load();assert.deepEqual(json(TA.view(G.S,c.id).follow),json(v.follow));
  assert.ok(TA.choose(G.S,c.id,id));const after=TA.view(G.S,c.id);
  assert.equal(after.stage,'postAngle');assert.equal(after.follow.choice,id);assert.equal(after.follow.from,z);assert.equal(after.follow.to,g);assert.deepEqual(json(after.contextAngle),angle);
  assert.equal(G.S.offers.length,offers,'suggestion is not a booking');
  assert.equal(TA.choose(G.S,c.id,id),false);assert.ok(TA.choose(G.S,c.id,'endAngle'));
  assert.deepEqual(json(G.S.tagCircuit.results.find(q=>q.id===c.id)),result);
  assert.equal(G.S.history.find(h=>h.cid===c.id).after.follow.choice,id);
 }
 // A deliberately strained team produces a named dissent after a speech.
 G.S=json(initial);
 const team=r.OfficeTagTeams.get(G.S,c.a);r.OfficeTagTeams.rel(team);team.record.matches=12;team.chemistry=80;team.trust[a]=80;team.trust[z]=20;team.commitment[a]=team.commitment[z]=80;
 const rr=G.S.tagCircuit.results.find(q=>q.id===c.id);for(const id of c.participants)rr.condition[id].injury=0;
 TA.begin(G.S,c.id);assert.ok(TA.choose(G.S,c.id,'talk:'+a));assert.ok(TA.choose(G.S,c.id,'micRematch'));
 const v=TA.view(G.S,c.id);assert.equal(v.stage,'follow');assert.equal(v.follow.type,'partner');assert.equal(v.follow.to,z);
 const base=json(G.S),offers=G.S.offers.length;
 for(const [id,delta] of [['partner_ack',4],['partner_insist',-4],['partner_private',0]]){
  G.S=json(base);const trust=r.OfficeTagTeams.get(G.S,c.a).trust[z];
  G.save();G.load();assert.ok(TA.choose(G.S,c.id,id));const after=TA.view(G.S,c.id);
  assert.equal(after.stage,'done');assert.equal(after.follow.choice,id);assert.equal(after.mic.talker,a);
  assert.equal(r.OfficeTagTeams.get(G.S,c.a).trust[z],Math.max(0,Math.min(100,trust+delta)));
  assert.equal(G.S.offers.length,offers);assert.equal(TA.choose(G.S,c.id,id),false);
  assert.equal(G.S.history.find(h=>h.cid===c.id).after.follow.choice,id);
 }
 console.log('PASS P8D bounded rival and partner follow-up decisions, exact-once receipts and no extra booking');
}


// P8E: the same crowd odds displayed to the manager govern the actual
// speech. Named speaker effects must not leak to the silent partner.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c,r}=b;play(b);
 const initial=json(G.S),[a,z]=c.aMembers;
 const setup=(seed,skill=50,repeated=0)=>{
  G.S=json(initial);const s=G.S,rr=s.tagCircuit.results.find(q=>q.id===c.id);
  s.tagBookings.fixtures.find(q=>q.id===c.id).seed=seed;
  rr.stars=3;rr.crowd=55;
  for(const id of c.participants)rr.condition[id].injury=0;
  G.W(a).mic=skill;G.W(a).heat=50;G.W(a).morale=50;G.W(z).heat=50;G.W(z).morale=50;
  for(let i=0;i<repeated;i++){
   const id='p8e-prior-'+i;s.tagCircuit.results.push({...rr,id,week:c.week-1});
   TA.state(s)[id]={stage:'done',choice:'celebrate',mic:{id:'micGloat',talker:z}};
  }
  TA.begin(s,c.id);assert.ok(TA.choose(s,c.id,'talk:'+a));
  return TA.view(s,c.id).options.find(q=>q.id==='micGloat');
 };
 const low=Number(setup(1,10).tags[0].match(/\d+/)[0]),high=Number(setup(1,90).tags[0].match(/\d+/)[0]);
 assert.ok(high>low,'speaker mic ability changes odds');
 const repeated=setup(1,90,2);assert.ok(Number(repeated.tags[0].match(/\d+/)[0])<high);assert.ok(repeated.tags.some(t=>t.includes('Seen recently')));
 const seen=new Set();
 for(let seed=1;seed<100&&seen.size<2;seed++){
  const opt=setup(seed,50),prior=json(G.S.tagCircuit.results.find(q=>q.id===c.id));
  assert.ok(TA.choose(G.S,c.id,'micGloat'));
  const v=TA.view(G.S,c.id),o=v.mic.outcome;seen.add(o.ok);
  assert.equal(o.chance,Number(opt.tags[0].match(/\d+/)[0]));assert.equal(o.speaker,a);
  assert.equal(G.W(a).heat,o.ok?53:50);assert.equal(G.W(a).morale,o.ok?50:48);
  assert.equal(G.W(z).heat,50);assert.equal(G.W(z).morale,50);
  if(v.stage==='follow')assert.ok(TA.choose(G.S,c.id,'partner_private'));
  G.save();G.load();assert.deepEqual(json(TA.view(G.S,c.id).mic.outcome),json(o));assert.equal(TA.choose(G.S,c.id,'micGloat'),false);
  assert.deepEqual(json(G.S.tagCircuit.results.find(q=>q.id===c.id)),prior);
 }
 assert.deepEqual([...seen].sort(),[false,true],'both crowd outcomes exercised');
 // The first celebration and two prior completed repetitions yield
 // different earned rewards, with the preview and settlement in agreement.
 const gains=[];
 for(const n of [0,2]){
  G.S=json(initial);const s=G.S,rr=s.tagCircuit.results.find(q=>q.id===c.id);rr.stars=4;rr.crowd=75;
  for(const id of c.participants)rr.condition[id].injury=0;
  for(const id of [a,z]){G.W(id).heat=50;G.W(id).morale=50;}
  for(let i=0;i<n;i++){const id='p8e-celebrate-'+i;s.tagCircuit.results.push({...rr,id,week:c.week-1});TA.state(s)[id]={stage:'done',choice:'celebrate'};}
  TA.begin(s,c.id);const opt=TA.view(s,c.id).options.find(q=>q.id==='celebrate');assert.ok(opt);
  assert.ok(TA.choose(s,c.id,'celebrate'));const v=TA.view(s,c.id);assert.equal(v.freshness.repeats,n);
  assert.equal(G.W(a).heat-50,v.freshness.heat);assert.equal(G.W(z).heat-50,v.freshness.heat);
  assert.ok(opt.tags.includes('Heat +'+v.freshness.heat+' each'));
  gains.push(v.freshness.heat);assert.ok(TA.choose(s,c.id,'endAngle'));
 }
 assert.ok(gains[1]<gains[0]);
 console.log('PASS P8E actual named mic odds and crowd outcomes, repeat fatigue and reload');
}
{
 const b=booked(43,{finish:'lose_clean'}),{G,TA,c}=b;const res=play(b),base=json(G.S),a=c.aMembers[0],f=c.bMembers[0];
 const odds=dirty=>{
  G.S=json(base);const rr=G.S.tagCircuit.results.find(q=>q.id===c.id);
  rr.winner=c.b;rr.loser=a;rr.finish='pinfall';rr.terminalDirty=null;
  rr.events=dirty?[{id:'cheap_shot',graph:true,preControl:'f',participants:{w:a,f},seq:1}]:[];
  delete G.S.history.find(h=>h.cid===c.id).rivalCorner;
  G.W(a).mic=50;G.W(a).heat=50;rr.stars=3;rr.crowd=55;
  TA.begin(G.S,c.id);assert.ok(TA.choose(G.S,c.id,'talk:'+a));
  return Number(TA.view(G.S,c.id).options.find(q=>q.id==='micDispute').tags[0].match(/\d+/)[0]);
 };
 assert.ok(odds(true)>odds(false),'actual witnessed opponent cheating supports a complaint');
}


// P8F: crowd response and promoter availability are independent. Use
// a settled career fixture, isolate public-demand RNG and exercise both
// success and failure without changing any of the actual match results.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,B,c}=b;play(b);
 const initial=json(G.S),[a,z]=c.aMembers,seen=new Set();let successful=null;
 for(let seed=1;seed<100&&seen.size<2;seed++){
  G.S=json(initial);const s=G.S,fixture=s.tagBookings.fixtures.find(q=>q.id===c.id);
  fixture.seed=seed;s.offers=s.offers.filter(o=>!B.isTagOffer(o)||o.a!==c.a);
  G.W(a).mic=50;G.W(a).heat=50;G.W(a).morale=50;G.W(z).heat=50;G.W(z).morale=50;
  TA.begin(s,c.id);assert.ok(TA.choose(s,c.id,'talk:'+a));
  const opt=TA.view(s,c.id).options.find(q=>q.id==='micRematch'),before=json(s.offers);
  assert.ok(TA.choose(s,c.id,'micRematch'));const v=TA.view(s,c.id),d=v.demand;
  assert.equal(d.speaker,a);assert.equal(d.target,c.b);assert.equal(d.chance,Number(opt.tags[0].match(/\d+/)[0]));seen.add(d.ok);
  if(!d.ok){assert.equal(d.booking,null);assert.deepEqual(json(s.offers),before);assert.equal(G.W(a).heat,48);assert.equal(G.W(a).morale,48);}
  else{assert.ok(d.booking);successful=seed;}
  assert.equal(G.W(z).heat,50);assert.equal(G.W(z).morale,50);
  if(v.stage==='follow')assert.ok(TA.choose(s,c.id,'partner_private'));
  const offers=json(s.offers);G.save();G.load();assert.deepEqual(json(TA.view(G.S,c.id).demand),json(d));
  assert.equal(TA.choose(G.S,c.id,'micRematch'),false);assert.deepEqual(json(G.S.offers),offers);
 }
 assert.deepEqual([...seen].sort(),[false,true]);
 // Preserve the successful crowd roll but make the next three dates
 // impossible. A public challenge is not a promise of a booking.
 G.S=json(initial);let s=G.S,fixture=s.tagBookings.fixtures.find(q=>q.id===c.id);fixture.seed=successful;
 s.offers=s.offers.filter(o=>!B.isTagOffer(o)||o.a!==c.a);
 G.W(a).mic=50;G.W(a).heat=50;G.W(a).morale=50;G.W(a).injury=10;
 TA.begin(s,c.id);assert.ok(TA.choose(s,c.id,'talk:'+a));assert.ok(TA.choose(s,c.id,'micRematch'));
 const d=TA.view(s,c.id).demand;assert.equal(d.ok,true);assert.equal(d.booking.status,'unavailable');assert.equal(s.offers.some(o=>o.afterMatch===c.id),false);
}
{
 const b=booked(43,{finish:'win_clean'}),{G,B,c}=b;play(b);
 const s=G.S,fixture=s.tagBookings.fixtures.find(q=>q.id===c.id),r=s.tagCircuit.results.find(q=>q.id===c.id);
 fixture.slot='opener';r.stars=4;s.tagCircuit.promotions[c.pid].standings[c.a].score=0;
 s.offers=s.offers.filter(o=>!B.isTagOffer(o)||o.a!==c.a);
 const q=B.challengeTargets(s,fixture).find(q=>q.id==='micSlot');assert.ok(q);
 const offer=B.publicRequest(s,fixture,'micRematch',c.aMembers[0]);
 assert.equal(offer.status,'offered');const old=s.offers.find(o=>o.id===offer.offerId);assert.ok(old);
 // Emulate an ordinary unsigned offer on this otherwise real available
 // date, without public provenance or negotiated special terms.
 old.slot='opener';old.minutes=b.r.OfficeData.SLOTS.opener.mins;delete old.afterMatch;delete old.afterChallenge;delete old.afterSpeaker;
 const count=s.offers.length,upgrade=B.publicRequest(s,fixture,'micSlot',c.aMembers[1]);
 assert.equal(upgrade.status,'upgraded');assert.equal(upgrade.offerId,old.id);assert.equal(upgrade.offeredSlot,q.slot);
 assert.equal(s.offers.length,count);assert.equal(old.afterSpeaker,c.aMembers[1]);assert.equal(old.minutes,b.r.OfficeData.SLOTS[q.slot].mins);
 const repeat=B.publicRequest(s,fixture,'micSlot',c.aMembers[0]);assert.equal(repeat.status,'existing');assert.equal(repeat.offerId,old.id);assert.equal(old.afterSpeaker,c.aMembers[1]);
 const signed=B.book(s,old.id).booking;assert.ok(signed);assert.equal(signed.slot,q.slot);
 const already=B.publicRequest(s,fixture,'micSlot',c.aMembers[0]);assert.equal(already.status,'signed');
 assert.equal(signed.afterSpeaker,c.aMembers[1]);
 console.log('PASS P8F crowd outcomes, unavailable dates, higher unsigned slot and no duplicate offers');
}


// P8G: rollback must include effects applied before a late exception,
// and a completed history receipt must never pay a second time.
{
 const b=booked(43,{finish:'win_clean'}),{G,TA,c,r}=b;play(b);
 const [a,z]=c.aMembers;
 TA.begin(G.S,c.id);
 const h=()=>G.S.history.find(h=>h.cid===c.id),before=()=>JSON.stringify(G.S);
 assert.equal(h().after.terminal,false);assert.equal(TA.storyOf(G.S,h()),null);
 const orig=r.OfficeBonds.shift,baseline=before();
 r.OfficeBonds.shift=(...args)=>{orig(...args);throw Error('P8G injected late failure');};
 try{assert.throws(()=>TA.choose(G.S,c.id,'credit'),/P8G injected late failure/);}
 finally{r.OfficeBonds.shift=orig;}
 assert.equal(before(),baseline,'career transaction rolled back all partial effects');
 assert.ok(TA.choose(G.S,c.id,'credit'));
 assert.equal(h().after.terminal,false);assert.equal(h().after.story,undefined);
 assert.ok(h().after.effects.length);assert.equal(TA.storyOf(G.S,h()),null);
 G.save();G.load();assert.equal(TA.view(G.S,c.id).stage,'postAngle');
 assert.ok(TA.choose(G.S,c.id,'endAngle'));
 assert.equal(h().after.terminal,true);assert.equal(h().after.v,2);
 assert.equal(h().after.story.kind,'respect');assert.ok(h().after.actors.includes(a));assert.ok(h().after.actors.includes(z));
 assert.deepEqual(json(h().after.log),json(TA.view(G.S,c.id).log));
 for(const line of h().after.effects)assert.equal(h().notes.filter(t=>t==='After the bell: '+line).length,1);
 const receipt=json(h().after),cash=G.S.cash,bond=bondOf(r,a,z),notes=json(h().notes);
 G.save();G.load();assert.deepEqual(json(h().after),receipt);
 delete TA.state(G.S)[c.id];
 assert.equal(TA.begin(G.S,c.id).stage,'done','terminal history can restore a lost scene cache');
 assert.equal(G.S.cash,cash);assert.equal(bondOf(r,a,z),bond);assert.deepEqual(json(h().notes),notes);
 assert.equal(TA.choose(G.S,c.id,'credit'),false);
 assert.deepEqual(json(h().after),receipt);
 console.log('PASS P8G terminal record, rollback, reload and terminal receipt recovery');
}


// P12D: compare equivalent choices from the SAME settled loss, not first/last
// menu indexes. A healthy protected partner remains available for a speech,
// a blamed partner can answer or stay silent, and treatment takes precedence.
{
 let protectedSpeech=0,blameSpeech=0,injuryExit=0;
 for(const seed of [17,43,91,36,11,101]){
  const b=booked(seed,{finish:'lose_clean',setup:(r,G,c)=>{for(const id of c.aMembers)G.W(id).ego=40;}});if(!b)continue;
  const {r,G,TA,c}=b,res=play(b);if(res.winner!==c.b||!c.aMembers.includes(res.loser))continue;
  const initial=json(G.S),fallen=res.loser,partner=c.aMembers.find(id=>id!==fallen);
  // Only use genuine settled healthy bouts for this comparison.
  if(c.participants.some(id=>res.condition[id].injury))continue;
  const history=()=>G.S.history.find(h=>h.cid===c.id).after;
  const view=()=>TA.view(G.S,c.id);
  const finish=()=>{if(view().stage==='follow')assert.ok(TA.choose(G.S,c.id,'partner_private'));assert.equal(view().stage,'done');assert.equal(history().terminal,true);};
  G.S=json(initial);TA.begin(G.S,c.id);if(view().stage!=='choose')continue;
  assert.ok(TA.choose(G.S,c.id,'protect'));assert.equal(view().stage,'postAngle');
  assert.ok(view().options.some(o=>o.id==='talk:'+fallen));
  const checkpoint=json(G.S),trust=G.S.tagTeams.teams.find(t=>t.id===c.a).trust[fallen];
  // Safe exit, respect, concession and public rematch all remain distinct.
  for(const topic of ['micWalk','micRespect','micConcede','micRematch']){
   G.S=json(checkpoint);assert.ok(TA.choose(G.S,c.id,'talk:'+fallen));
   G.save();G.load();assert.equal(view().stage,'mic');
   assert.ok(TA.choose(G.S,c.id,topic));finish();
   assert.equal(history().angle,'protect');
   assert.equal(history().talker,fallen);
   if(topic==='micRematch')assert.equal(history().demand.id,'micRematch');
   else assert.ok(!history().demand,'no unsolicited demand');
   assert.equal(TA.choose(G.S,c.id,topic),false);
   assert.ok(G.S.tagTeams.teams.find(t=>t.id===c.a).trust[fallen]>=trust-4);
  }
  protectedSpeech++;
  G.S=json(initial);TA.begin(G.S,c.id);assert.ok(TA.choose(G.S,c.id,'blame'));
  if(view().stage==='reply'){
   const pending=json(G.S);
   for(const topic of ['micWalk','micConcede','micDispute','micRematch']){
    G.S=json(pending);assert.ok(TA.choose(G.S,c.id,'handmic'));assert.equal(view().stage,'mic');
    assert.equal(history().terminal,false);assert.ok(!history().demand);
    G.save();G.load();assert.ok(TA.choose(G.S,c.id,topic));finish();
    assert.equal(history().angle,'blame');assert.equal(history().response,'handmic');
    if(topic==='micRematch')assert.ok(history().demand);
    else assert.ok(!history().demand);
    assert.equal(TA.choose(G.S,c.id,topic),false);
   }
   blameSpeech++;
  }
  // Isolated adverse variation of the genuine receipt: an injured partner
  // must not be offered as a speaker, and protection is a treatment exit.
  G.S=json(initial);const rr=G.S.tagCircuit.results.find(x=>x.id===c.id);rr.condition[fallen].injury=1;
  TA.begin(G.S,c.id);if(view().stage==='choose'){
   assert.ok(!view().options.some(o=>o.id==='talk:'+fallen));
   assert.ok(view().options.some(o=>o.id==='talk:'+partner));
   assert.ok(TA.choose(G.S,c.id,'protect'));assert.equal(view().stage,'done');assert.ok(!history().mic);
   injuryExit++;
  }
 }
 assert.ok(protectedSpeech>=2&&blameSpeech>=2&&injuryExit>=2,'genuine aftermath paths covered');
 console.log('P12D AFTERMATH '+JSON.stringify({protectedSpeech,blameSpeech,injuryExit}));
}
