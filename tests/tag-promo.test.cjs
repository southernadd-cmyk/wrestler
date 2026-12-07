'use strict';
// Phase D5: team promos. The singles duel between the two spokespeople, staged face to
// face, with each partner interjecting in their own voice; the result feeds the tag
// match and settlement.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const {promoBanks}=require('./_source.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const PROMISE=/\b(?:I will win|I'll win|I’ll win|we will win|we'll win|we’ll win|I guarantee|we guarantee)\b|\bclean (?:fall|finish|win)\b/i;
function booked(seed){
 const {root:r}=engine(seed,null,{features:{tagTeams:true}});const G=r.OfficeGame,B=r.OfficeTagBookings;G.fresh();G.S.cash=100000;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
 let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(G.S,G.rand,{only:t.id});o=B.offers(G.S,t.id)[0];}
 const c=B.book(G.S,o.key).booking;while(G.abs()<c.week)G.endWeek();
 if(!B.pending(G.S).some(x=>x.id===c.id))return null; // cancelled before its date
 return {r,G,B,TP:r.OfficeTagPromo,t,c};
}
// Contract signing is only offered for a genuine championship fixture.
// Establish the title holder as well as the fixture flag in these isolated
// promo-menu scenarios; a stale title contract must now be cancelled.
function makeTitleFixture(G,c){
 const belt=G.S.tagCircuit.promotions[c.pid];
 const previous=belt.title;
 belt.title={holder:c.b,since:G.abs(),lastDefended:G.abs(),defences:0};
 G.recordTitleHistory(G.S,c.pid,'tags',previous,belt.title,G.abs(),'match');
 c.title={pid:c.pid,div:'tags'};
}
function talk(TP,st,pick=0){let n=0;while(st.stage!=='done'&&n++<12){const ch=TP.choices(st);TP.choose(st,ch[Math.min(pick,ch.length-1)].id);}return TP.result(st);}

// The promo itself.
{
 let promos=0,ours=0,theirs=0;
 for(const seed of [43,17,91,11,36,101,202,303]){
  const b=booked(seed);if(!b)continue;const {G,TP,c}=b;
  const st=TP.begin(G.S,c.id,{banks:promoBanks(...TP.bankIds(c))}),res=talk(TP,st,seed%3);promos++;
  assert.equal(res.format,'faceoff','a tag promo is staged face to face');
  const sp=TP.speakers(c);assert.equal(res.team.speaker,sp.ours);assert.equal(res.team.theirSpeaker,sp.theirs);
  const said=st.log.filter(e=>e.side==='wp'||e.side==='fp');
  // Partners can remain silent when the exchange has no suitable response.
  for(const e of said){assert.ok(!PROMISE.test(e.line),'an interjection never makes a promise: '+e.line);assert.ok(e.speaker,'every interjection is named');}
  ours+=res.team.interjections.filter(x=>x.side==='wp').length;theirs+=res.team.interjections.filter(x=>x.side==='fp').length;
  for(const p of res.team.interjections){assert.ok(p.topic&&Number.isInteger(p.replyTo));if(p.source==='team-floor'){assert.equal(st.log[p.replyTo].side,'stage');assert.match(st.log[p.replyTo].line,/takes a moment to speak about the partnership/);assert.equal(st.log[p.replyTo+1].side,p.side);assert.equal(p.topic,'shared_effort');}else assert.equal(st.log[p.replyTo].side,p.side==='wp'?'w':'f');assert.ok(p.voice);}
  if(said.some(e=>e.side==='wp'))assert.ok(res.dialogue.some(d=>d.speaker===G.W(sp.partner).name||d.speaker===st.team.wp.name),'the speaking partner is in the transcript');
 }
 assert.ok(promos>=5,'face-offs exercised');
 assert.ok(ours+theirs>0,'ordinary face-offs must exercise autonomous partner contributions');
 console.log('PASS team promos: '+promos+' face-offs, relevant partner responses ('+ours+' ours, '+theirs+' theirs), no promises');
}

// A big ego who is the better talker objects to being left off the microphone.
{
 const b=booked(43),{G,B,c}=b;
 const [a,z]=c.aMembers;G.W(a).mic=40;G.W(z).mic=80;G.W(z).ego=82;
 const first=B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',starter:a,tags:'normal',speaker:a});
 assert.ok(first.objections?.some(x=>x.id===z&&x.kind==='mic'),'the better talker with a big ego wants the microphone');
 const fine=B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',starter:z,tags:'normal',speaker:z});
 assert.ok(fine.plan&&fine.plan.speaker===z,'giving them the microphone settles it');
 assert.equal(b.TP.speakers(c).ours,z,'the agreed speaker talks for the team');
 console.log('PASS who talks: consent and the agreed spokesperson');
}

