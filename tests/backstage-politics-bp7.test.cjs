'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics;
function setup({discreet=false}={}){
 G.fresh();G.S.cash=99999;assert.equal(G.sign('lyra')??null,null);
 const peer=G.S.free.find(w=>w.id!=='lyra'&&(w.ego||0)<65);assert.ok(peer);assert.equal(G.sign(peer.id)??null,null);
 const confidant=G.S.free.find(w=>w.id!==peer.id&&w.id!=='lyra');assert.ok(confidant);assert.equal(G.sign(confidant.id)??null,null);
 const listener=G.S.free.find(w=>w.id!==peer.id&&w.id!==confidant.id&&w.id!=='lyra');assert.ok(listener);assert.equal(G.sign(listener.id)??null,null);
 const s=G.S,a=G.W('lyra'),b=G.W(peer.id),c=G.W(confidant.id),d=G.W(listener.id);
 Object.assign(a,{ego:80,loyal:80,pro:85,training:'rest'});
 Object.assign(b,{ego:25,pro:85,training:'rest'});
 Object.assign(c,discreet?{ego:20,pro:95,loyal:90,age:40,fatigue:0,training:'rest'}:{ego:95,pro:20,loyal:15,age:28,fatigue:0,training:'rest'});
 Object.assign(d,{ego:20,pro:90,loyal:90,training:'rest'});
 s.inbox=[];P.migrate(s);
 const relation=(from,to)=>s.backstagePolitics.relations[P.key(from,to)]={affinity:35,trust:75,respect:10,resentment:0,jealousy:0,evidence:['first','second']};
 relation(a.id,c.id);relation(c.id,d.id);
 B.shift(a.id,b.id,-60,'test','A real disagreement','bp7:row');s.bonds.lastScene=-99;
 G.endWeek();const m=s.inbox.find(x=>x.dtype==='bond_grudge');assert.ok(m);
 return {s,a,b,c,d,m};
}
{
 const {s,a,b,c,d,m}=setup();
 assert.equal(P.gossipKnown(s,a.id)[0].status,'own complaint');
 assert.equal(P.gossipKnown(s,c.id)[0].status,'direct account');
 assert.equal(P.gossipKnown(s,c.id)[0].confidence,80);
 assert.equal(P.gossipKnown(s,b.id).length,0);assert.equal(P.gossipKnown(s,d.id).length,0);
 const before=JSON.stringify(s.backstagePolitics);P.gossipKnown(s,c.id);assert.equal(JSON.stringify(s.backstagePolitics),before);
 // Keep the grievance unresolved. First listener can tell one other person.
 G.endWeek();
 const heard=P.gossipKnown(s,d.id)[0];assert.ok(heard);assert.equal(heard.status,'hearsay');assert.equal(heard.heardFrom,c.id);assert.equal(heard.confidence,50);
 assert.equal(P.gossipKnown(s,b.id).length,0,'target not automatically omniscient');
 assert.equal(B.score(c.id,d.id),0,'hearsay alone does not change a bond');
 G.endWeek();const note=s.inbox.find(x=>x.subject==='A private grievance is getting around');assert.ok(note);assert.match(note.body.join(' '),/second-hand/);
 assert.match(note.body.join(' '),/does not establish who is at fault/);
 assert.equal(s.inbox.filter(x=>x.subject==='A private grievance is getting around').length,1);
 G.save();assert.ok(G.load());assert.equal(P.gossipKnown(G.S,d.id)[0].confidence,50);
 for(let i=0;i<4;i++)G.endWeek();assert.equal(P.gossipKnown(G.S,d.id).length,0);
 assert.equal(G.S.backstagePolitics.gossip.length,0);
}
{
 const {s,a,b,c,d,m}=setup();
 assert.match(G.answer(m.id,'sit'),/shook hands/);
 assert.equal(P.gossipKnown(s,c.id)[0].closed,true);
 G.endWeek();assert.equal(P.gossipKnown(s,d.id).length,0,'resolved private dispute no longer spreads');
 assert.equal(s.inbox.filter(x=>x.subject==='A private grievance is getting around').length,0);
}
{
 const {s,a,b,c,d}=setup({discreet:true});
 G.endWeek();assert.equal(P.gossipKnown(s,d.id).length,0,'discreet professional does not tell another wrestler');
 const note=s.inbox.find(x=>x.subject==='A private grievance is getting around');assert.ok(note);assert.match(note.body.join(' '),/heard directly/);
}
// RF6: a private gossip chain is not automatically a public article.
{
 const {s,a,b,c,d}=setup(),R=root.OfficeRingfax;
 const page=()=>R.build(G.S)[103].lines.map(l=>l.text.trim()).join(' ');
 assert.equal(R.publicRumours(s).length,0);
 assert.doesNotMatch(page(),/UNVERIFIED LOCKER-ROOM TALK/);
 G.endWeek();
 assert.ok(P.gossipKnown(s,d.id).some(x=>x.status==='hearsay'));
 assert.equal(R.publicRumours(s).length,0,'a new second-hop listener cannot leak immediately');
 Object.assign(d,{ego:95,pro:15,loyal:10,age:25,fatigue:0});
 const q=P.disposition(s,d,a.id).scores;
 assert.ok(q.discretion<45||q.opportunism>=70,'fixture qualifies as an indiscreet press source');
 G.endWeek();
 assert.equal(R.publicRumours(s).length,1,'eligible second-hand listener can leak');
 assert.match(page(),/UNVERIFIED LOCKER-ROOM TALK/);
 assert.match(page(),/no independent confirmation/i);
 const publicRow=R.publicRumours(s)[0];
 assert.deepEqual(Object.keys(publicRow).sort(),['id','stable','week']);
 const before=JSON.stringify(s);R.build(s);R.build(s);
 assert.equal(JSON.stringify(s),before,'reading cannot publish or alter a rumour');
 G.save();assert.ok(G.load());assert.equal(R.publicRumours(G.S).length,1);
 assert.equal(R.recordPublicRumour(G.S,{...publicRow,kind:'grievance_hearsay'}),false,'duplicate receipt cannot be published');
 G.endWeek();G.endWeek();
 assert.equal(R.publicRumours(G.S).length,0,'old hearsay expires from the active edition');
}
console.log('PASS BP7: source trail, private audience, one-hop relay, hearsay confidence, discretion, resolved dispute and expiry');
