'use strict';
// Phase E1: tag commentary. Hot tags are called as hot tags, the colour commentator
// reacts to the moments only a tag match has, and the result names who scored on whom.
// Words only: the same seed plays the same match.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
function boot(seed=43){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();return r;}
function fixture(r,seed,finish='win_clean'){
 const s=r.OfficeGame.S,[a,b]=s.tagTeams.teams;
 return {cid:'fixture-'+seed,seed,p:json(s.promoters[0]),slot:'main',minutes:16,finish,
  teams:[a,b].map(t=>({id:t.id,name:t.name,members:t.members.map(id=>({...r.OfficeTagCircuit.worker(s,id),fatigue:10}))}))};
}
function bout(r,o){
 const E=r.OfficeTagMatch,T=E.create(o),frames=[];let n=0;
 while(!T.done&&n++<2500){const f=E.next(T);if(f)frames.push(json(f));if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
 assert.ok(T.done,'bout terminates');return {T,frames};
}
const r=boot();
let hot=0,doubles=0,colour=0,named=0,credits=0,bouts=0;
for(let seed=1;seed<=40;seed++){
 const o=fixture(r,7000+seed,['win_clean','win_dirty','lose_clean','lose_protected'][seed%4]);
 const {T,frames}=bout(r,o);bouts++;
 for(const f of frames){
  for(const l of f.lines){
   assert.ok(!/\{\w\}/.test(l.text),'every placeholder is filled: '+l.text);
   if(l.who)assert.ok(r.OfficeData.BOOTH[l.who],'a known booth voice: '+l.who);
   if(l.who==='colour')colour++;
  }
  const contact=f.events.find(e=>e.id==='tag_contact');
  if(contact){
   const people=Object.values(T.people),from=people.find(p=>p.worker.id===contact.from).worker.short,to=people.find(p=>p.worker.id===contact.to).worker.short;
   assert.ok(f.lines[0].text.includes(from)&&f.lines[0].text.includes(to),'the tag names who tagged whom');
   assert.equal(f.lines[0].who,'pbp','the tag is the play-by-play call');
   if(contact.hot){hot++;assert.ok(/^Hot tag!/.test(f.lines[0].text)&&f.lines[0].big,'a hot tag is called as one');assert.ok(f.lines.some(l=>l.who==='colour'),'and the colour commentator reacts');}
   else assert.ok(!/Hot tag/.test(f.lines[0].text),'an ordinary tag is not oversold');
  }
  if(f.events.some(e=>e.id==='double_team')){doubles++;assert.ok(f.lines.some(l=>l.who==='colour'),'a double-team gets a colour line');}
 }
 const fin=T.final,last=frames.at(-1).lines,res=last.find(l=>l.kind==='result');
 assert.ok(res,'the bout ends with a result call');
 if(fin.winner){
  assert.ok(res.text.includes(T.sides[fin.winnerSide].name),'the result names the winning team');
  if(fin.finish==='pinfall'){const sc=T.people[fin.scorer].worker.short,lo=T.people[fin.loser].worker.short;assert.ok(res.text.startsWith(sc+' pins '+lo),'a pinfall names who pinned whom: '+res.text);named++;}
  const mate=T.sides[fin.winnerSide].members.find(id=>id!==fin.scorer);
  if(fin.scorer&&(T.people[mate].saves||0)>0){assert.ok(last.some(l=>l.who==='colour'&&l.text.includes(T.people[mate].worker.short)),'a partner whose save kept the team alive is credited');credits++;}
 }
 // Same seed, same match and the same words.
 if(seed%8===0){const again=bout(r,o);assert.deepEqual(again.frames,frames,'a seed replays identically at seed '+seed);}
}
assert.ok(hot>0&&colour>0&&named>0,'tag commentary appears ('+hot+' hot tags, '+colour+' colour lines, '+named+' named pinfalls)');
console.log('PASS tag commentary over '+bouts+' bouts: '+hot+' hot tags, '+doubles+' double-teams, '+colour+' colour lines, '+named+' named pinfalls, '+credits+' partner credits; placeholders filled; seeds replay identically');

// TP15: event-specific colour and repeat avoidance, without mutating the
// event tape, match RNG, legal identities or saved checkpoint state.
{
 const E=r.OfficeTagMatch,T=E.create(fixture(r,12015)),[a,b]=T.sides.w.members,[x,y]=T.sides.f.members,short=id=>T.people[id].worker.short;
 const cases=[
  [{id:'tag_contact',from:a,to:b,coordinatedHandover:true},'coordinated-handover'],
  [{id:'illegal_interference',by:b,on:x,refereeSaw:true},'interference-seen'],
  [{id:'illegal_interference',by:b,on:x,refereeSaw:false},'interference-unseen'],
  [{id:'partner_save',saver:b,defender:a,attacker:x},'save-cover'],
  [{id:'double_team',by:[a,b],on:x,move:'a double shoulder block',effect:{damage:1,crowd:3}},'tandem-timing'],
  [{id:'tag_escape_opening',from:a,to:b,cutoffs:2},'escape-route'],
  [{id:'tag_comeback_end',worker:a,against:x,reason:'payoff',hits:3},'rally-paid-off'],
  [{id:'tag_isolation_break',worker:a,by:x},'isolation-break']
 ];
 for(const [q,key] of cases){const e={...q,side:'w',seq:1},before=JSON.stringify(T),rng=T.M.r.getState();
  const lines=E.tagColour(T,'wrestling',[],[e]);assert.equal(lines[0]?.textureId,'tag-context-'+key,key);
  assert.equal(lines[0].who,'colour');assert.ok(lines[0].text.includes(short(a))||lines[0].text.includes(short(b))||lines[0].text.includes(short(x)),key+' names participant');
  assert.equal(JSON.stringify(T),before);assert.deepEqual(T.M.r.getState(),rng);
  assert.deepEqual(json(E.tagColour(E.restore(json(T)),'wrestling',[],[e])),json(lines));
 }
 const event={id:'tag_contact',side:'w',seq:1,from:a,to:b,coordinatedHandover:true};
 const first=E.tagColour(T,'tag_contact',[],[event])[0];T.log.push(first);
 const second=E.tagColour(T,'tag_contact',[],[event])[0];assert.notEqual(second.text,first.text,'prefer unused wording');
 console.log('TP15 CONTEXT AUDIT '+JSON.stringify({eventCases:cases.length,repeatAvoidance:true,rngIsolated:true,restoreStable:true}));
}
{
 const calls=new Map(),colour=new Map();let tags=0,repeat=0,events=0;
 for(let seed=1;seed<=24;seed++){
  const o=fixture(r,15000+seed,['win_clean','win_dirty','lose_clean','lose_protected'][seed%4]);
  const {frames}=bout(r,o),seen=new Set();
  for(const f of frames){
   events+=f.events.length;
   const contact=f.events.find(e=>e.id==='tag_contact');
   if(contact){tags++;const line=f.lines.find(l=>l.who==='pbp'&&l.text.includes(r.OfficeTagCircuit.worker(r.OfficeGame.S,contact.from).short)&&l.text.includes(r.OfficeTagCircuit.worker(r.OfficeGame.S,contact.to).short));
    assert.ok(line,'legal contact names both wrestlers');calls.set(line.text,(calls.get(line.text)||0)+1);if(seen.has(line.text))repeat++;seen.add(line.text);}
   for(const l of f.lines)if(l.textureId?.startsWith('tag-context-')||l.textureId?.startsWith('tag-vic-'))colour.set(l.textureId,(colour.get(l.textureId)||0)+1);
  }
 }
 assert.ok(tags>0&&calls.size>=4,'varied legal tag calls');
 console.log('TP15 LIVE COMMENTARY AUDIT '+JSON.stringify({bouts:24,events,tags,distinctTagCalls:calls.size,repeatedWithinBout:repeat,colourCategories:Object.fromEntries(colour)}));
}