// The result reaches the match and is settled: heat to the spokesperson, the team feud
// moves, and a partner only shares the credit if they backed the speaker.
{
 let settled=0,shared=0;
 for(const seed of [43,17,91,11,36]){
  const b=booked(seed);if(!b)continue;const {r,G,B,TP,c}=b,s=G.S;
  s.feuds[c.a+':'+c.b]={wid:c.a,rid:c.b,format:'tag',heat:30,matches:1,closed:false,since:G.abs()};
  const st=TP.begin(s,c.id,{banks:promoBanks(...TP.bankIds(c))});const res=talk(TP,st,1);
  assert.ok(B.promoDone(s,c.id,res).promo,'the promo is stored on the fixture');
  const T=B.start(s,c.id);
  assert.equal(T.M.o.promo?.team?.speaker,res.team.speaker,'the match is built with the team promo');
  let n=0;while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
  const sp=G.W(res.team.speaker),pt=G.W(res.team.partner),before={sp:sp.heat,pt:pt.heat,feud:s.feuds[c.a+':'+c.b].heat};
  G.atomicSettlement(()=>B.settle(s,c.id));settled++;
  const h=s.history.find(h=>h.cid===c.id);
  assert.ok(h.promo&&h.promo.quality===res.quality,'the promo is recorded with the match');
  const gain=Math.max(0,Math.round((res.quality-35)/14));
  assert.ok(sp.heat>=Math.min(100,before.sp+gain)-20,'the spokesperson takes the promo credit');
  assert.equal(s.feuds[c.a+':'+c.b].segments,1,'the team feud records the promo');
  const backed=res.team.interjections.filter(x=>x.side==='wp');
  if(backed.length&&backed.every(x=>x.backed))shared++;
  assert.deepEqual(check(r,G.S,'team promo '+seed),[]);
 }
 assert.ok(settled>=3,'team promos settle ('+settled+')');
 console.log('PASS team promo result: reaches the match, recorded with it, credits the spokesperson, moves the team feud ('+settled+' settled, '+shared+' with a backing partner)');
}

// Skipping, and resuming a saved promo exactly.
{
 const b=booked(17),{G,B,TP,c}=b;
 const banks=promoBanks(...TP.bankIds(c)),st=TP.begin(G.S,c.id,{banks});
 TP.choose(st,TP.choices(st)[0].id);B.promoState(G.S,c.id,st);G.save();G.load();
 const back=json(B.promoState(G.S,c.id));assert.deepEqual(back.log,json(st.log),'a saved promo resumes where it left off');
 assert.deepEqual(json(B.promoDone(G.S,c.id,null).promo),{skipped:true});
 const T=B.start(G.S,c.id);assert.equal(T.M.o.promo,null,'a skipped promo leaves the match without one');
 console.log('PASS skipping a team promo, and resuming a saved one');
}

// Credit, exactly: with equal heat both partners get the same match heat, so the gap
// between them is the promo credit. A backing partner shares half of it.
{
 let checked=0,backedRuns=0;
 for(const seed of [43,17,91,11,36,101,202]){
  const b=booked(seed);if(!b)continue;const {r,G,B,TP,c}=b,s=G.S;
  for(const id of c.aMembers){const w=G.W(id);w.mic=72;w.heat=50;w.ego=40;}
  B.plan(s,c.id,{game:'story',leash:'script',talk:'none',starter:c.aMembers[0],tags:'normal',speaker:c.aMembers[0]});
  const st=TP.begin(s,c.id,{banks:promoBanks(...TP.bankIds(c))});
  st.team.relations.wp={mode:'established',trust:85};
  TP.choose(st,TP.choices(st)[0].id);
  if(TP.choices(st).some(o=>o.id==='partner-handoff')){TP.choose(st,'partner-handoff');TP.choose(st,'partner-ack');}
  const res=talk(TP,st,0);
  B.promoDone(s,c.id,res);const T=B.start(s,c.id);
  let n=0;while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
  const sp=G.W(res.team.speaker),pt=G.W(res.team.partner),hs=sp.heat,hp=pt.heat;
  const out=G.atomicSettlement(()=>B.settle(s,c.id));
  // The spokesperson also answers for their microphone promise, as a singles speaker does.
  const v=out.consequences.map(l=>l.text).join(' '),promised=/never put it in doubt/.test(v)?1:/fulfilled in the ring/.test(v)?5:/fell apart/.test(v)?-1:0;
  const full=Math.max(0,Math.round((res.quality-35)/14))+promised,share=Math.max(0,Math.round((res.quality-35)/28));
  const said=res.team.interjections.filter(x=>x.side==='wp'),backed=said.length>0&&said.every(x=>x.backed);
  if(backed){backedRuns++;const receipt=s.history.find(h=>h.cid===c.id).promo.team.partnerCredit;assert.equal(receipt.id,pt.id);assert.ok(receipt.heat>=0&&receipt.heat<=share);assert.ok(receipt.support>0);}
  if(sp.heat<100&&pt.heat<100){assert.equal((sp.heat-hs)-(pt.heat-hp),full-(backed?share:0),'the promo credit gap at seed '+seed);checked++;}
 }
 assert.ok(checked>=3,'exact credit checked ('+checked+', '+backedRuns+' with a backing partner)');
 assert.ok(backedRuns>0,'actually exercised supporting partner settlement');
 console.log('PASS promo credit: spokesperson full, backing partner half ('+checked+' checked, '+backedRuns+' backed)');
}

