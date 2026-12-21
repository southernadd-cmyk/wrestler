'use strict';
// A whole career with every system switched on, played the way a player would, checked every week.
// Used by tests/world-soak.test.cjs (a few seeds, in CI) and tools/world-sweep.cjs (many seeds, by hand).
// Match nights are played as results, not full bouts: this is about how the systems around the
// matches interact. Seeded clock and Math.random, so a seed always plays the same career.
const vm=require('node:vm');
const {script}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');

function engine(seed,sourceTransform=null,{features=null}={}){
 let r=seed>>>0||1;const random=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296;};
 const math=Object.create(Math);math.random=random;
 const FixedDate=class extends Date{static now(){return 1700000000000+seed*977;}};
 const store=new Map(),root={addEventListener(){},...(features?{OfficeFeatures:{...features}}:{})};
 vm.runInNewContext(sourceTransform?sourceTransform(script.slice(0,cut)):script.slice(0,cut),{window:root,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},Date:FixedDate,Math:math,JSON,console});
 return {root,random};
}

// Everything that must hold after every week. Returns a list of problems (empty when all is well).
function check(root,s,label){
 const {OfficeData:D,OfficeTerritory:T}=root,out=[],bad=m=>out.push(label+': '+m);
 const t=s.territory,w=s.worldV4,owned=new Set(s.roster.map(x=>x.id));
 // The circuit's matches this week.
 const res=t.lastResults?.matches||[],seen=new Set(),per={};
 for(const m of res){
  for(const id of [m.a,m.b]){if(seen.has(id))bad('works twice in one week: '+id);seen.add(id);if(owned.has(id))bad('your wrestler booked by the circuit: '+id);}
  if(D.divisionOf(m.a)!==D.divisionOf(m.b))bad('cross-division match '+m.a+' v '+m.b);
  if(![m.a,m.b].includes(m.winner))bad('winner not in the match');
  per[m.pid+m.div]=(per[m.pid+m.div]||0)+1;
 }
 for(const [k,n] of Object.entries(per))if(n>2)bad(n+' matches in '+k);
 // Contracts, rosters and the market agree.
 for(const x of s.roster)if(w.contracts[x.id]?.owner!=='player')bad('roster wrestler without a player contract: '+x.id);
 for(const [id,c] of Object.entries(w.contracts)){
  if(c.owner==='player'&&!owned.has(id))bad('player contract, not in the roster: '+id);
  if(c.owner==='ai'){const teams=t.teams.filter(x=>x.roster.includes(id));if(teams.length!==1||teams[0].id!==c.agencyId)bad('agency contract not on exactly its own roster: '+id);}
  if(c.owner==='market'&&!s.free.some(x=>x.id===id))bad('market contract missing from free agents: '+id);
  if(c.owner==='retired'&&(owned.has(id)||s.free.some(x=>x.id===id)||t.teams.some(x=>x.roster.includes(id))))bad('retired wrestler still available: '+id);
 }
 for(const x of t.teams){if(x.roster.length>12)bad(x.name+' over its cap');for(const id of x.roster)if(w.contracts[id]?.owner!=='ai')bad('rostered without an agency contract: '+id);}
 if(s.roster.length>5)bad('more than five contracts');
 // Belts are held by somebody who can hold them.
 for(const p of D.PROMOS)for(const div of D.DIVISION_ORDER){
  const h=t.titles?.[p.id]?.[div]?.holder;if(!h)continue;
  if(D.divisionOf(h)!==div)bad('belt in the wrong division: '+p.id+div);
 }
 // Programmes: every unplayed date is still booked; chapters settle once and stay in range.
 const rangeArc=(a,id)=>{
  if(!Number.isFinite(a.momentum)||a.momentum<0||a.momentum>100)bad('programme arc momentum out of range: '+id);
  const seen=new Set();for(const chapter of a.timeline||[]){
   if(seen.has(chapter.step))bad('programme chapter settled twice: '+id+' step '+chapter.step);
   seen.add(chapter.step);
   if(!Number.isFinite(chapter.delta)||!Number.isFinite(chapter.stars))bad('bad programme chapter result: '+id);
  }
 };
 for(const prog of [...(t.programmes?.live||[]),...(t.programmes?.done||[])]){
  if(prog.arc){
   rangeArc(prog.arc,prog.id);
  }
  if(prog.status)continue;
  if(!owned.has(prog.wid))bad('live programme for a wrestler you no longer have: '+prog.id);
  const booked=new Set([...s.card,...s.futureBookings].map(c=>c.id));
  for(const b of prog.beats)if(!b.done&&!b.missed&&b.at>=T.absWeek(s)&&!booked.has(b.cid))bad('programme date lost its booking: '+prog.id);
 }
 // Numbers stay in range.
 const range=(v,a,b,what)=>{if(!Number.isFinite(v)||v<a||v>b)bad(what+' out of range: '+v);};
 range(s.cash,-1e6,1e7,'cash');range(s.rep,0,100,'reputation');
 for(const p of s.promoters){range(p.trust,0,100,'trust '+p.id);const base=D.PROMOS.find(x=>x.id===p.id).reach;range(p.reach,base-12,base+12,'reach '+p.id);}
 for(const x of s.roster)for(const k of ['ring','mic','psych','safe','heat','morale','fatigue','loyal'])range(x[k],0,100,x.id+'.'+k);
 for(const [id,e] of Object.entries(s.ambitions?.w||{}))range(e.sat,0,100,'satisfaction '+id);
 for(const [pid,f] of Object.entries(t.business||{}))if(f&&typeof f==='object'&&'crowd' in f){range(f.crowd,5,100,'crowd '+pid);range(f.buzz,0,100,'buzz '+pid);if(!Number.isFinite(f.money))bad('money '+pid);}
 for(const a of Object.values(w.agencies))if(!Number.isFinite(a.cash))bad('agency cash');
 const raw=JSON.stringify(s);
 if(/\bNaN\b|"undefined"|\[object Object\]/.test(raw))bad('corrupted value in the save');
 return out;
}

