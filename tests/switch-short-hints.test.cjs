'use strict';
// Benny's Hub ACCESSIBILITY.md §9: "keep it short — it is read aloud at every scan step". In Short
// mode (the default) a decision's scan step speaks its name and a read of at most fifteen words,
// built from its effects, with risk and fit kept first; the screen and "Details and conversation"
// still give everything, and Full mode speaks every word. Real promos, vignettes and backstage
// rooms from the engine are read with the Switch's own helpers, lifted from switch/app.js.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {script}=require('./_source.cjs');
const store=new Map(),root={addEventListener(){}};
vm.runInNewContext(script.slice(0,script.indexOf('/* THE OFFICE — interface v3')),{window:root,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},Date,Math,JSON,console});
const {OfficeData:D,OfficeGame:G,OfficeMic:Mic,OfficeSegments:SG,OfficeRoom:Room}=root;
const app=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8').replace(/\r\n/g,'\n');
function lift(name){
 const at=app.search(new RegExp('^function '+name+'\\(','m'));assert.ok(at>=0,'switch/app.js defines '+name);
 let i=app.indexOf('){',at)+1,d=0;for(;i<app.length;i++){if(app[i]==='{')d++;else if(app[i]==='}'&&--d===0)break;}
 return app.slice(at,i+1);
}
const line=n=>app.match(new RegExp('^const '+n+'=.*$','m'))[0];
const names=['joinSpoken','noteCase','arrowWords','effectText','wordCount','firstSentence','spokenChoice','compactTag','cap1','shortRead'];
const sw={};
vm.runInNewContext([line('RISK_WORDS'),line('DESC_KEY'),line('SHORT_FIXED'),line('SHORT_NOUNS'),"let descMode='short';",...names.map(lift),...names.map(n=>'out.'+n+'='+n+';'),'out.CAP=SPOKEN_CAP;'].join('\n'),{out:sw,String,localStorage:{getItem:()=>null}});
const CAP=sw.CAP,bad=/undefined|NaN|null|\[object|[▲▼]|\.\.|, \./;
assert.equal(CAP,15);
const choice=(label,tags,prose)=>({label,hint:[prose,sw.effectText(tags)].filter(Boolean).join(' '),short:tags.length?sw.shortRead(label,tags):null});
const stats={};
function check(kind,x,tags){
 const short=sw.spokenChoice(x,'short'),full=sw.spokenChoice(x,'full');
 assert.equal(full,sw.joinSpoken(x.label,x.hint),'Full mode speaks every word');
 assert.ok(sw.wordCount(short)<=Math.max(CAP,sw.wordCount(x.label)),kind+' over the cap: '+short);
 assert.ok(!bad.test(short),kind+' reads cleanly: '+short);
 assert.ok(short.startsWith(x.label),'the name comes first');
 if(short===full){const st=stats[kind]??={n:0,before:0,after:0,max:0};st.n++;st.before+=sw.wordCount(full);st.after+=sw.wordCount(short);st.max=Math.max(st.max,sw.wordCount(short));return;}
 const risk=tags.find(t=>sw.shortRead('',[t]).match(/^(Safe|Steady|Risky|Very risky)\.$/));
 if(risk&&sw.wordCount(x.label)<=CAP-2)assert.ok(short.includes(risk+'.'),'risk is kept: '+short);
 const fit=tags.find(t=>/^(Suits|Wrong for) tonight/.test(t));
 if(fit&&sw.wordCount(x.label)<=CAP-5)assert.match(short,/(Good|Strong|Poor|Very poor) fit tonight\./,'fit is kept: '+short);
 const st=stats[kind]??={n:0,before:0,after:0,max:0};st.n++;st.before+=sw.wordCount(full);st.after+=sw.wordCount(short);st.max=Math.max(st.max,sw.wordCount(short));
}
// 1. Face-to-face promos and vignettes across many pairings.
G.fresh();let i=0,example=null;
for(const w of D.TALENT)for(const f of D.FOES){
 if(i++%4)continue;
 const p=D.PROMOS[i%4],st=Mic.begin({id:'p'+i,wid:w.id,rid:f.id,pid:p.id,finish:'win_clean',slot:'main',minutes:12,eventAbs:i,feudHeat:(i%5)*20},w,f,null,null,p);
 for(let g=0;st.stage!=='done'&&g<8;g++){const v=Mic.view(st);for(const o of v.options){const tags=[...(o.tags||[]),...(o.risk?[o.risk]:[])],x=choice(o.label,tags,o.hint);check('face-to-face',x,tags);if(!example||sw.wordCount(sw.spokenChoice(x,'full'))>sw.wordCount(sw.spokenChoice(example,'full')))example=x;}Mic.choose(st,v.options[(g+i)%v.options.length].id);}
 const sg=SG.begin('vignette',{id:'v'+i,wid:w.id,rid:f.id,pid:p.id,finish:'win_clean',slot:'main',minutes:12,eventAbs:i,feudHeat:40},w,f,p);
 for(let g=0;SG.view(sg).stage!=='done'&&g<5;g++){const v=SG.view(sg);for(const o of v.options){const tags=[...(o.tags||[]),...(o.risk?[o.risk]:[])];check('segment',choice(o.label,tags,o.hint),tags);}SG.choose(sg,v.options[0].id);}
}
// 2. Backstage rooms: the conversation's responses.
let j=0;
for(const w of D.TALENT.slice(0,8))for(const f of D.FOES.slice(0,4)){
 const p=D.PROMOS[j++%4],c={id:'r'+j,wid:w.id,rid:f.id,pid:p.id,slot:'main',finish:['win_clean','lose_clean','win_dirty'][j%3],minutes:15,eventAbs:100+j,purse:400};
 const st=Room.begin(c,w,f,p);
 for(let g=0;g<6&&st.stage!=='done';g++){const v=Room.view(st);if(!v.options?.length)break;for(const o of v.options){const tags=o.tags||[];check('backstage',choice(o.label,tags,o.hint),tags);}try{Room.act(st,v.options[0].id);}catch(_){break;}}
}
for(const k of ['face-to-face','segment','backstage'])assert.ok(stats[k]?.n>=50,k+' sampled ('+(stats[k]?.n||0)+')');
// 3. A choice with no effects falls back to its first sentence; short ones are untouched.
assert.equal(sw.spokenChoice({label:'Ask for a higher fee',hint:'Up to 20% more; accepting a raise costs 2 promoter trust.'},'short'),'Ask for a higher fee. Up to 20% more; accepting a raise costs 2 promoter trust.');
assert.equal(sw.spokenChoice({label:'Broadcast picture: Off',hint:'A still picture of the match beside the commentary. It is never selected, and the commentary says everything it shows.'},'short'),'Broadcast picture: Off. A still picture of the match beside the commentary.');
assert.equal(sw.shortRead('Count the minutes they can last',['Risky','Wins the crowd','Stokes the rivalry','Wrong for tonight ▼▼']),'Risky. Wins crowd, stokes rivalry. Very poor fit tonight.');
assert.equal(sw.shortRead('Watching tape of Barr',['Intense','Crowd ▼','Production ▼','Risk: feud too cold']),'Intense. Crowd down, production down. Feud too cold.');
assert.equal(sw.shortRead('Complain about the journey',['Very risky','Stokes the rivalry','Gaz ▼']),'Very risky. Stokes rivalry, Gaz down.');
// Names keep their capital mid-sentence; ordinary notes do not.
assert.equal(sw.effectText(['Moya’s style','More risk','Knox objects','Dennis recommends','Works the neck']),'Also: Moya’s style, more risk, Knox objects, Dennis recommends, works the neck.');
assert.equal(sw.shortRead('Hit the ropes',['Small gain','Rain’s style']),'Rain’s style. Small gain.');
// Zero and both directions are different, and the direction order can vary.
assert.equal(sw.effectText(['Feud heat – or ▲','Bond ▲ or ▼','Morale ▲ or –']),'Rivalry: unchanged or up. Bond: up or down. Morale: up or unchanged.');
assert.equal(sw.effectText(['Bond ▼ or ▲','Morale ▲▲ or – or ▼▼']),'Bond: down or up. Morale: well up or unchanged or well down.');
assert.equal(sw.effectText(['Crowd – or ▲▲','Bond – or ▼']),'Crowd: unchanged or well up. Bond: unchanged or down.');
assert.equal(sw.arrowWords('Feud heat – or ▲'),'Feud heat unchanged or up');
assert.match(sw.shortRead('Shake hands',['Feud heat – or ▲']),/unchanged or up/);
assert.equal(sw.spokenChoice(choice('Shake hands',['Bond ▲ or –'],'A risky handshake.'),'full'),'Shake hands. A risky handshake. Bond: up or unchanged.');
// 4. Wiring: the scan speaks spokenChoice; Settings offers Short / Full; every decision screen has
// Details and conversation (or the full text in its review menu) and stays at five choices.
assert.match(app,/getLabel:x=>spokenChoice\(x\)/);
assert.match(app,/a=\(id,label,run,hint='',short=null\)=>\(\{id,label,run,hint,short\}\)/);
assert.match(lift('settings'),/a\('descriptions','Choice descriptions: '\+\(descMode==='full'\?'Full':'Short'\)/);
assert.match(app,/profileStorage\.getItem\(DESC_KEY\)==='full'\?'full':'short'/,'Short is the default');
for(const f of ['preMatch','roomScreen','afterScreen'])assert.match(lift(f),/a\('details','Details and conversation',\(\)=>choiceDetails\(shown,/,f+' offers the choices in full');
assert.match(lift('preMatch'),/a\('full','Hear the settings in full'/,'the vignette settings can be heard in full');
assert.match(lift('negotiation'),/a\('full','Hear these responses in full'/);
assert.ok(!/a\('history','Review conversation',\(\)=>(preMatch|roomScreen|afterScreen)\(0,'history',(null|'',null),?(here|returnHere)\)\)\);\n/.test(app),'the old stand-alone Review conversation stops are folded into Details');
const fmt=k=>k+' '+(stats[k].before/stats[k].n).toFixed(0)+' → '+(stats[k].after/stats[k].n).toFixed(0)+' words (max '+stats[k].max+')';
console.log('LONGEST BEFORE: '+sw.spokenChoice(example,'full')+'\nAFTER: '+sw.spokenChoice(example,'short'));
console.log('PASS Switch short hints: '+['face-to-face','segment','backstage'].map(fmt).join('; '));