// Every segment on the career menu returns the shared match result shape.
{
 const {G,TP,c}=booked(43);
 makeTitleFixture(G,c);c.plan={speaker:c.aMembers[0]};G.W(c.aMembers[0]).mic=30;G.W(c.aMembers[1]).mic=80;
 assert.deepEqual(new Set(Array.from(TP.menu(c),o=>o.id.split(':')[0])),new Set(['faceoff','solo','vignette','ambush','grilling','interview','address','callout','mouthpiece','signing']));
 for(const option of TP.menu(c)){
  const [format,answerer]=option.id.split(':'),st=TP.begin(G.S,c.id,{format,answerer,banks:promoBanks(...TP.bankIds(c))});
  let n=0;while(st.stage!=='done'&&n++<12)TP.choose(st,TP.view(st).options[0].id);
  const result=TP.result(st);
  assert.equal(result.format,format);
  if(['interview','solo','vignette','grilling'].includes(format)&&answerer)assert.equal(result.team.speaker,answerer);
  if(format==='mouthpiece')assert.equal(result.mouth.id,answerer);
  assert.ok(Number.isFinite(result.quality)&&TP.view(st).log.every(e=>typeof e.line==='string'));
 }
}

// Either partner can answer about the last match. A later clean match retires the question.
{
 const {G,TP,c}=booked(43),[from,to]=c.aMembers;
 G.S.tagCircuit.results.unshift({id:'last',a:c.a,player:true,events:[{id:'tag_refused',side:'w',from,to}]});
 for(const answerer of [from,to]){
  const st=TP.begin(G.S,c.id,{format:'interview',answerer});
  assert.match(st.log[0].line,/turned away/);assert.equal(st.team.question.refused,answerer===to);
  assert.ok(TP.choose(st,'answer-direct'));assert.equal(st.log[1].speaker,G.W(answerer).name);
  assert.match(talk(TP,st).hook,/missed hand/);
 }
 G.S.tagCircuit.results.unshift({id:'newer',a:c.a,player:true,events:[]});
 assert.equal(TP.begin(G.S,c.id,{format:'interview'}).team.question.topic,'firstTag');
}

