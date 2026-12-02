'use strict';
// A completed contract may only settle once, even if the referee's result was
// a disqualification, old detailed commentary has rolled off, or title stakes exist.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const {root}=engine(5090);
const {OfficeGame:G,OfficeData:D,OfficeTerritory:T,OfficeProgrammes:P}=root;
const finish=(x={})=>({
 stars:3.5,crowd:68,crowdPeak:76,outcome:'booked',finishRoute:'finisher',
 botches:0,script:.85,adj:{purseMul:1,rep:0,trust:0,heat:0,morale:0},
 minutes:14,plan:'story',stamina:60,injury:0,ignored:0,callsUsed:[],log:[],...x
});
const fresh=()=>{
 G.fresh();const s=G.S;s.cash=99999;s.rep=65;
 assert.equal(G.sign('rex'),null);
 return s;
};
let n=0;
function run(outcome,extras={}){
 const s=fresh(),c={id:'phase5-'+(++n),pid:'crown',wid:'rex',rid:'silas',
  slot:'main',minutes:14,finish:'win_clean',purse:400,eventAbs:G.abs(),...extras};
 s.card.push(c);
 const f=finish(outcome);
 G.applyResult(c,f);
 assert.equal(s.history[0].cid,c.id,'result must be in the archive');
 const actual=root.OfficeOutcome.interpret(c,f);
 for(const [id,side] of [[c.wid,'w'],[c.rid,'f']]){
  const row=G.careerRecord(s,id);
  assert.equal(row.matches,1);
  assert.equal(row.wins,actual.winner===side?1:0);
  assert.equal(row.losses,actual.winner!==null&&actual.winner!==side?1:0);
  assert.equal(row.noContests,actual.winner===null?1:0);
  assert.equal(row.starSum,f.stars);
  assert.equal(row.promotions[c.pid].matches,1);
  assert.equal(row.formats.singles.matches,1);
  assert.equal(row.bestMatch.opponents[0],side==='w'?c.rid:c.wid);
  const milestones=G.careerMilestones(s,id);
  assert.equal(milestones.filter(x=>x.kind==='first-bout').length,1);
  assert.equal(milestones.find(x=>x.kind==='first-bout').debut,false);
  assert.equal(milestones.filter(x=>x.kind==='first-win').length,actual.winner===side?1:0);
 }
 const state=JSON.stringify(s);
 const replay=G.applyResult(c,f);
 assert.deepEqual(Array.from(replay),[],'duplicate should have no consequences');
 assert.equal(JSON.stringify(s),state,'repeat result must change no title, ranking, contract, money, world, rivalry or memory state');
 assert.equal(G.resultRecorded(c),true);
 return {s,c,f};
}
run({});
run({outcome:'dq',finishRoute:'dq_cheap'});
run({outcome:'nc',finishRoute:null});
const title=run({}, {title:{pid:'crown',div:D.divisionOf('rex')}});
assert.equal(title.s.territory.titleLog.filter(x=>x.how==='match').length<=1,true,'one result can change a belt at most once');

// Even after the detailed history and rolling season summaries are evicted,
// a recent completed contract remains in the light-weight idempotency index.
const archived=run({});
archived.s.history=[];archived.s.seasonResults=[];
const snapshot=JSON.stringify(archived.s);
assert.deepEqual(Array.from(G.applyResult(archived.c,archived.f)),[]);
assert.equal(JSON.stringify(archived.s),snapshot);

// Career records persist independently of the detailed report and contract.
{
 const s=archived.s,before=JSON.stringify(G.careerRecord(s,'rex'));
 G.release('rex');
 assert.equal(JSON.stringify(G.careerRecord(s,'rex')),before);
 G.save();G.load();
 assert.equal(JSON.stringify(G.careerRecord(G.S,'rex')),before);
 // The AI circuit uses the same recorded totals, with a separate source ID.
 const current=G.S;G.endWeek();
 for(const m of current.territory.lastResults.matches){
  for(const id of [m.a,m.b]){
   const row=G.careerRecord(current,id);
   assert.ok(row.matches>=1);
   assert.ok(row.promotions[m.pid].matches>=1);
   assert.equal(row.matches,row.wins+row.losses+row.noContests);
  }
 }
 const once=JSON.stringify(current.careerLedger);T.evolve();
 assert.equal(JSON.stringify(current.careerLedger),once);
 const legacy=JSON.parse(JSON.stringify(current));delete legacy.careerLedger;
 G.S=legacy;
 const old=G.careerRecord(G.S,'rex');
 assert.equal(old.matches,0,'no invented pre-ledger match results');
 assert.ok(old.prior?.matches>=1,'old surviving counters retained separately');
 assert.equal(old.fromWeek,G.abs());
 const saved=JSON.stringify(G.S.careerLedger);G.save();G.load();
 assert.equal(JSON.stringify(G.S.careerLedger),saved,'migration is idempotent');
}
console.log('PASS CH1: actual outcomes, circuit records, rolling history, transfer and legacy migration');

