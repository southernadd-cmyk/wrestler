'use strict';
// Phase F1: the partnership itself. Chemistry, each partner's trust in the other and each
// member's commitment, moved only by things that happened, once each, with the reason kept.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};
function boot(seed){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
function booked(seed,{finish=null,setup=null,plan={}}={}){
 const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
 let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(G.S,G.rand,{only:t.id});o=B.offers(G.S,t.id)[0];}
 const c=B.book(G.S,o.key).booking;while(G.abs()<c.week)G.endWeek();
 if(!B.pending(G.S).some(x=>x.id===c.id))return null;
 if(finish){c.finish=finish;c.winner=r.OfficeData.FINISHES[finish].win?c.a:c.b;}
 setup?.(r,G,c);
 B.plan(G.S,c.id,{...PLAN,starter:c.aMembers[0],...plan});B.promoDone(G.S,c.id,null);
 return {r,G,B,TT:r.OfficeTagTeams,t,c};
}
function play(b){
 const {r,G,B,c}=b,T=B.start(G.S,c.id);let n=0;
 while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
 const events=json(T.final.events);G.atomicSettlement(()=>B.settle(G.S,c.id));
 return {res:G.S.tagCircuit.results.find(x=>x.id===c.id),events};
}
const snap=t=>json({chemistry:t.chemistry,trust:t.trust,commitment:t.commitment});

// Defaults, once-only changes, bounds and reasons.
{
 const r=boot(43),G=r.OfficeGame,TT=r.OfficeTagTeams;G.sign('kit');G.sign('sol');
 const t=TT.create(G.S,'kit','sol','Our Pair').team;TT.rel(t);
 assert.deepEqual(snap(t),{chemistry:35,trust:{kit:60,sol:60},commitment:{kit:65,sol:65}},'a new partnership starts neutral');
 assert.deepEqual(json(TT.relate(G.S,t,{trust:{kit:5}},'A test.','x')),{trust:{kit:5}});
 assert.equal(TT.relate(G.S,t,{trust:{kit:5}},'A test.','x'),null,'the same cause moves it once');
 TT.relate(G.S,t,{chemistry:500,commitment:{sol:-500}},'Bounds.','y');
 assert.equal(t.chemistry,100);assert.equal(t.commitment.sol,0);assert.equal(t.trust.sol,60,'trust is directional');
 assert.equal(t.reasons[0].text,'Bounds.');
 G.save();G.load();assert.deepEqual(snap(TT.get(G.S,t.id)),snap(t),'the partnership survives a reload');
 console.log('PASS partnership: neutral start, directional trust, once per cause, bounded, reasons kept, saved');
}

// A tag match moves them: chemistry from the match and its teamwork, commitment from the
// result, the fall-taker's commitment, and trust from saves.
{
 let played=0,saves=0,falls=0;
 for(let seed=1;seed<=24&&played<8;seed++){
  const b=booked(seed,{finish:seed%2?'win_clean':'lose_clean'});if(!b)continue;
  const {G,TT,c}=b,t=TT.get(G.S,c.a);TT.rel(t);const before=snap(t);
  const {res,events}=play(b),after=snap(TT.get(G.S,c.a));
  const stars=Number(res.stars)||0,won=res.winner===c.a,mine=events.filter(e=>e.side==='w');
  const clicked=Math.min(3,mine.filter(e=>e.id==='double_team'||e.id==='tag_contact'&&e.hot).length);
  const chem=(stars>=3.5?3:stars>=2.5?2:stars>=1.5?1:-1)+clicked;
  assert.equal(after.chemistry,Math.max(0,Math.min(100,before.chemistry+chem)),'chemistry follows the match at seed '+seed);
  const fall=!won&&res.winner&&c.aMembers.includes(res.loser)?res.loser:null;
  for(const id of c.aMembers){
   const d=won?2:res.winner?-1:0;const expect=before.commitment[id]+d-(fall===id?1:0);
   assert.equal(after.commitment[id],expect,'commitment follows the result for '+id+' at seed '+seed);
   const saved=Math.min(8,mine.filter(e=>e.id==='partner_save'&&e.defender===id).length*4);
   assert.equal(after.trust[id],Math.min(100,before.trust[id]+saved),'a save is remembered by the one saved');
   if(saved)saves++;
  }
  if(fall)falls++;
  assert.ok(TT.get(G.S,c.a).reasons.length>0,'the reason is kept');
  assert.deepEqual(check(b.r,G.S,'partnership '+seed),[]);played++;
 }
 assert.ok(played>=6&&falls>0,'matches played ('+played+', '+falls+' falls, '+saves+' saves)');
 console.log('PASS a tag match moves chemistry, commitment and trust: '+played+' matches, '+falls+' falls taken, '+saves+' saves remembered');
}