// Recorded responses alter the interview, and the other public events open distinct topics.
{
 const {G,TP,c}=booked(43),[from,to]=c.aMembers;
 const result={id:'prior',a:c.a,b:c.b,bName:c.bName,player:true,events:[{id:'tag_refused',side:'w',from,to}]};
 G.S.tagCircuit.results.unshift(result);
 G.S.history.unshift({cid:result.id,after:{refusal:{from,to},response:'hear'}});
 for(const answerer of [from,to]){
  const st=TP.begin(G.S,c.id,{format:'interview',answerer});
  assert.equal(st.team.question.topic,'trust');assert.match(st.log[0].line,/acknowledged/);
  TP.choose(st,'answer-direct');const out=talk(TP,st);assert.match(out.hook,/trust/);assert.equal(out.team.interview.match,result.id);
 }
 result.events=[];result.condition={[from]:{saves:1}};
 assert.equal(TP.begin(G.S,c.id,{format:'interview'}).team.question.topic,'save');
 result.condition={};result.winner=c.b;result.loser=to;
 assert.equal(TP.begin(G.S,c.id,{format:'interview'}).team.question.topic,'fall');
 result.titleChanged=true;
 assert.equal(TP.begin(G.S,c.id,{format:'interview'}).team.question.topic,'titleLost');
 result.winner=c.a;
 assert.equal(TP.begin(G.S,c.id,{format:'interview'}).team.question.topic,'titleWon');
 result.titleChanged=false;
 G.S.history[0].after={mic:{target:c.b,talker:from,kind:'challenge'}};
 assert.equal(TP.begin(G.S,c.id,{format:'interview'}).team.question.topic,'challenge');
}
// An unclassified line stays unanswered. A known topic gets a matching reply, not a
// random bank line; a damaged relationship changes the reply rather than the subject.
{
 const {r,G,TP,c}=booked(43);
 const sp=TP.speakers(c);
 G.W(sp.ours).mic=65;G.W(sp.partner).mic=65;G.W(sp.partner).ego=40;
 c.plan={speaker:sp.ours};
 const st=TP.begin(G.S,c.id);st.round=3;
 const at=st.log.length;
 r.OfficeMic.say(st,'w','A completely unrelated remark.','speech',0);
 TP.interject(st,'wp','answer',at);assert.equal(st.log.length,at+1);
 const prior=st.log.length;
 r.OfficeMic.say(st,'w','The pace will matter tonight.','speech',0);
 st.log[prior].semantic={claim:'pace'};
 TP.interject(st,'wp','answer',prior);
 assert.equal(st.team.interjections.length,1);
 assert.equal(st.team.interjections[0].replyTo,prior);
 assert.equal(st.team.interjections[0].topic,'pace');
 assert.equal(st.team.interjections[0].backed,true);
 TP.interject(st,'wp','answer',prior);assert.equal(st.team.interjections.length,1);
 r.OfficeBonds.shift(sp.ours,sp.partner,-60,'friction','Test friction','test:tag-promo');
 const bad=TP.begin(G.S,c.id);bad.round=3;const i=bad.log.length;
 r.OfficeMic.say(bad,'w','The pace will matter tonight.','speech',0);bad.log[i].semantic={claim:'pace'};
 TP.interject(bad,'wp','answer',i);
 assert.equal(bad.team.interjections[0].backed,false);
 assert.equal(bad.team.interjections[0].topic,'pace');
 assert.match(bad.log.at(-1).line,/waiting for a tag/);
}

 // A two-person interview preserves the answerer, gives the partner a real
 // question, and never forces a private answer into a public argument.
{
 const {G,TP,c}=booked(43),[a,b]=c.aMembers;
 G.S.tagCircuit.results.unshift({id:'prior-follow',a:c.a,player:true,events:[{id:'tag_refused',side:'w',from:a,to:b}]});
 G.W(a).ego=40;G.W(b).ego=40;
 const st=TP.begin(G.S,c.id,{format:'interview',answerer:a});
 TP.choose(st,'answer-direct');
 assert.equal(st.team.question.follow.partner,b);
 assert.equal(st.log[2].side,'host');assert.equal(st.log[3].speaker,G.W(b).name);
 assert.equal(TP.view(st).options[0].id,'follow-ack');
 TP.choose(st,'follow-clarify');
 const out=talk(TP,st);
 assert.equal(out.team.interview.follow.answer,'follow-clarify');
 assert.ok(out.dialogue.some(e=>e.speaker===G.W(b).name));
 const privateSt=TP.begin(G.S,c.id,{format:'interview',answerer:b});
 TP.choose(privateSt,'answer-private');
 assert.equal(privateSt.team.question.follow,null);
 assert.ok(!TP.view(privateSt).options.some(o=>o.id.startsWith('follow-')));
}
 // Known characters use distinct complete topical lines, not the same line
 // with a different introduction.
{
 const {r,G,TP,c}=booked(43),[a,b]=c.aMembers;
 const lines=[];
 for(const speaker of [a,b]){
  c.plan={speaker};for(const id of [a,b]){G.W(id).mic=65;G.W(id).ego=40;}
  const st=TP.begin(G.S,c.id);st.round=3;
  const at=st.log.length;r.OfficeMic.say(st,'w','Pace matters.','speech',0);st.log[at].semantic={claim:'pace'};
  TP.interject(st,'wp','answer',at);
  assert.equal(st.team.interjections[0].topic,'pace');lines.push(st.log.at(-1).line);
 }
 assert.notEqual(lines[0],lines[1]);
}

 // Same wrestlers, different relationship history: direction matters and
 // the portrait is derived from existing state, never a save migration.
{
 const {r,G,TP,t,c}=booked(43),[a,b]=c.aMembers;
 const TT=r.OfficeTagTeams;
 TT.rel(t);t.record.matches=0;t.chemistry=35;t.trust[a]=t.trust[b]=70;t.commitment[a]=t.commitment[b]=70;
 const snapshot=JSON.stringify(t);
 assert.equal(TT.portrait(G.S,t.id,b).mode,'new');
 assert.equal(JSON.stringify(t),snapshot);
 c.plan={speaker:a};G.W(a).mic=65;G.W(b).mic=65;G.W(b).ego=40;
 function exchange(){
  const st=TP.begin(G.S,c.id);st.round=3;
  const at=st.log.length;r.OfficeMic.say(st,'w','Pace matters.','speech',0);st.log[at].semantic={claim:'pace'};
  TP.interject(st,'wp','answer',at);
  return {line:st.log.at(-1).line,reply:st.team.interjections[0]};
 }
 const novice=exchange();assert.equal(novice.reply.partnership,'new');assert.match(novice.line,/still learning/);
 t.record.matches=12;t.chemistry=80;
 const veteran=exchange();assert.equal(veteran.reply.partnership,'established');assert.match(veteran.line,/timing/);
 assert.ok(veteran.reply.swing>novice.reply.swing);
 t.trust[b]=20;
 assert.equal(TT.portrait(G.S,t.id,a).mode,'established');
 assert.equal(TT.portrait(G.S,t.id,b).mode,'strained');
 const strained=exchange();assert.equal(strained.reply.backed,false);assert.match(strained.line,/waiting for a tag/);
 t.trust[b]=50;t.commitment[b]=45;t.trust[a]=85;
 assert.equal(TT.portrait(G.S,t.id,b).mode,'uneasy');
 const cautious=TP.begin(G.S,c.id,{format:'interview',answerer:a});TP.choose(cautious,'answer-direct');
 assert.equal(cautious.team.question.follow.stance,'guarded');
 t.trust[b]=80;t.commitment[b]=80;t.spells.push({startedAt:G.abs()});
 assert.equal(TT.portrait(G.S,t.id,b).mode,'reunited');
 const reunited=exchange();assert.equal(reunited.reply.partnership,'reunited');assert.match(reunited.line,/from before/);
}

