'use strict';
// L7: the tag full-time screen reports what a singles one does. Settlement adds
// the agreed plan's delivery to the career consequences (singles reports its
// layout there too), and every consequence is kept with the history entry so the
// screen shows the same list after a reload.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const {promoBanks}=require('./_source.cjs');
// Arrays made inside the game's sandbox have that realm's prototype: compare values.
const same=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);

const {root:r}=engine(43,null,{features:{tagTeams:true}});
const G=r.OfficeGame,B=r.OfficeTagBookings,TT=r.OfficeTagTeams,TE=r.OfficeTagMatch,TP=r.OfficeTagPromo;
G.fresh();let s=G.S;s.cash=100000;
assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
const t=TT.create(s,'kit','sol','Full-time pair').team;
let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(s,G.rand,{only:t.id});o=B.offers(s,t.id).find(x=>!x.tagProgramme);if(!o)G.endWeek();}
assert.ok(o,'a real tag offer');
const c=B.book(s,o.key).booking;while(G.abs()<c.week)G.endWeek();
assert.ok(B.plan(s,c.id,{game:'safe',talk:'calm',tags:'normal',starter:'kit',finisher:'sol'},{insist:true}).plan);
const st=TP.begin(s,c.id,{banks:promoBanks(...TP.bankIds(c))});
for(let n=0;n<24&&st.stage!=='done';n++)TP.choose(st,TP.choices(st)[0].id);
B.promoDone(s,c.id,TP.result(st));
const M=B.start(s,c.id);for(let n=0;n<9000&&!M.done;n++){if(M.M.decision&&!M.M.queue.length)TE.resolve(M,M.M.decision.options[0].id);TE.next(M);}
assert.ok(M.done);
const out=G.atomicSettlement(()=>B.settle(s,c.id));
const texts=out.consequences.map(l=>l.text);

// The agreed plan's delivery, from the same report the Match plan tab shows.
const report=B.results(s).find(x=>x.id===c.id).analysis,plan=report.tag.plan;
assert.ok(plan.signed&&plan.fall.planned,'a signed plan with an agreed fall performer');
const line=out.consequences.find(l=>l.text.startsWith('Agreed layout ('+plan.layout+'): '));
assert.ok(line,'the plan delivery is a career consequence: '+JSON.stringify(texts));
const seen=plan.objectives.filter(x=>x.status==='witnessed').length;
assert.match(line.text,new RegExp(seen+' of '+plan.objectives.length+' psychology objectives witnessed'));
assert.match(line.text,plan.fall.delivered?/As agreed, .+ (scored|took) the fall\./:/The plan was for .+, but the finish came another way\./);
const allSeen=seen===plan.objectives.length&&plan.spots.every(x=>x.delivered);
assert.equal(line.tone,plan.fall.delivered===false||plan.finish.delivered===false?-1:allSeen?1:0,'tone: a missed agreement is a setback, a clean sweep is a success');

// Promoter reaction, reputation and storyline come from the shared pipeline.
assert.ok(texts.some(x=>/trust [+-]\d/.test(x)),'promoter reaction');
assert.ok(texts.some(x=>/^Reputation [+-]\d/.test(x)),'reputation');

// Persistence: the history entry and the archived report keep the whole list.
const h=s.history.find(x=>x.cid===c.id);
same(h.consequences.map(l=>l.text),texts,'history keeps every consequence, in order');
for(const t of texts)assert.ok(h.notes.includes(t),'history notes include: '+t);
same(report.career.consequences.map(l=>l.text),texts,'the archived report matches');
// The night's results (night report, inbox) carry the same lines.
const week=s.tagBookings.week.results.find(x=>x.cid===c.id);
assert.ok(week,'the week results carry the match');same(week.consequences,texts,'the week results match');

// Reload: the same list survives a save and load.
assert.notEqual(G.save(),false);assert.ok(G.load());s=G.S;
const back=s.history.find(x=>x.cid===c.id);
assert.ok(back?.consequences,'the reloaded history entry keeps its consequences');
same(back.consequences.map(l=>l.text),texts,'after reload');

console.log('PASS L7: tag full time reports plan delivery and keeps every consequence through reload ('+texts.length+' lines)');
