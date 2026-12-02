'use strict';
// Phase G5: multi-season tag balance. Plays seeded careers with tag teams on, through the
// production career, circuit and tag-match code, and reports:
//  - team survival: how long teams last, splits and formations, active teams per season;
//  - opponent variety: distinct opponents and the most-repeated pairing;
//  - title vacancies: weeks each tag belt sat vacant, and title changes;
//  - earnings per contract slot: what a wrestler earns per week in your tag team and as a singles worker;
//  - whether singles stays worthwhile next to tags.
//   node tools/tag-balance-audit.cjs [seasons=3] [seeds=3]
const {engine,check}=require('../tests/_world.cjs');
const PLAN={game:'story',leash:'script',talk:'none',tags:'normal'};

function run(seed,{seasons=3,mixed=true}={}){
 const {root:r,random}=engine(seed,null,{features:{tagTeams:true}});
 const G=r.OfficeGame,D=r.OfficeData,TT=r.OfficeTagTeams,B=r.OfficeTagBookings,C=r.OfficeTagCircuit,E=r.OfficeTagMatch;
 G.fresh();const s=G.S;s.cash=20000;
 const errors=[],weeks=seasons*16;
 const error=m=>{if(errors.length<20)errors.push('w'+G.abs()+': '+m);};
 // The stable: the two cheapest men form a team, the next two work singles.
 const men=s.free.filter(w=>D.divisionOf(w)==='men'&&!w.injury).sort((a,b)=>(a.fee+4*a.wage)-(b.fee+4*b.wage)||a.id.localeCompare(b.id)).slice(0,4).map(w=>w.id);
 for(const id of men)if(G.sign(id))error('could not sign '+id);
 const [x,y,...singles]=men;
 let team=TT.create(s,x,y,'Audit Pair').team;
 const tagIds=new Set([x,y]);
 const money={tag:0,tagMatches:0,singles:0,singlesMatches:0,tagSingles:0,tagSinglesMatches:0},wages={};
 for(const w of s.roster)wages[w.id]=w.wage;
 const slots={tag:{},singles:{}},fees={tag:[],singles:[]};
 const opp={player:{},circuit:{}},vacant={},changes={},active=[],seen=new Set();
 const pairKey=(a,b)=>[a,b].sort().join('|');
 const result=()=>({stars:2.25+Math.floor(random()*7)*.25,crowd:60,crowdPeak:80,outcome:'booked',botches:0,script:.9,
  adj:{purseMul:1,rep:0,trust:0,heat:0,morale:0},minutes:12,plan:'safe',stamina:60,injury:0,injuryPart:'shoulder',ignored:0,callsUsed:[],log:[]});
 const answer=()=>{for(let i=0;i<30;i++){const m=G.pending()[0];if(!m)break;
  // Keep the team together where a choice allows it; otherwise the last option, as the tests do.
  const o=m.options.find(o=>/talk|promise|keep|together|stay/i.test(o.id+' '+o.label))||m.options.at(-1);
  G.answer(m.id,o.id);if(!m.answer){G.answer(m.id,m.options[0].id);if(!m.answer){error('unanswered '+m.dtype);break;}}}};
 for(let i=0;i<weeks&&!s.over;i++){
  answer();
  const now=G.abs();
  // Your team: re-form with free members if it split, take the soonest tag offer.
  if(!['active','paused'].includes(TT.get(s,team.id)?.status)){
   const pair=[...tagIds].filter(id=>s.roster.some(w=>w.id===id)&&!s.tagTeams.teams.some(t=>['active','paused'].includes(t.status)&&t.members.includes(id)));
   if(pair.length===2){const t=TT.create(s,pair[0],pair[1],'Audit Pair '+now).team;if(t)team=t;}
  }
  // A keen tag manager: one tag match in any week the team has free.
  if(TT.get(s,team.id)?.status==='active')for(const o of B.offers(s,team.id).sort((a,b)=>a.eventAbs-b.eventAbs)){
   if((s.tagBookings.fixtures||[]).some(c=>c.status==='signed'&&c.a===team.id&&c.week===o.eventAbs))continue;
   if(B.book(s,o.key).booking){slots.tag[o.slot]=(slots.tag[o.slot]||0)+1;fees.tag.push(B.teamFee(s,o)/2);}
  }
  // Singles: book the soonest offer for a singles worker and settle it with a sampled result.
  for(const o of s.offers.slice().sort((a,b)=>a.eventAbs-b.eventAbs)){
   if(o.eventAbs>now+1||(B.isTagOffer&&B.isTagOffer(o)))continue;
   const w=s.roster.find(w=>(singles.includes(w.id)||mixed&&tagIds.has(w.id)&&!B.reserved?.(s,o.eventAbs)?.includes(w.id))&&D.divisionOf(w)===D.divisionOf(o.rid)&&G.availableAt(w,o.eventAbs)&&(!o.wid||o.wid===w.id)&&(!o.talk||o.talk.wid===w.id));
   if(w){const fee=G.purse(o,w);if(!G.book(o.id,w.id)){slots.singles[o.slot]=(slots.singles[o.slot]||0)+1;fees.singles.push(fee);}}
  }
  for(const c of s.card.slice())if(G.W(c.wid)&&G.F(c.rid)){
   const before=s.cash;G.applyResult(c,result());
   if(singles.includes(c.wid)){money.singles+=s.cash-before;money.singlesMatches++;}else{money.tagSingles+=s.cash-before;money.tagSinglesMatches++;}
  }
  for(const c of B.pending(s)){
   answer();B.plan(s,c.id,{...PLAN,starter:c.aMembers[0]});B.promoDone(s,c.id,null);
   const T=B.start(s,c.id);if(!T){error('tag match would not start');continue;}
   let k=0;while(!T.done&&k++<3000){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
   const before=s.cash;G.atomicSettlement(()=>B.settle(s,c.id));
   money.tag+=s.cash-before;money.tagMatches++;
   const k2=c.a+'>'+c.b;opp.player[k2]=(opp.player[k2]||0)+1;
   if(B.afterPending?.(s))B.afterSkip?.(s);
  }
  try{G.endWeek();}catch(e){error('endWeek '+e.message);break;}
  for(const m of s.territory.lastResults?.tagMatches||[]){const k=pairKey(m.a,m.b);opp.circuit[k]=(opp.circuit[k]||0)+1;}
  for(const pid of C.PROMOTIONS){
   const h=C.title(s,pid);if(!h?.holder)vacant[pid]=(vacant[pid]||0)+1;
  }
  const teams=s.tagTeams.teams;
  for(const t of teams)if(!seen.has(t.id))seen.add(t.id);
  if(i%16===15)active.push(teams.filter(t=>t.status==='active').length);
  if(i%8===7)for(const m of check(r,s,'g5 '+seed))error(m);
 }
 for(const h of s.tagCircuit.titleLog)if(h.to)changes[h.pid]=(changes[h.pid]||0)+1;
 const teams=s.tagTeams.teams,ended=teams.filter(t=>t.status==='split');
 const life=t=>{const f=t.history.find(h=>h.kind==='formed')?.at??0,e=t.history.filter(h=>h.kind==='split').at(-1)?.at;return (e??G.abs())-f;};
 const reps=Object.values(opp.circuit),playerReps=Object.values(opp.player);
 const slotWeeks=w=>weeks*(wages[w]?1:0);
 const wageOf=ids=>ids.reduce((n,id)=>n+(wages[id]||0),0);
 return {seed,weeks,errors,
  survival:{formed:teams.length,splits:ended.length,ai:teams.filter(t=>t.owner!=='player').length,
   medianLife:median(teams.map(life)),activeBySeason:active,
   splitReasons:count(ended.map(t=>(t.reason||'').replace(/[A-Z][a-z]+ /g,'').slice(0,40)))},
  variety:{circuitMatches:reps.reduce((a,b)=>a+b,0),circuitPairings:reps.length,maxRepeat:Math.max(0,...reps),
   playerMatches:playerReps.reduce((a,b)=>a+b,0),playerOpponents:Object.keys(opp.player).length,playerMaxRepeat:Math.max(0,...playerReps)},
  titles:{vacantWeeks:vacant,changes},
  earnings:{tagMatches:money.tagMatches,singlesMatches:money.singlesMatches,
   tagSinglesMatches:money.tagSinglesMatches,tagPerSlotWeek:+((money.tag+money.tagSingles)/2/weeks).toFixed(1),singlesPerSlotWeek:+(money.singles/Math.max(1,singles.length)/weeks).toFixed(1),
   tagPerMatchPerWrestler:+(money.tag/2/Math.max(1,money.tagMatches)).toFixed(1),singlesPerMatch:+(money.singles/Math.max(1,money.singlesMatches)).toFixed(1),
   tagWages:wageOf([x,y]),singlesWages:wageOf(singles),slots,feeAtSigning:{tagPerWrestler:median(fees.tag),singles:median(fees.singles)}},
  ladder:Object.fromEntries(C.PROMOTIONS.map(pid=>{const rows=C.rank(s,pid),me=rows.find(r=>r.owned);return [pid,me?me.position+'/'+rows.length+' score '+me.score+' ('+me.wins+'-'+me.losses+') top '+rows[0].score+' median '+rows[Math.floor(rows.length/2)].score:'-'];})),
  finalCash:s.cash,outcome:s.over?.reason||'active'};
}
function median(a){if(!a.length)return 0;a=a.slice().sort((x,y)=>x-y);return a[Math.floor(a.length/2)];}
function count(a){const o={};for(const x of a)o[x]=(o[x]||0)+1;return o;}
if(require.main===module){
 const seasons=Number(process.argv[2]||3),seeds=(process.argv[3]||'13,27,41').split(',').map(Number);
 const rows=seeds.map(seed=>run(seed,{seasons}));
 for(const r of rows)console.log(JSON.stringify(r));
 process.exitCode=rows.some(r=>r.errors.length)?1:0;
}
module.exports={run};