// P7B: menu advice, chosen solo speaker and repeat penalties are based on the
// actual segment, without altering the signed spokesperson agreement.
{
 const {G,TP,c}=booked(43),[a,b]=c.aMembers;
 c.plan={speaker:a};G.W(a).mic=30;G.W(b).mic=85;
 assert.match(TP.advice(c),/stronger microphone option/);
 // History rows in the shape settlement writes: the segment's style name, and
 // the team spokesperson (a tag result's wid is only the wrestler legal at the bell).
 G.S.history.unshift({format:'tag',wid:a,promo:{style:'Pre-taped vignette',team:{speaker:b}}},{format:'tag',wid:b,promo:{style:'Solo promo',team:{speaker:a}}},{format:'tag',wid:a,promo:{style:'Pre-taped vignette',team:{speaker:b}}});
 const options=TP.menu(c),find=id=>options.find(o=>o.id===id);
 assert.ok(find('vignette:'+b).tags.some(x=>x.includes('Seen it lately')));
 assert.ok(!find('vignette').tags.some(x=>x.includes('Seen it lately')));
 assert.ok(find('ambush').tags.includes('Trust risk'));
 assert.ok(find('solo').tags.some(x=>x.includes('Seen it lately')));
 for(const format of ['solo','vignette','grilling']){
  const st=TP.begin(G.S,c.id,{format,answerer:b});assert.equal(st.w.id,b);assert.equal(st.team.speaker.id,b);assert.equal(c.plan.speaker,a);
  if(format==='vignette')assert.equal(st.stale,2);
  const restored=json(st);assert.equal(talk(TP,restored).team.speaker,b);
  assert.throws(()=>TP.begin(G.S,c.id,{format,answerer:c.bMembers[0]}),/not in this booked team/);
 }
 assert.equal(TP.begin(G.S,c.id,{format:'faceoff'}).team.speaker.id,a);
 console.log('PASS P7B actual segment advice, history and individual speaker selection');
}