// Real title settlements, champion's advantage, repeated results, and
// the permanent lineage surviving eviction of the legacy log.
{
 const s=fresh(),pid='crown',div=D.divisionOf('rex'),champ=T.title(pid,div).holder;
 assert.ok(champ&&champ!=='rex');
 const fight=(id,extra={})=>{
  const c={id,pid,wid:'rex',rid:champ,slot:'main',minutes:14,finish:'win_clean',purse:400,eventAbs:G.abs(),title:{pid,div}};
  s.card.push(c);G.applyResult(c,finish(extra));return c;
 };
 const before=G.titleLineage(s,pid,div).reigns.length;
 fight('ch2-nc',{outcome:'nc',finishRoute:null});
 let last=G.titleLineage(s,pid,div).reigns.at(-1);
 assert.equal(last.holder,champ);assert.equal(last.retentions,1);assert.equal(last.defenceWins,0);
 fight('ch2-dq',{outcome:'dq',finishRoute:'dq_cheap'});
 last=G.titleLineage(s,pid,div).reigns.at(-1);
 assert.equal(last.retentions,2);assert.equal(last.defenceWins,1);
 const match=fight('ch2-change'),line=G.titleLineage(s,pid,div);
 assert.equal(line.reigns.length,before+1);
 assert.equal(line.reigns.at(-2).end,G.abs());assert.equal(line.reigns.at(-2).endedBy,'match');
 assert.equal(line.reigns.at(-1).holder,'rex');assert.equal(line.reigns.at(-1).wonBy,'match');
 assert.ok(G.wrestlerReigns(s,'rex').some(x=>x.pid===pid&&x.div===div));
 assert.ok(G.careerMilestones(s,'rex').some(e=>e.kind==='first-title-win'&&e.pid===pid&&e.div===div));
 const once=JSON.stringify(s.titleHistory);G.applyResult(match,finish());
 assert.equal(JSON.stringify(s.titleHistory),once);
 s.territory.titleLog=[];G.save();G.load();
 assert.equal(JSON.stringify(G.S.titleHistory),once,'permanent record independent of rolling log');
 const legacy=JSON.parse(JSON.stringify(G.S));delete legacy.titleHistory;
 G.S=legacy;last=G.titleLineage(G.S,pid,div).reigns.at(-1);
 assert.equal(last.holder,'rex');assert.ok(last.partial);assert.equal(last.defenceWins,0);
 const migrated=JSON.stringify(G.S.titleHistory);G.save();G.load();
 assert.equal(JSON.stringify(G.S.titleHistory),migrated);
}
console.log('PASS CH2: title changes, actual defence wins, retention, durable lineage and migration');

// Direct ledger receipts exercise rating thresholds and a real gap in work.
// Existing career counters are not silently treated as known historical dates.
{
 const s=fresh(),id='rex',pid='crown';
 const bout=(key,stars)=>G.recordCareerBout(s,{id:key,week:G.abs(),pid,a:[id],b:['silas'],winner:'a',stars});
 assert.ok(bout('ch3-a',4.5));
 assert.equal(bout('ch3-a',4.5),false);
 assert.ok(bout('ch3-b',5));
 assert.equal(G.careerMilestones(s,id).filter(e=>e.kind==='rating').length,3);
 s.week+=9;assert.ok(bout('ch3-c',3));
 const milestones=G.careerMilestones(s,id);
 assert.equal(milestones.find(e=>e.kind==='return').absence,8);
 assert.equal(milestones.filter(e=>e.kind==='first-win').length,1);
 const snapshot=JSON.stringify(s.careerMilestones);
 G.save();G.load();assert.equal(JSON.stringify(G.S.careerMilestones),snapshot);
 const legacy=JSON.parse(JSON.stringify(G.S));delete legacy.careerMilestones;G.S=legacy;
 const old=G.careerMilestones(G.S,id);
 assert.ok(old.some(e=>e.kind==='first-bout'&&e.week===1));
 assert.ok(old.some(e=>e.kind==='previous-best'&&e.stars===5));
 assert.ok(!old.some(e=>e.kind==='first-win'||e.kind==='return'),'unknown dates are not reconstructed');
}
console.log('PASS CH3: evidence-backed milestones, rating thresholds, hiatuses and migration');

