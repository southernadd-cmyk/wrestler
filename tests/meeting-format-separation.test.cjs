'use strict';
// L1: a tag result stores the two wrestlers legal at the bell in wid/rid.
// Singles "previous meetings" must not count it as a singles meeting, and a
// tag appearance is named as one rather than passed off as a singles match.
// Team head-to-head records remain team records.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const {promoBanks}=require('./_source.cjs');

const {root:r}=engine(43,null,{features:{tagTeams:true}});
const G=r.OfficeGame,B=r.OfficeTagBookings,TT=r.OfficeTagTeams,TE=r.OfficeTagMatch,D=r.OfficeData;
G.fresh();let s=G.S;s.cash=100000;
assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
const t=TT.create(s,'kit','sol','Format pair').team;
let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(s,G.rand,{only:t.id});o=B.offers(s,t.id).find(x=>!x.tagProgramme);if(!o)G.endWeek();}
assert.ok(o,'a real tag offer');
const c=B.book(s,o.key).booking;while(G.abs()<c.week)G.endWeek();
assert.ok(B.plan(s,c.id,{game:'safe',talk:'calm',tags:'normal',starter:'kit'},{insist:true}).plan);
const TP=r.OfficeTagPromo,st=TP.begin(s,c.id,{banks:promoBanks(...TP.bankIds(c))});
for(let n=0;n<24&&st.stage!=='done';n++)TP.choose(st,TP.choices(st)[0].id);
B.promoDone(s,c.id,TP.result(st));
const M=B.start(s,c.id);for(let n=0;n<9000&&!M.done;n++){if(M.M.decision&&!M.M.queue.length)TE.resolve(M,M.M.decision.options[0].id);TE.next(M);}
assert.ok(M.done);G.atomicSettlement(()=>B.settle(s,c.id));
const h=s.history.find(x=>x.cid===c.id);
assert.equal(h.format,'tag');assert.ok(h.wid&&h.rid,'the legal pair is recorded in wid/rid');
const w=G.W(h.wid),f=G.F(h.rid),later=G.abs()+1;
const probe={id:'l1-probe',pid:h.pid,wid:w.id,rid:f.id,finish:'win_clean',slot:'mid',minutes:10,eventAbs:later,feudHeat:0};

function singlesView(){
 const sheet=r.OfficeSheets.build(probe,w,f,'story');
 const promo=r.OfficeStory.Graph.begin(probe,w,f,null);
 const room=r.OfficePlanningFuzzy.capture({cid:'l1-probe',w:{id:w.id},f:{id:f.id},contract:{eventAbs:later+4}},w,f,G.S);
 return {sheet:sheet.history.priorMatches,promo:promo.history.length,ownRoom:room.participants.w.relationship.priorMatches,rivalRoom:room.participants.f.relationship.priorMatches};
}
assert.deepEqual(singlesView(),{sheet:0,promo:0,ownRoom:0,rivalRoom:0},'a tag match is not a singles meeting: sheet, promo, planning room (both sides)');

// The team record still counts it, as a team meeting.
assert.equal(B.rivalryRecord(s,t.id,h.teamIds[1]).matches,1,'the tag head-to-head is a team record');

// Negotiation: the promoter names a tag appearance as one.
const foe=D.ALL.find(x=>x.id!==w.id&&!G.W(x.id)&&D.divisionOf(x.id)===D.divisionOf(w.id)&&G.F(x.id));
const offer={...probe,rid:foe.id,id:'l1-offer',key:'l1-offer',expiresAbs:G.abs()+1,purse:100};
s.offers.push(offer);
assert.ok(!G.meeting(offer.id,w.id)?.error,'the singles negotiation opens');
const intro=s.offers.find(x=>x.id==='l1-offer').talk.log[0].text;
assert.ok(!/your last match on my show/.test(intro),'a tag match is not presented as a singles booking: '+intro);
assert.ok(/tag match: /.test(intro),'the tag appearance is identified as a tag match: '+intro);
s.offers=s.offers.filter(x=>x.id!=='l1-offer');

// After the Bell: a later tag encounter does not hide an earlier singles angle.
{
 const saved=s.history,single={cid:'l1-singles',season:1,week:1,pid:h.pid,wid:w.id,rid:f.id,finish:'win_clean',after:{story:{v:1,cid:'l1-singles',kind:'challenge',text:'singles angle'}}};
 s.history=[h,single];
 assert.equal(r.OfficeAfter.latestStory(s,w.id,f.id,h.pid)?.cid,'l1-singles','the singles angle is still the latest singles encounter');
 s.history=saved;
}

// Positive control: a genuine singles meeting is still counted, once.
{
 const saved=s.history,{format,teamIds,members,participants,...base}=h;
 s.history=[{...base,cid:'l1-real-singles'},...saved];
 assert.deepEqual(singlesView(),{sheet:1,promo:1,ownRoom:1,rivalRoom:1},'genuine singles meetings still count');
 s.history=saved;
}

// Save and reload keep the separation.
assert.notEqual(G.save(),false);assert.ok(G.load());s=G.S;
assert.deepEqual(singlesView(),{sheet:0,promo:0,ownRoom:0,rivalRoom:0},'after reload');
console.log('PASS L1: tag results are team meetings, not singles meetings (sheet, promo, planning room, negotiation, After the Bell, reload); singles meetings still count');
