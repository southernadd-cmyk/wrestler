'use strict';
// QA1 D3: the "spoke before the match" consequence line must state the career
// effects the promo actually applied. The promo raised the speaker's heat and
// (for segments and duels) moved promoter trust, but the line only gave the
// score and rivalry heat, so the match report did not add up. D5 (QA1 repeat):
// a face-to-face promo's reputation change was also unstated.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {script,promoBanks}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');
const store=new Map(),root={addEventListener(){}};
vm.runInNewContext(script.slice(0,cut),{window:root,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},Date,Math,JSON,console});
const {OfficeGame:G,OfficeMatch:MX,OfficeSegments:SG,OfficeMic:Mic}=root;
let n=0;
function career(){G.fresh();const s=G.S;s.cash=99999;s.rep=60;assert.equal(G.sign('rex'),null);s.inbox=[];s.offers=[];return s;}
const contract=()=>({id:'qa1-d3-'+(n++),pid:'crown',rid:'silas',wid:'rex',slot:'main',minutes:12,finish:'win_clean',purse:300,feudHeat:20,eventAbs:G.abs()});
function bout(k,promo){
 const M=MX.create({w:{...G.W(k.wid)},f:G.F(k.rid),p:G.P(k.pid),slot:k.slot,minutes:k.minutes,finish:k.finish,feudHeat:k.feudHeat,promo,plan:{game:'story',leash:'script',talk:'none'},seed:7+n});
 for(let i=0;i<12000&&!M.done;i++){if(M.decision&&!M.queue.length)MX.resolve(M,M.decision.options[0].id);MX.next(M);}
 assert.ok(M.done,'the bout finishes');return {...M.final,log:[]};
}
// Every other stage's effect on heat/trust is listed with a number in the same
// notes; sum those and require the promo line to account for the remainder.
const listed=(notes,re)=>notes.reduce((a,t)=>{const m=t.match(re);return a+(m?+m[1]:0);},0);
function check(label,promo){
 const s=G.S,k=contract();s.card=[k];
 const w=G.W('rex'),p=G.P('crown'),heat0=w.heat,trust0=p.trust,rep0=s.rep;
 const fin=bout(k,promo);
 // Segment trust is applied when the segment ends, before settlement.
 const preTrust=promo.v===3?promo.trustDelta||0:0;
 G.applyResult(k,fin);
 const h=s.history.find(x=>x.cid===k.id),line=h.notes.find(t=>/spoke before the match/.test(t));
 assert.ok(line,label+': promo consequence line '+JSON.stringify(h.notes));
 const heatOther=listed(h.notes.filter(t=>t!==line),new RegExp(w.short+'’s heat ([+-]?\\d+)')),trustOther=listed(h.notes.filter(t=>t!==line),/North Crown trust ([+-]?\d+)/);
 const heatPromo=listed([line],new RegExp(w.short+' heat ([+-]?\\d+)')),trustPromo=listed([line],/North Crown trust ([+-]?\d+)/);
 assert.equal(heatOther+heatPromo,w.heat-heat0,label+': listed heat changes add up ('+(w.heat-heat0)+' applied) '+JSON.stringify(h.notes));
 // trust0 was read after the segment had already applied its own trust change.
 assert.equal(trustOther+trustPromo,p.trust-trust0+preTrust,label+': listed trust changes add up '+JSON.stringify(h.notes));
 // Reputation: the other lines say "Reputation +n."; the promo line says "reputation +n".
 const repOther=listed(h.notes.filter(t=>t!==line),/Reputation ([+-]?\d+)/),repPromo=listed([line],/reputation ([+-]?\d+)/);
 assert.equal(repOther+repPromo,s.rep-rep0,label+': listed reputation changes add up ('+(s.rep-rep0)+' applied) '+JSON.stringify(h.notes));
 return {line,heatPromo,trustPromo,repPromo};
}
const seen={heat:0,trust:0,rep:0};
// Segment promos (v3): solo, interview, vignette with every first choice.
for(const type of ['solo','grilling','vignette'])for(let i=0;i<4;i++){
 career();const k=contract();
 const st=SG.begin(type,k,G.W('rex'),G.F('silas'),G.P('crown'),{banks:promoBanks('rex','silas')});
 for(let j=0;j<12&&!SG.result(st);j++){const opts=SG.ENGINES[type].rounds[st.round]?.options||[];const o=opts[(i+j)%opts.length];if(!o||!SG.choose(st,o.id))break;}
 const pr=SG.result(st);if(!pr)continue;
 const r=check(type+' '+i,pr);if(r.heatPromo)seen.heat++;if(r.trustPromo)seen.trust++;
}
// Face-to-face promos (v2) settle trust and reputation at the bell.
for(let i=0;i<16;i++){
 career();const k=contract();
 const st=Mic.begin(k,G.W('rex'),G.F('silas'),null,null,G.P('crown'),{});
 for(let j=0;j<30&&st.stage!=='done';j++){const ch=Mic.choices(st);Mic.choose(st,ch[(i*3+j)%ch.length].id);}
 const pr=Mic.result(st);if(!pr)continue;
 const r=check('duel '+i,pr);if(r.heatPromo)seen.heat++;if(r.trustPromo)seen.trust++;if(r.repPromo)seen.rep++;
}
assert.ok(seen.rep>=2,'promo reputation is reported '+JSON.stringify(seen));
assert.ok(seen.heat>=3,'promo heat is reported '+JSON.stringify(seen));
console.log('PASS QA1 D3/D5: promo heat, trust and reputation changes appear in the consequence line ('+JSON.stringify(seen)+').');