// CH4: affiliations survive contract changes and repeated opposition is
// symmetric, independent of recent reports, and separated by format.
{
 const s=fresh(),id='rex',opponent='silas',pid='crown';
 const own=G.wrestlerTimeline(s,id).spells;
 assert.equal(own.at(-1).owner,'player');assert.equal(own.at(-2).owner,'market');
 assert.equal(own.at(-2).end,own.at(-1).start);
 const name=s.identity.stable,team=s.territory.teams[0];
 G.release(id);
 assert.equal(G.wrestlerTimeline(s,id).spells.at(-1).owner,'market');
 const before=G.wrestlerTimeline(s,id).spells.length;
 assert.ok(root.OfficeWorldV4.hire(s,team.id,id,G.abs()));
 const spells=G.wrestlerTimeline(s,id).spells;
 assert.equal(spells.length,before+1);assert.equal(spells.at(-1).agencyId,team.id);
 assert.ok(spells.some(x=>x.name===name&&x.owner==='player'));
 root.OfficeWorldV4.reconcile(s);
 assert.equal(G.wrestlerTimeline(s,id).spells.length,spells.length);
 const bout=(key,winner)=>G.recordCareerBout(s,{id:key,week:G.abs(),pid,a:[id],b:[opponent],winner,stars:4});
 assert.ok(bout('ch4-one','a'));assert.ok(bout('ch4-two','b'));assert.ok(bout('ch4-three',null));assert.equal(bout('ch4-three',null),false);
 for(const [x,y] of [[id,opponent],[opponent,id]]){
  const pair=G.wrestlerTimeline(s,x).rivals.find(p=>p.opponent===y);
  assert.equal(pair.matches,3);assert.equal(pair.wins,1);assert.equal(pair.losses,1);assert.equal(pair.noContests,1);
  assert.equal(pair.average,4);assert.equal(pair.promotions[pid],3);
 }
 assert.ok(G.wrestlerTimeline(s,id).events.some(e=>e.kind==='ownership'&&e.agencyId===team.id));
 const snapshot=JSON.stringify(s.careerTimeline);s.history=[];s.feuds={};G.save();G.load();
 assert.equal(JSON.stringify(G.S.careerTimeline),snapshot);
 const legacy=JSON.parse(JSON.stringify(G.S));delete legacy.careerTimeline;legacy.week=5;G.S=legacy;
 const migrated=G.wrestlerTimeline(G.S,id);
 assert.equal(migrated.spells.length,1);assert.equal(migrated.spells[0].start,5);assert.ok(migrated.spells[0].partial);
 assert.equal(migrated.rivals.length,0,'no invented earlier head-to-head outcomes');
}
console.log('PASS CH4: real affiliations, symmetric head-to-head records, reload and migration');

// CH5: annual awards use a full season of settled bouts across the circuit, not
// just your own wrestlers. A single perfect match cannot win the annual MVP.
{
 const s=fresh(),pid='crown',id='rex',other='silas';
 const bout=(key,a,b,stars,winner='a')=>G.recordCareerBout(s,{id:key,week:G.abs(),pid,a:[a],b:[b],stars,winner});
 for(let i=0;i<6;i++){s.week=i+1;assert.ok(bout('award-main-'+i,id,other,4));}
 assert.ok(bout('award-perfect','dee','kit',5));
 assert.equal(bout('award-perfect','dee','kit',5),false);
 assert.ok(bout('award-nc','mara','lyra',5,null));
 // Skill gain is measured against the start of the season, before ageing.
 G.W(id).ring+=5;
 const result=G.settleAnnualAwards(s,1);
 assert.equal(result.complete,true);assert.equal(result.bouts,8);
 assert.equal(result.winners.find(x=>x.kind==='wrestler').ids[0],id);
 assert.equal(result.winners.find(x=>x.kind==='match').evidence.id,'award-perfect');
 assert.equal(result.winners.find(x=>x.kind==='improved').ids[0],id);
 assert.ok(!result.winners.some(x=>x.kind==='newcomer'),'one match is not enough for a newcomer award');
 assert.ok(G.careerMilestones(s,id).some(e=>e.kind==='award'&&e.award==='wrestler'));
 const snapshot=JSON.stringify(s.annualAwards);
 assert.equal(G.settleAnnualAwards(s,1),null);assert.equal(JSON.stringify(s.annualAwards),snapshot);
 G.save();G.load();assert.equal(JSON.stringify(G.S.annualAwards),snapshot);
 const legacy=JSON.parse(JSON.stringify(G.S));delete legacy.annualAwards;G.S=legacy;
 assert.equal(G.settleAnnualAwards(G.S,1).complete,false);
 assert.equal(G.annualAwards(G.S)[0].winners.length,0);
}
console.log('PASS CH5: evidence, eligibility, no-contest exclusion, duplicate receipts, awards persistence and incomplete seasons');