// P7C: team public record uses only completed meetings, never the individual's
// unrelated singles history or private backstage memories. The signed match
// plan is a snapshot and a promise cannot change it.
{
 const {G,TP,c}=booked(43),[a,b]=c.aMembers;
 c.plan={speaker:a,finisher:b,finishRoute:'finisher',calledSpots:[null,null,null]};c.finish='win_clean';
 G.S.tagCircuit.results.unshift({id:'unrelated',a:c.a,b:'another-team',week:c.week,winner:c.a},{id:'future',a:c.a,b:c.b,week:c.week+1,winner:c.a},{id:'last',a:c.b,b:c.a,week:c.week-1,winner:c.a,scorer:b},{id:'older',a:c.a,b:c.b,week:c.week-2,winner:c.b});
 const st=TP.begin(G.S,c.id,{format:'faceoff'}),facts=st.team.publicContext;
 assert.equal(facts.meetings,2);assert.equal(facts.match,'last');assert.match(facts.record,/1 wins, 1 defeats/);assert.ok(facts.latest.includes(G.W(b).short));assert.ok(st.log[0].line.includes(c.aName));
 assert.equal(TP.view(st).publicContext.match,'last');
 const before=json(c.plan),vow=type=>({promise:{type}});
 assert.equal(TP.reconciliation(st,vow('finisher')).status,'conflict');
 assert.equal(TP.reconciliation(st,vow('win')).status,'conditional');
 assert.equal(TP.reconciliation(st,vow('counter')).status,'conditional');
 assert.equal(TP.reconciliation(st,vow('none')),null);
 const restored=json(st);G.S.tagCircuit.results=[];assert.deepEqual(json(TP.view(restored).publicContext),json(facts));
 assert.deepEqual(json(c.plan),before);
 c.finish='lose_clean';const losing=TP.begin(G.S,c.id);assert.equal(TP.reconciliation(losing,vow('win')).status,'conflict');
 c.finish='win_dirty';const dirty=TP.begin(G.S,c.id);assert.equal(TP.reconciliation(dirty,vow('clean')).status,'conflict');assert.equal(TP.reconciliation(dirty,vow('nocheat')).status,'conflict');
 c.finish='win_clean';c.plan.finisher=a;const aligned=TP.begin(G.S,c.id);assert.equal(TP.reconciliation(aligned,vow('finisher')).status,'aligned');
 const outcome=talk(TP,restored);assert.deepEqual(json(outcome.team.publicContext),json(facts));assert.deepEqual(json(outcome.reconciliation),json(TP.reconciliation(restored,outcome)));
 console.log('PASS P7C team public record, immutable context, named promise and signed finish reconciliation');
}

// P7D: one optional partner exchange, with explicit response, actual crowd
// effect, no extra core round, no second promise, and exact resumed outcome.
{
 const {G,TP,c}=booked(43),[a,b]=c.aMembers;c.plan={speaker:a};
 G.W(a).mic=70;G.W(b).mic=80;G.W(b).ego=40;
 let handoffs=0;
 for(const mode of ['established','strained']){
  const st=TP.begin(G.S,c.id);st.team.relations.wp={mode,trust:mode==='strained'?15:85};
  TP.choose(st,TP.choices(st)[0].id);
  const offer=TP.choices(st).find(o=>o.id==='partner-handoff');assert.ok(offer,'a live partner offer is available');
  const round=st.round,before=st.log.length;
  assert.ok(TP.choose(st,offer.id));const d=st.team.partnerDecision;assert.ok(d.pending);assert.equal(d.partner,b);assert.equal(st.round,round);
  if(d.kind==='handoff'){handoffs++;assert.ok(st.log.length>before);assert.equal(d.backed,mode==='established');assert.equal(st.team.interjections.at(-1).explicit,true);}
  assert.ok(TP.choices(st).every(o=>o.id.startsWith('partner-')));
  assert.equal(TP.choose(st,'partner-handoff'),false);assert.equal(st.round,round);
  const restore=json(st),dismiss=json(st);
  TP.choose(st,'partner-ack');TP.choose(restore,'partner-ack');TP.choose(dismiss,'partner-close');
  assert.deepEqual(json(st),json(restore));assert.ok(st.meter>=dismiss.meter);assert.equal(st.round,round);assert.equal(st.team.partnerDecision.resolution,'acknowledged');
  assert.ok(!TP.choices(st).some(o=>o.id==='partner-handoff'));const result=talk(TP,st);assert.equal(result.team.speaker,a);assert.equal(result.team.partnerDecision.partner,b);assert.equal(result.team.partnerDecision.pending,false);
  assert.ok(st.log.filter(e=>e.side==='wp').every(e=>!PROMISE.test(e.line)));
 }
 for(const format of ['solo','vignette','grilling','ambush']){const st=TP.begin(G.S,c.id,{format});assert.ok(!TP.choices(st).some(o=>o.id==='partner-handoff'));}
 console.log('PASS P7D live partner offer, response effects, no extra round and deterministic restore ('+handoffs+' explicit handoffs)');
}

