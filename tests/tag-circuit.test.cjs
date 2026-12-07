'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {engine,check}=require('./_world.cjs');
const boot=seed=>{const {root}=engine(seed,null,{features:{tagTeams:true}});root.OfficeGame.fresh();root.OfficeGame.S.cash=100000;return root;};
const json=x=>JSON.parse(JSON.stringify(x));
const signature=matches=>JSON.stringify(matches.map(m=>[m.id,m.pid,m.a,m.b,m.winner,m.title,m.participants]).sort());
{
 const r=boot(43),G=r.OfficeGame,C=r.OfficeTagCircuit,T=r.OfficeTagTeams,s=G.S;
 assert.equal(s.tagTeams.teams.length,6,'six starting rival partnerships');
 const used=new Set();for(const t of s.tagTeams.teams){
  for(const id of t.members){assert.equal(T.stableOf(s,id),t.owner);assert.ok(!used.has(id));used.add(id);}
 }
 assert.deepEqual(json(C.PROMOTIONS),['dock','pulse','crown','union']);
 // Dockside and Pulse award their first belts; the television promotions hold a launch tournament.
 for(const pid of ['dock','pulse']){assert.ok(C.title(s,pid)?.holder);assert.equal(C.rank(s,pid).length,6);}
 for(const pid of ['crown','union']){assert.equal(C.title(s,pid),null,'no belt is awarded at '+pid);assert.equal(C.rank(s,pid).length,6);}
 // One launch at a time: North Crown's tournament starts, Grand Union's waits for it.
 assert.equal(s.tagCircuit.tournaments.crown.status,'semis');assert.equal(s.tagCircuit.tournaments.union.status,'pending');
 for(const p of r.OfficeData.PROMOS)assert.ok(fs.existsSync(path.join(__dirname,'..',C.belt(p.id).img)),'belt art exists for '+p.id);
 s.cash=100000;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const own=T.create(s,'kit','sol','Our Pair').team;G.save();
 assert.ok(C.rank(s,'dock').some(t=>t.id===own.id&&t.owned));
 assert.ok(!C.forecast(s).some(m=>m.participants.includes('kit')||m.participants.includes('sol')),'circuit does not auto-book the player');
 const before=JSON.stringify(s),preview=C.forecast(s);assert.equal(JSON.stringify(s),before,'forecast is pure');
 const blocked=preview[0].participants[0],decision=r.OfficeBooking.decide(s,s.territory,G.abs()+1,new Set([blocked]));
 assert.ok(!decision.tags.some(m=>m.participants.includes(blocked)),'explicit reservations include all tag participants');
 G.endWeek();assert.equal(signature(preview),signature(G.S.territory.lastResults.tagMatches),'announced tag card matches the actual show');
 const saved=JSON.stringify(G.S.tagCircuit);G.save();G.load();assert.equal(JSON.stringify(G.S.tagCircuit),saved,'load preserves standings, results and title history');
 console.log('PASS starting teams, four divisions (two launch tournaments), player registration, reservations, pure forecast and save continuity');
}
for(const finish of ['pinfall','submission','dq','countout','nc']){
 const r=boot(71),G=r.OfficeGame,C=r.OfficeTagCircuit,s=G.S,pid='dock',held=C.title(s,pid),a=s.tagTeams.teams.find(t=>t.id===held.holder),b=s.tagTeams.teams.find(t=>t.owner!==a.owner);
 const m={id:'fixture-'+finish,week:G.abs(),pid,format:'tag',a:a.id,b:b.id,aName:a.name,bName:b.name,aMembers:a.members.slice(),bMembers:b.members.slice(),participants:[...a.members,...b.members],winner:finish==='nc'?null:b.id,finish,title:true,minutes:12};
 s.territory.lastResults={week:G.abs(),matches:[],tagMatches:[]};
 const cash=s.cash;C.settle(s,G.abs(),[m],[]);
 for(const id of m.participants){
  const row=G.careerRecord(s,id);
  assert.equal(row.matches,1);
  assert.equal(row.formats.tag.matches,1);
  assert.equal(row.promotions.dock.matches,1);
  assert.equal(row.wins,finish==='nc'?0:b.members.includes(id)?1:0);
  assert.equal(row.losses,finish==='nc'?0:a.members.includes(id)?1:0);
  assert.equal(row.noContests,finish==='nc'?1:0);
  assert.equal(row.bestMatch.opponents.length,2);
 }
 assert.equal(C.title(s,pid).holder,['pinfall','submission'].includes(finish)?b.id:a.id,'title consequence follows '+finish);
 const line=G.titleLineage(s,pid,'tags'),transferred=['pinfall','submission'].includes(finish),reign=line.reigns.at(-1);
 assert.equal(reign.holder,transferred?b.id:a.id);
 assert.equal(reign.retentions,transferred?0:1);
 assert.equal(reign.defenceWins,0,'losing or drawing retains belts without a defence win');
 assert.deepEqual(json(reign.members),json(transferred?b.members:a.members));
 if(transferred)assert.equal(line.reigns.at(-2).end,G.abs());
 assert.ok(G.wrestlerReigns(s,reign.members[0]).some(x=>x.pid===pid&&x.div==='tags'));
 assert.equal(Object.keys(s.tagCircuit.results[0].condition).length,4,'four individual condition updates');
 assert.equal(s.cash,cash,'rival bouts do not pay the player');
 const once=JSON.stringify(s);C.settle(s,G.abs(),[m],[]);assert.equal(JSON.stringify(s),once,'settles once');
}
console.log('PASS clean title changes, champion advantage and exactly-once four-worker settlement');
{
 const r=boot(9),G=r.OfficeGame,C=r.OfficeTagCircuit,s=G.S,t=s.tagTeams.teams.find(t=>t.id===C.title(s,'dock').holder);
 assert.ok(r.OfficeWorldV4.releaseAI(s,t.members[0],G.abs()));G.save();
 assert.equal(t.status,'split');assert.equal(C.title(s,'dock'),null);assert.equal(s.tagCircuit.titleLog[0].to,null);
 const reign=G.titleLineage(s,'dock','tags').reigns.at(-1);
 assert.equal(reign.holder,t.id);assert.equal(reign.end,G.abs());assert.equal(reign.endedBy,'partnership ended');
 assert.ok(!C.rank(s,'dock').some(x=>x.id===t.id),'departed partnership leaves current ladder');
 console.log('PASS ownership departure archives the team and vacates the championship');
}
for(const seed of [17,43,91]){
 const r=boot(seed),G=r.OfficeGame,C=r.OfficeTagCircuit;
 let played=0;
 for(let n=0;n<24;n++){
  const before=JSON.stringify(G.S),forecast=C.forecast(G.S);assert.equal(JSON.stringify(G.S),before);
  G.endWeek();const results=G.S.territory.lastResults,tagged=results.tagMatches;
  assert.equal(signature(forecast),signature(tagged),'forecast remains exact across roster churn');
  const seen=new Set();for(const m of [...results.matches,...tagged])for(const id of m.participants||[m.a,m.b]){assert.ok(!seen.has(id),'no singles/tag double booking: '+id);seen.add(id);}
  assert.deepEqual(check(r,G.S,'tag circuit '+seed+' '+G.abs()),[]);
  for(const pid of C.PROMOTIONS){const h=C.title(G.S,pid);if(h)assert.ok(C.rank(G.S,pid).some(t=>t.id===h.holder&&t.champion));}
  played+=tagged.length;
 }
 assert.ok(played>=30,'viable tag field across more than a season');
 console.log('PASS 24-week seed '+seed+': '+played+' tag bouts; no duplicate workers or invalid ownership');
}
{
 // The live site loads the tag modules with the switch off: nothing registers and a
 // career never gains tag state, so singles behaviour is exactly main's.
 const {root:r}=engine(43);r.OfficeGame.fresh();const s=r.OfficeGame.S;
 for(const k of ['OfficeTagTeams','OfficeTagCircuit','OfficeTagMatch','OfficeTagBookings'])assert.equal(r[k],undefined,k+' must not register with the switch off');
 for(let i=0;i<4;i++)r.OfficeGame.endWeek();
 assert.equal(s.tagTeams,undefined);assert.equal(s.tagCircuit,undefined);assert.equal(s.tagBookings,undefined);
 assert.ok(!(s.territory.lastResults?.tagMatches||[]).length,'no tag bouts on the live circuit');
 console.log('PASS switch off: no tag modules, state or circuit bouts after four weeks');
}

