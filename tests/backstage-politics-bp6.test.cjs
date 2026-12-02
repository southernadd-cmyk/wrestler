'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics,D=root.OfficeData;
function setup(){
 G.fresh();G.S.cash=99999;
 assert.equal(G.sign('rex')??null,null);
 const peer=G.S.free.find(w=>w.id!=='rex'&&D.divisionOf(w)===D.divisionOf('rex'));assert.ok(peer);
 assert.equal(G.sign(peer.id)??null,null);
 const s=G.S,a=G.W('rex'),b=G.W(peer.id);
 Object.assign(a,{ring:70,psych:70,heat:70,ego:80,wage:200,training:'rest',injury:0});
 Object.assign(b,{ring:70,psych:70,heat:70,ego:40,wage:300,training:'rest',injury:0});
 s.ambitions.w[a.id].kind='push';s.ambitions.w[a.id].sat=70;
 s.inbox=[];s.bonds.lastScene=-99;
 return {s,a,b};
}
function step(s,a,b,{both=false,injured=false,tag=false}={}){
 a.injury=injured?2:0;b.injury=0;
 const h={season:s.season,week:s.week,slot:'main',wid:b.id,stars:3};
 if(tag)h.members={w:[a.id,b.id],f:[]};
 s.history.unshift(h);
 if(both)s.history.unshift({...h,wid:a.id});
 G.endWeek();
}
{
 const {s,a,b}=setup();
 step(s,a,b);assert.equal(B.score(a.id,b.id),0);
 step(s,a,b);assert.equal(B.score(a.id,b.id),0);
 step(s,a,b);assert.equal(B.score(a.id,b.id),-3);
 let c=P.fairness(s,a.id,b.id);assert.equal(c.weeks,3);assert.equal(c.opportunity,true);assert.equal(c.wage,true);
 assert.equal(P.read(s,a.id,b.id).jealousy,4);assert.equal(P.read(s,b.id,a.id).jealousy,0);
 assert.match(P.fairAdvice(s,a.id,b.id),/£200 against £300/);
 step(s,a,b);assert.equal(B.score(a.id,b.id),-3,'cooldown');
 for(let i=0;i<4;i++)step(s,a,b,{both:true});
 assert.equal(P.fairness(s,a.id,b.id).opportunity,false);assert.equal(P.read(s,a.id,b.id).jealousy,0);
 const frozen=JSON.stringify(s.backstagePolitics);P.fairness(s,a.id,b.id);P.fairAdvice(s,a.id,b.id);assert.equal(JSON.stringify(s.backstagePolitics),frozen);
 assert.ok(s.backstagePolitics.fairWeeks.length<=4);G.save();assert.ok(G.load());assert.equal(JSON.stringify(G.S.backstagePolitics),frozen);
}
{
 const {s,a,b}=setup();
 for(let i=0;i<4;i++)step(s,a,b,{injured:true});
 assert.equal(B.score(a.id,b.id),0);assert.equal(P.fairness(s,a.id,b.id).opportunity,false);
}
{
 const {s,a,b}=setup();
 b.ring=95;b.psych=95;b.heat=95;
 for(let i=0;i<4;i++)step(s,a,b);
 assert.equal(B.score(a.id,b.id),0,'better established performer is not a comparable peer');
}
{
 const {s,a,b}=setup();
 for(let i=0;i<4;i++)step(s,a,b,{tag:true});
 assert.equal(P.fairness(s,a.id,b.id).opportunity,false,'both tag participants receive credit');
 assert.ok(B.score(a.id,b.id)>=0);
}
console.log('PASS BP6: sustained comparable billing, directional envy, recovery, pay context, unavailable and tag wrestlers, save roundtrip');