// P11C: public disagreement has a real, persistent consequence; no
// shared heat for a dissenting partner, and a dismissed objection is recorded.
{
 const {r,G,B,TP,c}=booked(43),s=G.S,[a,b]=c.aMembers;
 c.plan={speaker:a};G.W(a).mic=70;G.W(b).mic=80;G.W(b).ego=40;
 const st=TP.begin(s,c.id);st.team.relations.wp={mode:'strained',trust:15};
 TP.choose(st,TP.choices(st)[0].id);
 TP.choose(st,'partner-handoff');assert.ok(st.team.partnerDecision.pending);assert.equal(st.team.partnerDecision.backed,false);
 TP.choose(st,'partner-close');
 const pr=talk(TP,st);assert.equal(pr.team.partnerDecision.resolution,'unresolved');
 B.promoDone(s,c.id,pr);const T=B.start(s,c.id);
 let n=0;while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
 assert.ok(T.done);
 G.atomicSettlement(()=>B.settle(s,c.id));
 const credit=s.history.find(h=>h.cid===c.id).promo.team.partnerCredit;
 assert.equal(credit.id,b);assert.equal(credit.heat,0);assert.equal(credit.resolution,'unresolved');assert.ok(credit.morale<=0);assert.ok(credit.disagreement>0);
 G.save();G.load();assert.deepEqual(json(G.S.history.find(h=>h.cid===c.id).promo.team.partnerCredit),json(credit));
}
// P7E: contextual solo grilling, consequential interview responses and
// a tag partner decision that changes the real signing tension before the roll.
{
 const {G,TP,c}=booked(43),[a,b]=c.aMembers;
 c.plan={speaker:a};G.W(a).ego=40;G.W(b).ego=40;
 G.S.tagCircuit.results.unshift({id:'p7e-refusal',a:c.a,b:c.b,week:c.week-1,player:true,events:[{id:'tag_refused',side:'w',from:a,to:b}]});
 const interview=TP.begin(G.S,c.id,{format:'interview',answerer:a});interview.team.relations.wp={mode:'strained',trust:15};
 TP.choose(interview,'answer-direct');assert.equal(interview.team.question.follow.stance,'disagree');assert.ok(interview.team.question.follow.swing<0);
 const repair=json(interview),dismiss=json(interview);TP.choose(repair,'follow-ack');TP.choose(dismiss,'follow-close');
 assert.ok(repair.meter>dismiss.meter);assert.equal(repair.team.question.follow.resolution,'acknowledged');assert.equal(dismiss.team.question.follow.resolution,'unresolved');
 assert.equal(talk(TP,repair).team.interview.follow.resolution,'acknowledged');assert.match(talk(TP,dismiss).hook,/unresolved/);
 const grill=TP.begin(G.S,c.id,{format:'grilling',answerer:b});assert.equal(grill.questions[0],'team-context');assert.equal(grill.teamGrill.topic,'refusal');assert.match(grill.log.at(-1).text,/turned away/);
 const saved=json(grill);TP.choose(saved,'straight');assert.ok(saved.log.some(e=>e.side==='w'&&/pulled my hand back/.test(e.text)));assert.ok(!saved.log.some(e=>e.side==='wp'));
 const grilled=talk(TP,saved);assert.equal(grilled.team.grilling.match,'p7e-refusal');assert.equal(grilled.team.grilling.answer,'straight');
 makeTitleFixture(G,c);const signing=TP.begin(G.S,c.id,{format:'signing'});signing.team.relations.wp={mode:'strained',trust:15};
 TP.choose(signing,'sign');TP.choose(signing,'face');assert.ok(signing.team.signingReaction.pending);assert.equal(signing.team.signingReaction.partner,b);
 const calm=json(signing),escalate=json(signing),before=JSON.stringify(c.plan);TP.choose(calm,'signing-calm');TP.choose(escalate,'signing-speak');
 assert.ok(calm.tension<escalate.tension);assert.equal(calm.round,2);assert.equal(escalate.round,2);assert.equal(JSON.stringify(c.plan),before);
 assert.ok(TP.choices(calm).some(o=>o.id==='shake'));assert.equal(TP.choose(calm,'signing-calm'),false);
 TP.choose(calm,'walk');assert.equal(TP.result(calm).team.signingReaction.answer,'signing-calm');assert.equal(TP.result(calm).team.speaker,a);
 console.log('PASS P7E interview response effects, individual contextual grilling and signing partner tension');
}

