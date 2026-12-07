'use strict';
// L2: promo freshness belongs to the wrestler who delivered the promo. A tag
// result's wid is only the wrestler legal at the bell, so it must not inherit a
// partner's segment; and a team promo's spokesperson keeps it in their own
// history whether the next segment is a tag or a singles one.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const {promoBanks}=require('./_source.cjs');

const {root:r}=engine(43,null,{features:{tagTeams:true}});
const G=r.OfficeGame,B=r.OfficeTagBookings,TT=r.OfficeTagTeams,TE=r.OfficeTagMatch,TP=r.OfficeTagPromo,SG=r.OfficeSegments;
G.fresh();let s=G.S;s.cash=100000;
assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
const t=TT.create(s,'kit','sol','Promo pair').team;

// A real booked tag match with a team segment delivered by `answerer`.
function play(answerer,format,tries=0){
 assert.ok(tries<6,'a tag fixture reaches the bell');
 let o=null;for(let i=0;i<12&&!o;i++){B.makeOffers(s,G.rand,{only:t.id});o=B.offers(s,t.id).find(x=>!x.tagProgramme);if(!o)G.endWeek();}
 assert.ok(o,'a real tag offer');
 const c=B.book(s,o.key).booking;while(G.abs()<c.week)G.endWeek();
 // An opponent can become unavailable before the night: that is a genuine cancellation.
 if((s.tagBookings.fixtures||[]).find(x=>x.id===c.id)?.status!=='signed')return play(answerer,format,tries+1);
 assert.ok(B.plan(s,c.id,{game:'safe',talk:'calm',tags:'normal',starter:'kit'},{insist:true}).plan);
 const st=TP.begin(s,c.id,{banks:promoBanks(...TP.bankIds(c)),format,answerer});
 for(let n=0;n<30&&st.stage!=='done';n++)TP.choose(st,TP.choices(st)[0].id);
 B.promoDone(s,c.id,TP.result(st));
 const M=B.start(s,c.id);for(let n=0;n<9000&&!M.done;n++){if(M.M.decision&&!M.M.queue.length)TE.resolve(M,M.M.decision.options[0].id);TE.next(M);}
 assert.ok(M.done);G.atomicSettlement(()=>B.settle(s,c.id));G.endWeek();
 const h=s.history.find(x=>x.cid===c.id);
 assert.equal(h.format,'tag');assert.equal(h.promo?.team?.speaker,answerer,'the spokesperson is recorded');
 return h;
}
const foe=()=>G.F('rex')||G.W('kit');
const seen=(id,type,tag)=>{const m=SG.menu(tag?{tagTeamPromo:true}:{},G.W(id),foe(),{}).find(x=>x.id===type);const t=m.tags.find(x=>/Seen it lately/.test(x));return t?(t.match(/▼/g)||[]).length:0;};
const view=type=>({kitTag:seen('kit',type,true),solTag:seen('sol',type,true),kitSingles:seen('kit',type,false),solSingles:seen('sol',type,false)});

// Sol speaks twice. At least one of those nights must have Kit legal at the bell,
// so the old wid-based reading would credit Kit with Sol's segment.
const solNights=[play('sol','vignette'),play('sol','vignette')];
let extra=0;while(!solNights.some(h=>h.wid!==h.promo.team.speaker)&&extra++<3)solNights.push(play('sol','vignette'));
assert.ok(solNights.some(h=>h.wid!==h.promo.team.speaker),'a night where the speaker was not legal at the bell');
assert.deepEqual(view('vignette'),{kitTag:0,solTag:2,kitSingles:0,solSingles:2},'Sol owns Sol\'s vignettes in both tag and singles menus');

// Partners alternate: Kit's segment is Kit's, and Kit speaking does not age Sol's history.
play('kit','solo');
assert.equal(seen('kit','solo',true),1,'Kit\'s solo promo is Kit\'s');
assert.equal(seen('sol','solo',true),0,'Sol did not deliver the solo promo');
assert.equal(seen('sol','vignette',true),2,'Sol\'s history is untouched by Kit speaking');

// The repeat reaches the segment's consequences, not just the menu label.
{
 const w=G.W('sol'),f=foe(),p=G.P(s.history[0].pid);
 const st=SG.begin('vignette',{id:'l2-probe',pid:p.id,wid:w.id,rid:f.id,finish:'win_clean',slot:'mid',eventAbs:G.abs(),tagTeamPromo:true,promoFormat:'vignette'},w,f,p,{banks:[]});
 assert.equal(st.stale,2,'the segment carries Sol\'s repeat count');
}

// Old saves: a tag result without team promo data is not credited to whoever was legal.
{
 const saved=s.history,legacy={cid:'l2-legacy-tag',season:1,week:1,format:'tag',wid:'kit',rid:'rex',promo:{style:'Solo promo',quality:60}};
 s.history=[legacy];
 assert.equal(seen('kit','solo',true),0,'a legacy tag promo has no named speaker, so it is nobody\'s repeat');
 s.history=saved;
}

// Singles behaviour is unchanged: a singles promo belongs to the booked wrestler.
{
 const saved=s.history,single=n=>({cid:'l2-singles-'+n,season:1,week:n,pid:'pulse',wid:'kit',rid:'rex',finish:'win_clean',promo:{style:'Pre-taped vignette',quality:55}});
 s.history=[single(1),single(2),single(3)];
 assert.equal(seen('kit','vignette',false),2,'singles repeats are capped at the ▼▼ label');
 assert.equal(SG.begin('vignette',{id:'l2-s',pid:G.P(saved[0].pid).id,wid:'kit',rid:foe().id,finish:'win_clean',slot:'mid',eventAbs:G.abs()},G.W('kit'),foe(),G.P(saved[0].pid),{banks:[]}).stale,3,'three singles vignettes in the window');
 assert.equal(seen('sol','vignette',false),0,'nobody else inherits them');
 s.history=saved;
}

// Save and reload keep each partner's history.
assert.notEqual(G.save(),false);assert.ok(G.load());s=G.S;
assert.deepEqual({solV:seen('sol','vignette',true),kitV:seen('kit','vignette',true),kitS:seen('kit','solo',true)},{solV:2,kitV:0,kitS:1},'after reload');
console.log('PASS L2: promo freshness follows the speaker (either partner, alternating partners, consequences, legacy tag rows, singles unchanged, reload)');