// Play one career for `weeks` weeks. Returns {problems, stats}. `hook(root)` runs before the career
// starts, for diagnostics (tools can wrap engine functions).
function play(seed,weeks=48,hook=null,realBout=null,sourceTransform=null){
 const {root,random}=engine(seed,sourceTransform);
 if(hook)hook(root);
 const {OfficeData:D,OfficeGame:G,OfficeTerritory:T,OfficeApproaches:X,OfficeAfter:A,OfficeRingside:R}=root;
 const pick=n=>Math.floor(random()*n);
 const problems=[],stats={weeks:0,matches:0,programmes:0,approaches:0,joined:0,bids:0,sold:0,released:0,predicted:0,skipped:0,breaks:0,predictionReservationChanges:0,predictionPostBookingChanges:0,predictionUnavailable:0,decisions:0,titleChanges:0,raids:0,struggling:0,afters:0,callouts:0,arcs:0,corners:0,stipAsks:0,stips:0,signings:0,mouths:0};
 G.fresh();const s=G.S;s.cash+=6000;
 const ledger=bookingLedger(root,'seed '+seed);stats.ledger=ledger.stats;
 const fin=()=>{const roll=random();return {stars:Math.round((1.5+random()*3)*4)/4,crowd:45+pick(40),crowdPeak:60+pick(35),outcome:roll<.02?'double':roll<.05?'nc':roll<.07?'dq':'booked',finishRoute:roll>=.05&&roll<.07?'dq_cheap':null,botches:pick(3),script:.6+random()*.4,
  adj:{purseMul:1,rep:0,trust:0,heat:0,morale:0},minutes:8+pick(14),plan:['brawl','story','technical','spots','safe'][pick(5)],stamina:20+pick(60),injury:random()<.05?1+pick(3):0,injuryPart:'shoulder',ignored:0,callsUsed:[],log:[]};};
 for(let wk=0;wk<weeks&&!s.over;wk++){
  const label=`seed ${seed} week ${T.absWeek(s)}`;
  // Sign while there is room and money.
  for(const f of s.free.slice().sort((a,b)=>a.fee-b.fee)){if(s.roster.length>=4)break;if(s.cash-f.fee>=1500)G.sign(f.id);}
  // Now and then, approach a rival stable's wrestler who wants out.
  if(wk%4===2&&s.roster.length<5&&X){
   const target=X.stables().flatMap(x=>x.wrestlers).find(x=>x.mood==='Wants out'&&!x.cooldown&&s.cash-x.fee>=1000);
   if(target){const res=X.approach(target.id);if(!res.error){stats.approaches++;if(res.ok)stats.joined++;}}
  }
  // Now and then, let somebody go.
  if(wk%13===12&&s.roster.length>=3){const x=s.roster.slice().sort((a,b)=>a.heat-b.heat)[0];G.release(x.id);stats.released++;}
  // Answer every decision, with a different choice each time.
  for(let guard=0;guard<20;guard++){
   const m=G.pending()[0];if(!m)break;
   if(m.dtype==='agent_bid')stats.bids++;
   const order=m.options.slice().sort(()=>random()-.5);
   for(const o of order){G.answer(m.id,o.id);if(m.answer)break;}
   if(!m.answer){problems.push(label+': a decision could not be answered: '+m.dtype);break;}
   if(m.dtype==='agent_bid'&&(m.answer==='accept'||!G.W(m.args[0])))stats.sold++;
   stats.decisions++;
  }
  // Now and then, ask a promoter for a stipulation.
  if(wk%4===0&&s.focus>0&&root.OfficeStips){
   const o=s.offers.find(x=>!x.programme&&!x.stip&&!x.talk&&s.roster.some(w=>D.divisionOf(w)===D.divisionOf(x.rid)&&G.availableAt(w,x.eventAbs)&&(!x.wid||x.wid===w.id)));
   const w=o&&s.roster.find(w=>D.divisionOf(w)===D.divisionOf(o.rid)&&G.availableAt(w,o.eventAbs)&&(!o.wid||o.wid===w.id));
   if(w){const kinds=Object.keys(root.OfficeStips.STIPS);if(!G.talkMove(o.id,w.id,'ask:stip:'+kinds[pick(kinds.length)]).error){G.talkMove(o.id,w.id,'arg:'+['crowd','reliability','trade'][pick(3)]);if(o.talk?.proposal)G.talkMove(o.id,w.id,'reply:accept');stats.stipAsks++;if(o.stip)stats.stips++;}}
  }
  // Sign programmes; book this week's and next week's work.
  for(const o of s.offers.filter(x=>x.programme)){if(!G.book(o.id,o.wid))stats.programmes++;}
  for(const o of s.offers.slice()){
   if(o.programme||o.eventAbs>T.absWeek(s)+1)continue;
   const x=s.roster.find(w=>D.divisionOf(w)===D.divisionOf(o.rid)&&G.availableAt(w,o.eventAbs)&&(!o.wid||o.wid===w.id));
   if(x)G.book(o.id,x.id);
  }
  // Match night.
  for(const c of s.card.slice()){if(G.W(c.wid)){
   const w=G.W(c.wid),o=G.F(c.rid),f=realBout?realBout(root,c,w,o,random):fin();
   // The big matches start at a table: a signing, played one way or another, goes in as the promo.
   const Sg=root.OfficeSigning;
   if(!realBout&&Sg&&w&&o&&Sg.eligible(c)){const st=Sg.begin(c,w,o,G.P(c.pid));for(const R of Sg.ROUNDS)Sg.choose(st,R.options[pick(R.options.length)].id);f.promo=Sg.result(st);stats.signings++;}
   // Otherwise, now and then, a promo with a stablemate doing the talking.
   else if(!realBout&&root.OfficeMouthpiece&&w&&o&&random()<.35){const m=root.OfficeMouthpiece.candidates(c,w).find(x=>!x.refuse);
    if(m){const Mic=root.OfficeMic,st=Mic.begin(c,w,o,G.feud(w.id,o.id),null,G.P(c.pid),{mouth:m});while(st.stage!=='done'){const ch=Mic.choices(st);Mic.choose(st,ch[pick(ch.length)].id);}f.promo=Mic.result(st);stats.mouths++;}}
   // Choose a programme direction before the bell; the resulting promo and bout judge it.
   if(!realBout&&c.programme&&root.OfficeProgrammeArcs){const Aarc=root.OfficeProgrammeArcs,choices=Aarc.options(c)?.choices||[];
    Aarc.prepare(c,choices[pick(choices.length)]?.id,f.promo);}
   G.applyResult(c,f);stats.matches++;
   if(c.programme&&root.OfficeProgrammeArcs?.record(c.programme.id)?.arc?.timeline.some(x=>x.cid===c.id))stats.arcs++;
   // At ringside: somebody from the stable, with a job that went one way or the other.
   const mate=!realBout&&R&&w&&o&&R.seconds(c,w,o).find(x=>!x.refuse);
   if(mate){const job=mate.jobs[pick(mate.jobs.length)],roll=random();
    R.settle(c,{sheet:{corner:{id:mate.id,job,cid:c.id,fired:job==='support'||roll<.9,ok:roll<.6,ejected:roll>=.6&&roll<.85,hurtRef:job==='refbump'&&roll>=.85,lift:3}}});stats.corners++;}
   // After the bell: the angle, chosen with the result known, then something said on the microphone.
   // One draw for the angle either way, so the soak's random sequence does not depend on the stage.
   if(A&&w&&o){const st=A.begin(c,f),angles=A.angleOptions(st),k=pick(Math.max(1,angles.length));
    if(st.stage==='angle')A.choose(st,angles[k].id);
    const opts=A.micOptions(st);
    if(opts.length){A.speak(st,opts[pick(opts.length)].id);stats.afters++;if(st.call?.ok)stats.callouts++;}}
  }}
  s.card=s.card.filter(c=>G.W(c.wid));
  for(const p of ledger.observe(s))if(!problems.includes(p))problems.push(p);
  // Predict next week's circuit from a copy, as the start screen does; then play the week.
  const copy=JSON.parse(JSON.stringify(s)),next=T.absWeek(s)+1;
  const busy=new Set((copy.futureBookings||[]).filter(c=>c.eventAbs===next).map(c=>c.rid));
  let predicted=null;
  try{predicted=T.circuitBill(copy,T.prepare(copy),next,busy);}catch(e){problems.push(label+': prediction threw '+e.message);}
  // Compare the reservation set actually supplied to the circuit booker,
  // not the card after subsequent circuit injuries, raids or cancellations.
  const B=root.OfficeBooking,decide=B?.decide;
  const key=ids=>JSON.stringify([...new Set(ids)].sort());
  let committed=null;
  if(B&&decide)B.decide=function(world,territory,week,reserved,...args){
   const live=world===s&&territory===s.territory&&week===next&&territory.week===next&&territory.lastResults?.week===next&&reserved===undefined;
   if(live&&committed===null)committed={busy:key(world.card.map(c=>c.rid))};
   const result=decide.call(this,world,territory,week,reserved,...args);
   if(live&&committed&&!committed.bill)committed.bill=result.bill.map(m=>m.pid+'|'+m.a.id+'|'+m.b.id).sort();
   return result;
  };
  try{G.endWeek();}catch(e){problems.push(label+': endWeek threw '+e.message);break;}
  finally{if(B&&decide)B.decide=decide;}
  stats.weeks++;
  const played=(s.territory.lastResults?.matches||[]).map(m=>m.pid+'|'+m.a+'|'+m.b).sort();
  const actualBusy=key(s.card.map(c=>c.rid));
  if(!committed?.bill||s.territory.lastResults?.week!==next){
   stats.predictionUnavailable++;
   stats.skipped++;
   problems.push(label+': missing committed circuit booking evidence');
  }else{
   if(JSON.stringify(played)!==JSON.stringify(committed.bill))problems.push(label+': committed circuit card differs from settled results');
   if(actualBusy!==committed.busy)stats.predictionPostBookingChanges++;
   if(copy.week===16){stats.breaks++;stats.skipped++;}
   else if(key(busy)!==committed.busy){
    // Training injuries, retirements or other intervening availability changes
    // may invalidate the pre-week prediction. Keep these visible, not counted as passes.
    stats.predictionReservationChanges++;stats.skipped++;
    if(process.env.OFFICE_PREDICTION_DIAGNOSTICS==='1')console.log('PREDICTION RESERVATIONS '+JSON.stringify({seed,week:next,forecast:JSON.parse(key(busy)),atBooking:JSON.parse(committed.busy),after:JSON.parse(actualBusy)}));
   }else if(predicted){
    stats.predicted++;
    if(JSON.stringify(played)!==JSON.stringify(predicted.map(m=>m.pid+'|'+m.a.id+'|'+m.b.id).sort()))problems.push(label+': the start screen predicted a different circuit card');
   }else{stats.predictionUnavailable++;stats.skipped++;}
  }
  problems.push(...check(root,s,`seed ${seed} week ${T.absWeek(s)}`));
  for(const p of ledger.observe(s))if(!problems.includes(p))problems.push(p);
  if(problems.length>20)break;
 }
 const lines=s.territory.reports.flatMap(r=>r.lines);
 stats.titleChanges=(s.territory.titleLog||[]).filter(l=>l.how==='match').length;
 stats.raids=lines.filter(l=>/exclusive deal/.test(l)).length;
 stats.struggling=lines.filter(l=>/is struggling/.test(l)).length;
 // The save survives a load and another week.
 try{
  const saved=JSON.parse(JSON.stringify(s));G.S=saved;
  if(!G.S||G.S.week!==saved.week)problems.push(`seed ${seed}: the save did not load`);
  else{G.S.card=[];G.endWeek();problems.push(...check(root,G.S,`seed ${seed} after reload`));}
 }catch(e){problems.push(`seed ${seed}: reload threw `+e.message);}
 return {problems,stats};
}

