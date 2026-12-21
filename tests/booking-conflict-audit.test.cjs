'use strict';
// M1C: booking conflict audit. One ledger per career (tests/_world.cjs
// bookingLedger) records every appearance on every show date: AI singles,
// AI tags, your singles and tags (all four tag workers), title and
// tournament fixtures, signed future dates and programme chapters. It is
// observed after the circuit settles and again after match night, so your
// own results are compared with the AI circuit of the same week.
// Real engines, offers, settlements and save/reload; no subsidised booking.
const assert=require('node:assert/strict');
const {engine,check,bookingLedger}=require('./_world.cjs');
const {promoBanks}=require('./_source.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const WEEKS=Number(process.env.M1C_WEEKS)||64;
// M1C_REPORT=1 measures instead of stopping at the first problem (before/after report).
const REPORT=process.env.M1C_REPORT==='1',clean=(list,m)=>REPORT?null:assert.deepEqual(list,[],m);

// The detector must fail on each kind of conflict it claims to find.
{
 const {root:r}=engine(43,null,{features:{tagTeams:true}});
 const G=r.OfficeGame,D=r.OfficeData;G.fresh();const s=G.S;s.cash=100000;
 assert.equal(G.sign('kit'),null);
 G.endWeek();
 const now=G.abs(),o=s.offers.find(o=>!o.programme&&o.eventAbs>now&&D.divisionOf(o.rid)===D.divisionOf('kit')&&(!o.wid||o.wid==='kit'));
 assert.ok(o,'a future singles offer to sign');
 assert.ok(!G.book(o.id,'kit'),'signs');
 const c=s.futureBookings.find(x=>x.rid===o.rid);assert.ok(c,'future reservation');
 const clean=bookingLedger(r,'clean');assert.deepEqual(clean.observe(s),[],'a real week is clean');
 const conflict=bookingLedger(r,'conflict'),x=json(s);
 x.territory.lastResults={week:c.eventAbs,matches:[{pid:'dock',a:c.rid,b:'someone'}],tagMatches:[]};
 assert.ok(conflict.observe(x).some(p=>p.includes(c.rid+' works')),'AI singles over a signed reservation');
 const tag=bookingLedger(r,'tag'),y=json(s);
 y.territory.lastResults={week:c.eventAbs,matches:[],tagMatches:[{id:'tag-x',participants:['a1','a2','b1',c.rid]}]};
 assert.ok(tag.observe(y).some(p=>p.includes(c.rid+' works')),'any of the four tag workers counts, not only the legal pair');
 const twice=bookingLedger(r,'twice'),z=json(s);z.history=[{cid:'h1',season:1,week:2,wid:'kit',rid:'a'},{cid:'h1',season:1,week:2,wid:'kit',rid:'a'}];
 assert.ok(twice.observe(z).some(p=>/recorded twice/.test(p)),'duplicate settlement');
 const moved=bookingLedger(r,'moved'),m=json(s);moved.observe(m);m.futureBookings.find(b=>b.id===c.id).eventAbs++;
 assert.ok(moved.observe(m).some(p=>/moved from/.test(p)),'a signed date cannot silently change');
 const over=bookingLedger(r,'over'),v=json(s);over.observe(v);
 v.futureBookings=v.futureBookings.filter(b=>b.id!==c.id);v.territory.lastResults={week:c.eventAbs,matches:[{pid:'dock',a:c.rid,b:'someone'}],tagMatches:[]};
 assert.ok(over.observe(v).some(p=>/was dropped/.test(p)),'a dropped reservation replaced by circuit work');
 // A recorded retirement is different from an overwritten reservation.
 assert.equal(G.sign('rex'),null,'second player for tag fixture');
 const tagBase=json(G.S);
 tagBase.card=[];tagBase.futureBookings=[];tagBase.history=[];tagBase.tagCircuit.results=[];
 tagBase.territory.lastResults={week:now,matches:[],tagMatches:[]};
 const fixture={id:'retirement-tag',week:now+1,status:'signed',aMembers:['kit','rex'],bMembers:['theo','gideon'],participants:['kit','rex','theo','gideon']};
 tagBase.tagBookings.fixtures=[fixture];
 const retired=json(tagBase),cancelled=retired.tagBookings.fixtures[0];
 cancelled.status='cancelled';cancelled.reason=G.personnel(retired,'gideon').name+' retired';
 retired.worldV4.contracts.gideon={owner:'retired',retiredWeek:fixture.week};
 retired.territory.lastResults={week:fixture.week,matches:[],tagMatches:[{id:'new-pair',participants:['theo','ivo','alina','felix']}]};
 const retirement=bookingLedger(r,'retirement');assert.deepEqual(retirement.observe(tagBase),[]);
 assert.deepEqual(retirement.observe(retired),[],'recorded rival retirement releases the surviving partner');
 assert.equal(retirement.stats.withdrawnReservations,1);assert.equal(retirement.stats.overwritten,0);
 const noReceipt=json(retired);noReceipt.tagBookings.fixtures=[];
 const lacksReceipt=bookingLedger(r,'missing receipt');lacksReceipt.observe(tagBase);
 assert.ok(lacksReceipt.observe(noReceipt).some(p=>p.includes('was dropped')),'retirement alone does not excuse a missing cancellation receipt');
 const wrongReason=json(retired);wrongReason.tagBookings.fixtures[0].reason='Unknown cancellation';
 const invalidReceipt=bookingLedger(r,'wrong reason');invalidReceipt.observe(tagBase);
 assert.ok(invalidReceipt.observe(wrongReason).some(p=>p.includes('was dropped')),'wrong cancellation reason is not excused');
 const unretired=json(retired);unretired.worldV4.contracts.gideon.owner='ai';
 const invalidStatus=bookingLedger(r,'still active');invalidStatus.observe(tagBase);
 assert.ok(invalidStatus.observe(unretired).some(p=>p.includes('was dropped')),'text alone is not retirement evidence');
 const double=json(retired);double.territory.lastResults.matches.push({pid:'dock',a:'theo',b:'mara'});
 const stillConflict=bookingLedger(r,'actual conflict');stillConflict.observe(tagBase);
 assert.ok(stillConflict.observe(double).some(p=>p.includes('theo works')),'real multiple bookings are still detected after retirement');
 console.log('PASS M1C detector: circuit over signed date, all four tag workers, duplicate settlement, moved date, overwritten reservation and evidenced retirement');
}

// Careers: singles-only with tag teams enabled, tag-only, two tag teams.
function career(seed,mode){
 const {root:r}=engine(seed,null,{features:{tagTeams:true}});
 const G=r.OfficeGame,D=r.OfficeData,B=r.OfficeTagBookings,TT=r.OfficeTagTeams,T=r.OfficeTerritory,E=r.OfficeMatch,TE=r.OfficeTagMatch;
 G.fresh();G.S.cash=100000;
 const ledger=bookingLedger(r,mode+' '+seed),must=(v,m)=>assert.ok(v,mode+' seed '+seed+' week '+G.abs()+': '+m);
 const counts={weeks:0,singles:0,tags:0,unitWeeks:0,offeredWeeks:0,workedUnitWeeks:0,forecasts:0,forecastSkipped:0,forecastDiffs:0,reloads:0};
 const teams=[];
 function answer(){for(let n=0;n<50;n++){const q=G.pending()[0];if(!q)return;for(const o of q.options){G.answer(q.id,o.id);if(q.answer)break;}must(q.answer,'decision '+q.dtype);}}
 const men=()=>G.S.free.filter(w=>D.divisionOf(w)==='men'&&!w.injury).sort((a,b)=>a.fee-b.fee);
 function staff(){
  const s=G.S,want=mode==='singles'?3:mode==='tag'?2:4;
  for(const f of men()){if(s.roster.length>=want)break;G.sign(f.id);}
  if(mode==='singles')return;
  for(let i=0;i<(mode==='multi'?2:1);i++){
   if(teams[i]&&['active','paused'].includes(TT.get(s,teams[i])?.status)){if(TT.get(s,teams[i]).status==='paused')TT.resume(s,teams[i]);continue;}
   const pair=s.roster.filter(w=>!TT.teamOf(s,w.id)&&!w.injury).slice(0,2);
   if(pair.length===2){const t=TT.create(s,pair[0].id,pair[1].id,'Audit pair '+i+' '+G.abs()).team;if(t)teams[i]=t.id;}
  }
 }
 function playTag(s,c,wk){
  must(B.plan(s,c.id,{game:'safe',talk:'calm',tags:'normal',starter:c.aMembers[wk%2]},{insist:true}).plan,'tag plan');
  const TP=r.OfficeTagPromo,st=TP.begin(s,c.id,{banks:promoBanks(...TP.bankIds(c))});
  for(let n=0;n<24&&st.stage!=='done';n++){const o=TP.choices(st)[0];must(o&&TP.choose(st,o.id),'tag promo');}
  B.promoDone(s,c.id,TP.result(st));
  const M=B.start(s,c.id);for(let n=0;n<9000&&!M.done;n++){if(M.M.decision&&!M.M.queue.length)TE.resolve(M,M.M.decision.options[0].id);TE.next(M);}
  must(M.done,'tag bout finished');G.atomicSettlement(()=>B.settle(s,c.id));
  const A=r.OfficeTagAfter;A.begin(s,c.id);
  for(let n=0;n<24;n++){const v=A.view(s,c.id);if(v.stage==='done')break;const o=v.options.find(o=>o.id==='none'||o.id==='walk')||v.options[0];must(o&&A.choose(s,c.id,o.id),'tag aftermath');}
  const cash=s.cash;must(B.settle(s,c.id).already,'no second tag settlement');assert.equal(s.cash,cash);counts.tags++;
 }
 function playSingles(s,c,wk){
  const w=G.W(c.wid),f=G.F(c.rid),p=G.P(c.pid),prep=G.matchPreparation(w);must(w&&f&&p,'singles contract');
  const P=r.OfficeStory.Graph,st=P.begin(c,w,f,G.feud(w.id,f.id));
  for(let n=0;n<24&&st.stage!=='done';n++){const o=P.choices(st.stage,st)[0];must(o,'singles promo');P.choose(st,o.id);}
  const M=E.create({cid:c.id,w:{...w,fatigue:Math.min(100,w.fatigue+prep.trainingFatigue)},f,p,slot:c.slot,minutes:c.minutes,finish:c.finish,stip:c.stip||null,seed:seed+wk*103+counts.singles,plan:{game:'safe',leash:'script',talk:'calm'},preparation:prep.preparation,promo:P.result(st),feudHeat:G.feud(w.id,f.id)?.heat||0,memory:r.OfficeMemory.context(w.id,f.id)});
  for(let n=0;n<9000&&!M.done;n++){if(M.decision&&!M.queue.length)E.resolve(M,M.decision.options[0].id);E.next(M);}
  must(M.done,'singles bout finished');G.applyResult(c,M.final);
  const cash=s.cash;G.applyResult(c,M.final);assert.equal(s.cash,cash,'no second singles settlement');counts.singles++;
 }
 for(let wk=0;wk<WEEKS&&!G.S.over;wk++){
  let s=G.S;const week=G.abs();
  answer();staff();
  for(const w of s.roster)if(!w.injury&&!w.program)G.setTraining(w.id,'rest');
  const tagged=new Set(teams.flatMap(id=>TT.get(s,id)?.status==='active'?TT.get(s,id).members:[]));
  // Opportunity: each unit (a team, or an untagged wrestler) has a current-date offer.
  for(const id of teams){const t=TT.get(s,id);if(t?.status!=='active')continue;counts.unitWeeks++;
   if(B.offers(s,id).some(o=>o.week===week||o.week===week+1))counts.offeredWeeks++;
   for(const o of B.offers(s,id).filter(o=>!o.tagProgramme&&o.week<=week+1).sort((a,b)=>a.week-b.week))if(B.book(s,o.id).booking)break;
  }
  if(mode==='singles')for(const w of s.roster.filter(w=>!tagged.has(w.id))){counts.unitWeeks++;
   if(s.offers.some(o=>!B.isTagOffer(o)&&!o.programme&&o.eventAbs<=week+1&&D.divisionOf(o.rid)===D.divisionOf(w)&&(!o.wid||o.wid===w.id)))counts.offeredWeeks++;
   for(const o of s.offers.filter(o=>!B.isTagOffer(o)&&o.eventAbs<=week+1).sort((a,b)=>a.eventAbs-b.eventAbs)){
    if((o.programme?o.programme.wid===w.id:true)&&D.divisionOf(o.rid)===D.divisionOf(w)&&G.availableAt(w,o.eventAbs)&&(!o.wid||o.wid===w.id)&&!G.book(o.id,w.id))break;
   }
  }
  clean(check(r,s,mode+' '+seed+' '+week));
  clean(ledger.observe(s));
  const units=new Set();
  for(const c of [...s.card,...B.pending(s)].sort((a,b)=>D.SLOTS[a.slot].rank-D.SLOTS[b.slot].rank)){
   answer();const tag=c.format==='tag';
   if(tag?!B.pending(s).some(x=>x.id===c.id):!s.card.some(x=>x.id===c.id))continue;
   if(tag){playTag(s,c,wk);units.add(c.a);}else{playSingles(s,c,wk);units.add(c.wid);}
  }
  counts.workedUnitWeeks+=units.size;
  clean(ledger.observe(s),'match night agrees with the circuit');
  answer();
  const history=s.history.map(h=>h.cid),cash=s.cash;
  must(G.save()!==false&&G.load(),'save and reload');s=G.S;counts.reloads++;
  assert.deepEqual(json(s.history.map(h=>h.cid)),json(history));assert.equal(s.cash,cash);
  clean(ledger.observe(s),'reload reintroduces no conflict');
  // The circuit as forecast from a copy, against the week as it settles.
  const copy=json(s),next=week+1,busy=new Set(copy.futureBookings.filter(c=>c.eventAbs===next).map(c=>c.rid));
  const plan=T.circuitPlan(copy,T.prepare(copy),next,busy);
  // As world-soak does: compare only when the circuit was given the same
  // reservations the forecast assumed, and not across a season break, where
  // retirements, intakes and contracts legitimately change the world.
  const Bk=r.OfficeBooking,decide=Bk.decide,ids=x=>JSON.stringify([...new Set(x)].sort());let committed=null;
  Bk.decide=function(world,territory,when,reserved,...rest){if(world===G.S&&when===next&&reserved===undefined&&committed===null)committed=ids(world.card.map(c=>c.rid));return decide.call(this,world,territory,when,reserved,...rest);};
  try{G.endWeek();}finally{Bk.decide=decide;}
  counts.weeks++;must(G.abs()===next,'advanced');
  const lr=G.S.territory.lastResults,key=m=>m.pid+'|'+m.a+'|'+m.b;
  if(copy.week===16||committed!==ids(busy))counts.forecastSkipped++;
  else{
   counts.forecasts++;
   const settled={bill:lr.matches.map(key).sort(),tags:(lr.tagMatches||[]).filter(m=>!m.player).map(m=>m.id).sort()};
   const forecast={bill:plan.bill.map(m=>D.PROMOS[m.i].id+'|'+m.a.id+'|'+m.b.id).sort(),tags:(plan.tags||[]).map(m=>m.id).sort()};
   if(JSON.stringify(settled)!==JSON.stringify(forecast)){counts.forecastDiffs++;
    console.log('M1C FORECAST DIFF '+JSON.stringify({mode,seed,week:next,onlySettled:{bill:settled.bill.filter(x=>!forecast.bill.includes(x)),tags:settled.tags.filter(x=>!forecast.tags.includes(x))},onlyForecast:{bill:forecast.bill.filter(x=>!settled.bill.includes(x)),tags:forecast.tags.filter(x=>!settled.tags.includes(x))}}));}
  }
  clean(check(r,G.S,mode+' '+seed+' '+next));
  clean(ledger.observe(G.S));
 }
 const s=G.S,C=r.OfficeTagCircuit;
 if(REPORT)return {seed,mode,outcome:s.over?.reason||'active',counts,ledger:ledger.stats,problems:ledger.problems.slice(0,8),cash:s.cash};
 // Belts and launch tournaments progress in every career.
 for(const pid of ['crown','union'])must(s.tagCircuit.tournaments[pid]?.status==='done'&&C.title(s,pid)?.holder,'launch tournament crowned '+pid);
 must(D.PROMOS.every(p=>D.DIVISION_ORDER.some(d=>s.territory.titles?.[p.id]?.[d]?.holder)),'singles belts held');
 return {seed,mode,outcome:s.over?.reason||'active',counts,ledger:ledger.stats,cash:s.cash};
}
const rows=[career(17,'singles'),career(43,'tag'),career(91,'multi')];
for(const x of rows){
 console.log('M1C CAREER '+JSON.stringify(x));
 if(REPORT)continue;
 const {counts:c,ledger:l}=x;
 assert.equal(x.outcome,'active',x.mode+' career survives');
 assert.equal(l.conflicts+l.overwritten+l.changed+l.duplicateSettlements,0,'zero incompatible bookings');
 assert.ok(l.aiSingles>=WEEKS*10&&(x.mode==='singles'||l.aiTags>=WEEKS),'AI promotions stay active '+JSON.stringify(l));
 assert.ok(c.offeredWeeks>=c.unitWeeks*.75,'booking opportunities for each unit '+JSON.stringify(c));
 assert.ok(c.workedUnitWeeks>=c.unitWeeks*.6,'units actually work '+JSON.stringify(c));
 assert.equal(c.forecastDiffs,0,'forecast and settled circuit agree '+JSON.stringify(c));
 assert.ok(c.forecasts>=WEEKS*.75,'most weeks are forecast-checked, not skipped '+JSON.stringify(c));
}
if(!REPORT)console.log('PASS M1C careers: singles-only, tag-only and two-team careers of '+WEEKS+' weeks with zero incompatible bookings');