// After the bell: protecting, blaming and walking out move trust; an agreed turn does not.
{
 let protect=0,blame=0;
 for(let seed=1;seed<=30&&(protect<1||blame<1);seed++){
  const b=booked(seed,{finish:'lose_clean'});if(!b)continue;const {G,TT,r,c}=b,TA=r.OfficeTagAfter;
  const {res}=play(b);if(!c.aMembers.includes(res.loser))continue;
  const st=TA.begin(G.S,c.id);if(st.stage!=='choose')continue;
  const fallen=res.loser,mate=c.aMembers.find(m=>m!==fallen),before=snap(TT.get(G.S,c.a));
  const call=protect<1?'protect':'blame';assert.ok(TA.choose(G.S,c.id,call));
  const after=snap(TT.get(G.S,c.a)),hurt=!!res.condition?.[fallen]?.injury;
  if(call==='protect'){assert.equal(after.trust[fallen],Math.min(100,before.trust[fallen]+(hurt?10:8)));assert.equal(after.commitment[fallen],Math.min(100,before.commitment[fallen]+3));protect++;}
  else{assert.equal(after.trust[fallen],Math.max(0,before.trust[fallen]-10),'the blamed partner trusts less');assert.equal(after.commitment[fallen],Math.max(0,before.commitment[fallen]-4));
   const walked=TA.view(G.S,c.id).log.some(l=>/walk out and leave/.test(l));if(walked)assert.ok(after.trust[mate]<=before.trust[mate]-8,'a walk-out costs the other way too');blame++;}
 }
 assert.ok(protect>=1&&blame>=1,'after-bell calls exercised');
 let turned=0;
 for(const seed of [43,17,91,11]){
  const b=booked(seed,{setup:(r,G,c)=>{for(const m of c.aMembers)G.W(m).ego=40;},plan:{turn:'kit'}});if(!b||b.c.plan?.turn!=='kit')continue;
  const {G,TT,r,c}=b;play(b);const before=snap(TT.get(G.S,c.a));r.OfficeTagAfter.begin(G.S,c.id);
  assert.deepEqual(snap(TT.get(G.S,c.a)).trust,before.trust,'an agreed turn leaves backstage trust alone');turned++;
 }
 assert.ok(turned>=1,'agreed turns checked ('+turned+')');
 console.log('PASS after the bell: protect and blame move trust and commitment; '+turned+' agreed turns leave trust alone');
}

// Chemistry in the ring: a small, bounded edge for double-teams and saves.
{
 const r=boot(43),G=r.OfficeGame,s=G.S,E=r.OfficeTagMatch,[a,b]=s.tagTeams.teams;
 const fixture=(seed,chem)=>({cid:'x'+seed,seed,p:json(s.promoters[0]),slot:'main',minutes:16,finish:'win_clean',
  teams:[a,b].map(t=>({id:t.id,name:t.name,chemistry:chem,members:t.members.map(id=>({...r.OfficeTagCircuit.worker(s,id),fatigue:10}))}))});
 const count=chem=>{let n=0;for(let seed=1;seed<=30;seed++){const T=E.create(fixture(9000+seed,chem));let k=0;while(!T.done&&k++<2500){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}n+=T.events.filter(e=>e.id==='double_team'||e.id==='partner_save').length;}return n;};
 const low=count(0),mid=count(50),high=count(100);
 assert.ok(high>mid&&mid>low,'better chemistry, more teamwork ('+low+' / '+mid+' / '+high+')');
 const T=E.create(fixture(1,50)),U=E.create({...fixture(1,50),teams:fixture(1,50).teams.map(({chemistry,...t})=>t)});
 assert.deepEqual(json(T.chem),json(U.chem),'no chemistry is the neutral 50, as before');
 console.log('PASS chemistry in the ring: double-teams and saves '+low+' / '+mid+' / '+high+' at chemistry 0 / 50 / 100');
}

// The circuit's own bouts build its teams too.
{
 const r=boot(17),G=r.OfficeGame,TT=r.OfficeTagTeams;
 const before=Object.fromEntries(G.S.tagTeams.teams.map(t=>[t.id,TT.rel(t).chemistry]));
 for(let w=0;w<6;w++)G.endWeek();
 const moved=G.S.tagTeams.teams.filter(t=>t.owner!=='player'&&TT.rel(t).chemistry!==before[t.id]&&t.reasons.length);
 assert.ok(moved.length>=2,'circuit teams build chemistry from their own bouts ('+moved.length+')');
 assert.deepEqual(check(r,G.S,'circuit partnerships'),[]);
 console.log('PASS the circuit: '+moved.length+' rival teams changed through their own matches');
}