// Hotfix: a temporary injury or pause must not strip the belts. A real
// ownership departure still vacates the championship, with one inbox letter.
{
 const r=boot(43),G=r.OfficeGame,C=r.OfficeTagCircuit,T=r.OfficeTagTeams,s=G.S;
 G.sign('kit');G.sign('sol');const t=T.create(s,'kit','sol','Our champions').team;
 const pid='dock',old=C.title(s,pid),held={holder:t.id,since:G.abs(),lastDefended:G.abs(),defences:0};
 s.tagCircuit.promotions[pid].title=held;
 G.recordTitleHistory(s,pid,'tags',old,held,G.abs(),'match');
 const w=G.W('kit');w.injury=8;
 C.reconcile(s,G.abs()+5);assert.equal(C.title(s,pid).holder,t.id,'injury cannot strip tag belts');
 w.injury=0;assert.ok(!T.pause(s,t.id).error);
 C.reconcile(s,G.abs()+5);assert.equal(C.title(s,pid).holder,t.id,'paused team retains belts');
 G.release('kit');assert.equal(C.title(s,pid),null);
 assert.equal(G.titleLineage(s,pid,'tags').reigns.at(-1).endedBy,'partnership ended');
 const msg=G.S.inbox.find(m=>m.subject==='Tag championship vacated');assert.ok(msg);
 assert.match(msg.body.join(' '),/Our champions/);
 G.save();G.load();C.reconcile(G.S);G.save();
 assert.equal(G.S.inbox.filter(m=>m.id===msg.id).length,1);
 assert.equal(G.S.inbox.filter(m=>m.subject==='Tag championship vacated').length,1);
 console.log('PASS temporary injury/hold retains tag title; departure vacates with one inbox notice');
}