// CH6: sustained recorded success is honoured only after retirement.
{
 const s=fresh(),id='rex',opponent='silas',pid='crown',div=D.divisionOf(id);
 for(let week=1;week<=8;week++){
  s.week=week;
  for(let i=0;i<4;i++)assert.ok(G.recordCareerBout(s,{id:'hall-'+week+'-'+i,week:G.abs(),pid,a:[id],b:[opponent],winner:'a',stars:4}));
 }
 const belt=holder=>({holder,since:G.abs(),defences:0});
 let current=T.title(pid,div);
 for(let i=0;i<3;i++){
  G.recordTitleHistory(s,pid,div,current,belt(id),G.abs(),'match');
  current=belt(id);
  if(i===2)break;
  G.recordTitleHistory(s,pid,div,current,belt(opponent),G.abs(),'match');
  current=belt(opponent);
 }
 for(let i=0;i<5;i++)G.recordTitleHistory(s,pid,div,current,current,G.abs(),'match','win');
 G.recordTitleHistory(s,pid,div,current,current,G.abs(),'match','retention');
 assert.equal(G.reviewHallOfFame(s).length,0,'active wrestlers are not eligible');
 G.release(id);
 const world=root.OfficeWorldV4;
 world.markRetired(s,G.personnel(s,id),G.abs());
 world.markRetired(s,G.personnel(s,opponent),G.abs());
 const added=G.reviewHallOfFame(s);
 assert.equal(added.length,1);assert.equal(added[0].id,id);
 assert.equal(added[0].evidence.matches,32);assert.equal(added[0].evidence.titles,3);
 assert.equal(added[0].evidence.defences,5);assert.equal(added[0].evidence.average,4);
 assert.ok(added[0].evidence.reasons.includes('Championship legacy'));
 assert.ok(!s.hallOfFame.inductees[opponent],'retirement and ratings alone are insufficient');
 assert.ok(G.careerMilestones(s,id).some(e=>e.kind==='hall-of-fame'));
 const snapshot=JSON.stringify(s.hallOfFame);
 assert.equal(G.reviewHallOfFame(s).length,0);assert.equal(JSON.stringify(s.hallOfFame),snapshot);
 G.save();G.load();assert.equal(JSON.stringify(G.S.hallOfFame),snapshot);
 const legacy=JSON.parse(JSON.stringify(G.S));delete legacy.hallOfFame;
 legacy.careerMilestones.workers[id].events=legacy.careerMilestones.workers[id].events.filter(e=>e.kind!=='hall-of-fame');
 legacy.week=9;G.S=legacy;
 assert.equal(G.hallOfFame(G.S)[0].inductedWeek,9,'migration uses actual review date');
 assert.equal(G.hallOfFame(G.S)[0].retiredWeek,8);
}
console.log('PASS CH6: retirement, evidenced distinction, defence wins, idempotency, persistence and migration');