// P7F: team result versus the actual named wrestler's personal promise.
{
 const {r,G,TP,B,c}=booked(43),[a,b]=c.aMembers;
 const O=r.OfficeOutcome,contract={finish:'win_clean'},pr={team:{speaker:a},promise:{type:'finisher'}},base={finishReceipt:{v:1,finisher:'w'},outcome:'booked'};
 const final={winnerSide:'w',scorer:b};
 const verdict=(promo,final,base,tape=[])=>O.promiseVerdict(contract,{...base,tagPromoEvidence:O.tagPromoEvidence(promo,final,base,tape,100)},promo.promise.type);
 assert.equal(verdict(pr,final,base),false);assert.equal(verdict(pr,{...final,scorer:a},base),true);assert.equal(verdict(pr,{...final,scorer:a},{...base,finishReceipt:{v:1,finisher:null}}),false);
 assert.equal(verdict({...pr,promise:{type:'win'}},final,base),true);
 const reverse=Object.keys(r.OfficeMatch.GRAPH.A).find(id=>r.OfficeMatch.GRAPH.A[id].reverse);
 const counter={...pr,promise:{type:'counter'},tactic:{kind:'counter',nodes:[reverse]}};
 const evt={id:reverse,graph:true,t:70,seq:7,participants:{w:b,f:c.bMembers[0]},preControl:'f',control:'w'};
 assert.equal(verdict(counter,final,base,[evt]),false);assert.equal(verdict(counter,final,base,[{...evt,participants:{...evt.participants,w:a}}]),true);
 assert.equal(verdict(counter,final,base,[{...evt,t:20,participants:{...evt.participants,w:a}}]),false);
 assert.equal(verdict(counter,final,base,[{...evt,control:'f',participants:{...evt.participants,w:a}}]),false);
 // A genuine match carries the same result evidence into career settlement.
 const st=TP.begin(G.S,c.id),promo=talk(TP,st);promo.promise={type:'finisher',checked:false};
 B.promoDone(G.S,c.id,promo);const T=B.start(G.S,c.id);let n=0;while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
 assert.ok(T.done);const res=B.resultOf(c,T);assert.equal(res.tagPromoEvidence.speaker,promo.team.speaker);assert.equal(T.final.promoVerdict.kept,O.promiseVerdict(c,res,'finisher'));
 assert.ok(T.log.some(e=>e.text.includes(G.W(promo.team.speaker).short+' made a public finisher promise')));
 G.atomicSettlement(()=>B.settle(G.S,c.id));const h=G.S.history.find(h=>h.cid===c.id);assert.equal(h.promo.promise.speaker,promo.team.speaker);assert.equal(h.promo.promise.kept,T.final.promoVerdict.kept);
 const before=JSON.stringify(G.S.history);assert.equal(B.settle(G.S,c.id).already,true);assert.equal(JSON.stringify(G.S.history),before);
 console.log('PASS P7F named finisher and counter receipts, match verdict and idempotent career promise settlement');
}

{
 const {r,G,B,c,TP}=booked(43);
 const st=TP.begin(G.S,c.id,{format:'ambush'}),promo=talk(TP,st);
 const victim=c.bMembers.find(id=>id!==promo.team.theirSpeaker),other=promo.team.theirSpeaker;
 // A named target on the apron must not transfer the damage to the starter.
 promo.team.theirSpeaker=victim;promo.opponentHurt=12;
 B.promoDone(G.S,c.id,promo);const T=B.start(G.S,c.id);
 assert.equal(T.people[victim].stamina,Math.max(0,100-(T.people[victim].worker.fatigue||0)*.7-12));
 assert.equal(T.people[other].stamina,Math.max(0,100-(T.people[other].worker.fatigue||0)*.7));
 assert.equal(T.people[victim].ceiling,T.people[victim].stamina);
 const restored=r.OfficeTagMatch.restore(json(T));assert.equal(restored.people[victim].stamina,T.people[victim].stamina);
 console.log('PASS P7F named ambush damage and restore');
}
