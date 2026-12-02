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