// CH7: scoped record holders come from permanent evidence, with ties.
{
 const s=fresh(),pid='crown',otherPid='dock',id='rex',opponent='silas',div=D.divisionOf(id);
 const bout=(key,p,a,b,stars,winner)=>G.recordCareerBout(s,{id:key,week:G.abs(),pid:p,a:[a],b:[b],stars,winner});
 for(let i=0;i<10;i++)assert.ok(bout('records-'+i,pid,id,opponent,4,'a'));
 assert.ok(bout('records-other',otherPid,'mara','lyra',5,'a'));
 const get=(key,scope={})=>G.allTimeRecords(s,scope).metrics.find(x=>x.key===key).holders;
 assert.equal(get('wins')[0].id,id);assert.equal(get('wins')[0].value,10);
 assert.equal(get('matches').length,2,'both wrestlers share the appearance record');
 assert.equal(get('best')[0].value,5);assert.equal(get('best',{pid})[0].value,4);
 assert.equal(get('best',{div:D.divisionOf('mara')})[0].value,5);
 assert.equal(get('average',{pid})[0].value,4);assert.equal(get('average',{pid:otherPid}).length,0);
 assert.equal(get('wins',{pid,div})[0].id,id);
 assert.equal(G.allTimeRecords(s,{pid,div:'tags'}).metrics.some(m=>m.key==='matches'),false);
 const current=T.title(pid,div),after={holder:id,since:G.abs(),defences:0};
 G.recordTitleHistory(s,pid,div,current,after,G.abs(),'match');
 G.recordTitleHistory(s,pid,div,after,after,G.abs(),'match','win');
 G.recordTitleHistory(s,pid,div,after,after,G.abs(),'match','retention');
 s.week+=4;
 assert.equal(get('titles',{pid,div})[0].id,id);
 assert.equal(get('defences',{pid,div})[0].value,1);
 assert.ok(get('reign',{pid,div}).some(x=>x.members.includes(id)&&x.value===4));
 G.release(id);root.OfficeWorldV4.markRetired(s,G.personnel(s,id),G.abs());
 assert.equal(get('wins')[0].id,id,'retirement does not erase records');
 const snapshot=JSON.stringify(G.allTimeRecords(s));
 s.history=[];G.save();G.load();
 assert.equal(JSON.stringify(G.allTimeRecords(G.S)),snapshot);
}
console.log('PASS CH7: scoped records, tied holders, minimum samples, title evidence and retirement');

// CH8: Ringfax and match context use only durable career evidence.
{
 const s=fresh(),pid='crown',id='rex',opp='silas';
 for(let i=0;i<10;i++)assert.ok(G.recordCareerBout(s,{id:'history-'+i,week:G.abs(),pid,a:[id],b:[opp],winner:'a',stars:4}));
 const before=JSON.stringify(s),facts=G.careerCommentary(s,id,opp,pid);
 assert.ok(facts.some(x=>x.includes('10 times')));
 assert.ok(facts.some(x=>x.includes('10 recorded wins')));
 assert.equal(JSON.stringify(s),before,'commentary snapshot is read-only');
 const rf=root.OfficeRingfax,pages=rf.build(s);
 for(const n of [510,511,512]){
  assert.ok(pages[n]);assert.ok(pages[n].subpages.every(rows=>rows.length<=17));
 }
 assert.ok(pages[100].lines.some(l=>l.text.includes('512 RECORD BOOK')));
 assert.ok(pages[512].lines.some(l=>l.text.includes('Most recorded wins')));
 assert.equal(JSON.stringify(s),before,'reading career history is read-only');
}
console.log('PASS CH8: career commentary snapshot and historical Ringfax pages');

// An explicitly announced two-out-of-three-falls programme payoff is signed
// once, retains its stipulation across future bookings and adds five minutes.
{
 const s=fresh(),wk=G.abs(),id='phase5-payoff';
 const o={id:'offer-'+id,pid:'crown',rid:'silas',slot:'main',finish:'lose_clean',
  eventAbs:wk+2,expiresAbs:wk+1,wid:'rex',boost:1.2,tag:'Programme',
  programme:{id,pid:'crown',wid:'rex',rid:'silas',type:'grudge',
   div:D.divisionOf('rex'),beats:[
    {at:wk+2,rid:'malik',slot:'feature',finish:'win_clean',done:false,cid:null},
    {at:wk+4,rid:'silas',slot:'main',finish:'lose_clean',blowoff:true,stip:'falls',done:false,cid:null}
   ],offered:wk,swerved:false}};
 s.offers.push(o);
 assert.equal(G.book(o.id,'rex'),null);
 const signed=s.futureBookings.find(c=>c.programme?.id===id&&c.programme.step===1);
 assert.ok(signed,'payoff booked in the future');
 assert.equal(signed.stip,'falls');
 assert.equal(signed.minutes,D.SLOTS.main.mins+10,'five minute blow-off extension and five minute fall extension');
 assert.equal(P.state(s.territory).live.find(p=>p.id===id).beats.at(-1).stip,'falls');
}
console.log('PASS Phase 5: idempotent results across the wrapper chain and stipulated programme payoffs');
