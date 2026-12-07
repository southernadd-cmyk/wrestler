'use strict';
// Switch catch-up S6: promo polish. The desktop shows promo effects as columns and arrows, traces the
// crowd's swings and lets the vignette's settings be filtered and sorted. The Switch reads all of it as
// words. A tag offer's terms name the team, never "your wrestler".
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {script}=require('./_source.cjs');
const store=new Map(),root={addEventListener(){}};
vm.runInNewContext(script.slice(0,script.indexOf('/* THE OFFICE — interface v3')),{window:root,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},Date,Math,JSON,console});
const {OfficeData:D,OfficeGame:G,OfficeMic:Mic,OfficeSegments:SG}=root;
const app=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8').replace(/\r\n/g,'\n');
function lift(name){
 const at=app.search(new RegExp('^function '+name+'\\(','m'));assert.ok(at>=0,'switch/app.js defines '+name);
 let i=app.indexOf('){',at)+1,d=0;for(;i<app.length;i++){if(app[i]==='{')d++;else if(app[i]==='}'&&--d===0)break;}
 return app.slice(at,i+1);
}
const consts=['RISK_WORDS','FINISH_EXPLANATIONS'].map(n=>app.match(new RegExp('^const '+n+'=.*$','m'))[0]);
const names=['noteCase','arrowWords','effectText','swingText','crowdTrace','segmentFilterable','segmentCategories','segmentList','finishExplanation'];
const sw={};
vm.runInNewContext(consts.join('\n')+'\n'+names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),{out:sw,Math,Set,String});
const bad=/undefined|NaN|null|\[object|[▲▼]/;

// 1. Face-to-face promo: every option's tags are read as named effects, with no arrows left over.
G.fresh();
let options=0,swings=0,i=0;const columns=new Set();
for(const w of D.TALENT)for(const f of D.FOES){
 if(i++%4)continue;
 const p=D.PROMOS[i%4],st=Mic.begin({id:'p'+i,wid:w.id,rid:f.id,pid:p.id,finish:'win_clean',slot:'main',minutes:12,eventAbs:i,feudHeat:(i%5)*20},w,f,null,null,p);
 for(let g=0;st.stage!=='done'&&g<8;g++){
  const v=Mic.view(st);
  for(const o of v.options){
   const t=sw.effectText(o.tags);options++;
   assert.ok(!bad.test(t),'reads cleanly: '+t+' from '+JSON.stringify(o.tags));
   for(const c of t.matchAll(/(?:^|\. )([A-Z][A-Za-z ]+?):/g))columns.add(c[1]);
   const risk=o.tags.find(x=>sw.effectText([x]).startsWith('Risk:'));if(risk)assert.match(t,/^Risk: /,'risk is read first');
  }
  Mic.choose(st,v.options[(g+i)%v.options.length].id);
  const trace=sw.crowdTrace(Mic.view(st).log);assert.ok(!/undefined|NaN/.test(trace),trace);
 }
 const log=Mic.view(st).log.filter(e=>e.swing);swings+=log.length;
 if(log.length){const trace=sw.crowdTrace(Mic.view(st).log),net=log.reduce((n,e)=>n+e.swing,0);
  assert.match(trace,net>0?new RegExp('Net '+net+' your way\\.$'):net<0?new RegExp('Net '+(-net)+' against you\\.$'):/Level overall\.$/);
  assert.equal((trace.match(/[+−]\d+/g)||[]).length,log.length,'every swing is in the trace');
  if(log.length>4)assert.match(sw.crowdTrace(Mic.view(st).log,4),/latest 4 of \d+/);}
}
for(const c of ['Risk','Crowd','Rivalry','Credibility','Promise','Fit'])assert.ok(columns.has(c),'the '+c+' column is read');
assert.ok(swings>=20,'crowd swings traced ('+swings+')');
assert.equal(sw.effectText(['Very risky','Stokes the rivalry','Gaz ▼','Suits tonight ▲▲']),'Risk: very risky. Rivalry: stokes it. Fit: suits tonight, strongly. Gaz: down.');
assert.equal(sw.effectText(['Intense','Production ▲▲','Crowd ▲','Feud heat ▲']),'Crowd: up. Rivalry: up. Production: well up. Also: intense.');
assert.equal(sw.crowdTrace([]),'No crowd swings yet.');
assert.equal(sw.effectText(['Intense','Crowd ▼','Risk: feud too cold']),'Crowd: down. Also: intense. Risk: feud too cold.');

// 2. The vignette's settings: filtered by category and sorted by fit, never changing what they do.
const w=G.W(D.TALENT[0].id)||D.TALENT[0],f=D.FOES[0],p=D.PROMOS[0];
const st=SG.begin('vignette',{id:'v1',wid:w.id,rid:f.id,pid:p.id,finish:'win_clean',slot:'main',minutes:12,eventAbs:1,feudHeat:40},w,f,p);
const opts=SG.view(st).options;
assert.ok(sw.segmentFilterable(opts),'the vignette settings can be narrowed');
const cats=sw.segmentCategories(opts);assert.ok(cats.length>=2);assert.equal(cats.reduce((n,c)=>n+c.count,0),opts.length,'every setting is in one category');
assert.equal(JSON.stringify(sw.segmentList(opts,{})),JSON.stringify(opts),'all, in category order, by default');
for(const c of cats)assert.ok(sw.segmentList(opts,{cat:c.id}).every(o=>o.category===c.id)&&sw.segmentList(opts,{cat:c.id}).length===c.count);
const fit=sw.segmentList(opts,{sort:'fit'});assert.equal(fit.length,opts.length);
for(let k=1;k<fit.length;k++)assert.ok((fit[k-1].score||0)>=(fit[k].score||0),'best fit first');
assert.equal(sw.segmentList(opts,{cat:'nope'}).length,opts.length,'an unknown category shows everything');
for(const o of opts)assert.ok(!bad.test(sw.effectText(o.tags)),'setting effects read cleanly');
assert.ok(!sw.segmentFilterable(opts.slice(0,5)),'a short list is never filtered');

// 3. Tag offers: the team is named.
for(const k of Object.keys(D.FINISHES).filter(k=>/^(win|lose)_/.test(k))){
 const t=sw.finishExplanation(k,{team:true,name:'Our Pair'});
 assert.ok(!/your wrestler/i.test(t),'no "your wrestler" for a team: '+t);
 if(t)assert.match(t,/^Our Pair are expected to /);
 const single=sw.finishExplanation(k,{name:'Kit'});assert.equal(single,sw.finishExplanation(k,null),'singles unchanged');
 if(single)assert.match(single,/^Your wrestler is expected to /);
}

// 4. Wiring.
assert.match(lift('bookingTerms'),/finishExplanation\(x\.finish,w\)/,'booking terms name the team');
assert.match(lift('tagOffer'),/finishExplanation\(live\.finish,\{team:true,name:live\.aName\}\)/);
assert.ok(!/Your team/.test(lift('tagOffer')),'the old "Your team" patch is gone');
const pre=lift('preMatch');
assert.match(pre,/const hint=x=>\[x\.hint,effectText\(/,'promo options read their effects');
assert.match(pre,/swingText\(e\.swing\)/,'transcript lines carry their swing');
assert.match(pre,/crowdTrace\(v\.log,done\?0:4\)/,'the crowd trace is read during and after the duel');
assert.match(pre,/a\('view','Narrow the settings or review'/);
assert.match(pre,/a\('cat','Category: /);assert.match(pre,/\{restoreId:focus\}/,'focus stays on the control just pressed');assert.match(pre,/a\('sort','Order: /);
assert.match(lift('afterScreen'),/effectText\(x\.tags\)/,'post-match options read their effects');
console.log('PASS Switch promo: '+options+' duel options read as effects, '+swings+' crowd swings traced, '+opts.length+' vignette settings in '+cats.length+' categories, tag terms name the team');

 // SW05: actual Switch menu functions, explicit paging, stable resume and no
 // destructive skip without confirmation. Context includes both partners.
 {
  const c={id:'tag',aName:'Our Pair',bName:'Rivals'};
  const st={stage:'talk',log:[{speaker:'Kit',line:'A first point.',swing:2}],team:{speaker:{id:'kit',name:'Kit',short:'Kit'},publicContext:{record:'2 wins',latest:'Won last week'}}};
  const rows=Array.from({length:8},(_,i)=>({id:'choice-'+i,label:'Choice '+i,hint:'A response',tags:['Crowd ▲'],category:i<4?'a':'b',categoryName:i<4?'A':'B',score:i}));
  let saved=null,view,load=null,writes=0,ends=0,night=0,confirmAction=null,confirmCancel=null;
  const TP={menu:()=>rows,advice:()=> 'Choose a speaker.',view:()=>({name:'Interview',options:rows,log:st.log,meterWord:'Warm',help:'Respond',read:['A tactical read'],partnerDecision:{backed:false,pending:true}}),choose:(state,id)=>{if(id==='choice-7')return false;state.log.push({speaker:'Sol',line:id});return state;},result:()=>({reaction:'Reaction',hook:'Hook',reconciliation:{reason:'Reason'}})};
  const ctx={out:{},s:()=>({}),TP,TB:{promoState:(s,id,state)=>{if(state){saved=state;writes++;}return saved;},promoDone:()=>ends++},tagNight:()=>night++,loadTagPromo:(c,id)=>load=id,reportPages:()=>{},desk:()=>{},confirm:(title,body,yes,fn,cancel)=>{confirmAction=fn;confirmCancel=cancel;},a:(id,label,run,hint)=>({id,label,run,hint}),back:run=>({id:'back',run}),screen:(title,body,options)=>{view={title,body,options};},...sw};
  const names=['tagPromoHint','tagPromoStart','tagPromoLine','tagPromoContext','tagPromo','tagPromoFilters'];
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,press=id=>view.options.find(o=>o.id===id).run();
  api.tagPromoStart(c);assert.match(view.body,/Dennis/);assert.deepEqual(Array.from(view.options,o=>o.id),['choice-0','choice-1','choice-2','next','skip']);assert.ok(!bad.test(view.options[0].hint));
  press('next');press('choice-4');assert.equal(load,'choice-4');assert.equal(writes,0);
  api.tagPromo(c,st,0);assert.match(view.body,/Team record: 2 wins/);assert.match(api.tagPromoContext(TP.view(st),st).join(' '),/Response needed/);
  press('next');press('choice-4');assert.equal(writes,1);assert.equal(st.log.at(-1).line,'choice-4');
  press('skip');assert.equal(ends,0);confirmCancel();assert.equal(ends,0);
  api.tagPromo(c,st,st.log.length,2);press('choice-7');assert.equal(writes,1);assert.equal(view.title,'Response unavailable');
  api.tagPromoStart(c);assert.equal(view.title,'Interview','resume the saved state');
  st.stage='done';api.tagPromo(c,st,0);assert.match(view.body,/Reaction/);assert.match(view.body,/Hook/);press('ring');assert.equal(ends,1);assert.equal(night,1);
  console.log('PASS SW05 tag promo paging, context, resume, rejected choices and safe skip');
 }