// M1C: who works each show date, across every format. One ledger per career,
// observed after the circuit settles and again after match night, so a
// player result is compared with the AI circuit of the same week. Settled
// results and signed reservations share one key per match (the contract id),
// so a reservation that becomes a result is the same appearance, never two.
// Tag fixtures count all four wrestlers, not only those legal at the bell.
function bookingLedger(root,label='ledger'){
 const G=root.OfficeGame,abs=s=>(s.season-1)*16+s.week,weeks=new Map(),signed=new Map(),flagged=new Set(),problems=[];
 const stats={observations:0,aiSingles:0,aiTags:0,playerSingles:0,playerTags:0,reservations:0,settledReservations:0,withdrawnReservations:0,conflicts:0,overwritten:0,changed:0,duplicateSettlements:0};
 const counted=new Set(),count=(key,field)=>{if(!counted.has(field+"|"+key)){counted.add(field+"|"+key);stats[field]++;}};
 const bad=(key,m)=>{if(flagged.has(key))return;flagged.add(key);problems.push(label+': '+m);};
 function add(week,ids,key,what){
  if(!Number.isInteger(week))return;
  const at=weeks.get(week)||new Map();weeks.set(week,at);
  if(new Set(ids.filter(Boolean)).size!==ids.filter(Boolean).length)bad('self:'+key,'week '+week+': '+what+' names a wrestler twice');
  for(const id of ids.filter(Boolean)){
   const keys=at.get(id)||new Map();at.set(id,keys);keys.set(key,what);
   if(keys.size>1){stats.conflicts+=flagged.has(week+':'+id)?0:1;bad(week+':'+id,'week '+week+': '+id+' works '+[...keys.values()].join(' and '));}
  }
 }
 function observe(s){
  stats.observations++;
  const now=abs(s),lr=s.territory?.lastResults,mine=new Set((s.roster||[]).map(w=>w.id));
  const cids=(s.history||[]).map(h=>h.cid),settled=new Set(cids),results=new Set((s.tagCircuit?.results||[]).map(r=>r.id));
  if(settled.size!==cids.length){stats.duplicateSettlements++;bad('dup-history:'+now,'week '+now+': a match result is recorded twice');}
  if(results.size!==(s.tagCircuit?.results||[]).length){stats.duplicateSettlements++;bad('dup-tag:'+now,'week '+now+': a tag result is recorded twice');}
  // Signed reservations, including programme chapters and title or tournament fixtures.
  const live=new Map();
  for(const c of [...(s.card||[]),...(s.futureBookings||[])])live.set(c.id,{week:c.eventAbs,ids:[c.wid,c.rid],own:[c.wid],rival:[c.rid],what:'signed singles '+c.id});
  for(const c of s.tagBookings?.fixtures||[])if(c.status==='signed')live.set(c.id,{week:c.week,ids:c.participants.slice(),own:c.aMembers.slice(),rival:c.bMembers.slice(),what:'signed tag '+c.id});
  // Withdrawn without a result: it no longer occupies the date.
  const withdrawn=[];
  for(const [id,c] of signed){
   if(live.has(id))continue;
   if(settled.has(id)||results.has(id)){stats.settledReservations++;continue;}
   stats.withdrawnReservations++;withdrawn.push([id,c]);
   for(const keys of weeks.get(c.week)?.values()||[])keys.delete('match:'+id);
  }
  if(lr&&Number.isInteger(lr.week)){
   for(const m of lr.matches||[]){const key='ai:'+lr.week+':'+m.pid+':'+m.a+':'+m.b;add(lr.week,[m.a,m.b],key,'AI singles '+m.pid+' '+m.a+' v '+m.b);count(key,'aiSingles');}
   for(const m of lr.tagMatches||[]){const key='match:'+m.id;add(lr.week,m.participants||[],key,(m.player?'player tag ':'AI tag ')+m.id);if(!m.player)count(key,'aiTags');}
  }
  // Settled player matches, singles and tag.
  for(const h of s.history||[]){
   const tag=h.format==='tag',key='match:'+h.cid;
   add(abs(h),tag?h.participants||[]:[h.wid,h.rid],key,(tag?'player tag ':'player singles ')+h.cid);
   count(key,tag?'playerTags':'playerSingles');
  }
  for(const [id,c] of live){
   add(c.week,c.ids,'match:'+id,c.what);count('match:'+id,'reservations');
   const was=signed.get(id);
   if(was&&(was.week!==c.week||was.ids.join('|')!==c.ids.join('|'))){stats.changed++;bad('changed:'+id,'week '+now+': '+c.what+' moved from '+was.week+' '+was.ids.join('/')+' to '+c.week+' '+c.ids.join('/'));}
  }
  // Overwritten: a reservation dropped while your side could still work
  // the date (still yours, fit, not resting or in camp), and a rival named
  // in it works elsewhere that same date.
  for(const [id,c] of withdrawn){
   const able=c.own.every(w=>{const x=mine.has(w)&&G.W(w);return x&&!(x.injury>c.week-now)&&x.restWeek!==c.week&&!G.inCamp(x,c.week);});
   if(!able)continue;
   // A team match genuinely becomes impossible if an opponent retires before
   // the signed date. The surviving partner may legally work elsewhere.
   // Require the exact persisted cancellation receipt AND the roster contract;
   // dropping a booking without evidence, or merely changing its reason, still fails.
   const cancelled=s.tagBookings?.fixtures?.find(f=>f.id===id&&f.status==='cancelled'&&f.week===c.week&&f.participants.join('|')===c.ids.join('|'));
   const retiredOpponent=cancelled&&c.rival.some(w=>{
    const contract=s.worldV4?.contracts?.[w],name=G.personnel(s,w)?.name;
    return contract?.owner==='retired'&&Number.isInteger(contract.retiredWeek)&&contract.retiredWeek<=c.week&&name&&cancelled.reason===name+' retired';
   });
   if(retiredOpponent)continue;
   for(const w of c.rival){
    const others=[...(weeks.get(c.week)?.get(w)?.values()||[])];
    if(others.length){stats.overwritten++;bad('over:'+id+':'+w,'week '+now+': '+c.what+' was dropped and '+w+' works '+others.join(', '));}
   }
  }
  signed.clear();for(const [id,c] of live)signed.set(id,c);
  for(const week of weeks.keys())if(week<now-3)weeks.delete(week);
  return problems;
 }
 return {observe,problems,stats};
}
module.exports={play,check,engine,bookingLedger};
