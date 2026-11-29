(()=>{'use strict';
const $=id=>document.getElementById(id),frame=$('feed');let current=null,moment='match',filter='all',callsKey='',choicesKey='',afterKey='',archiveKey='',layoutKey='',soundOn=true;
const send=(action,extra={})=>frame.contentWindow?.postMessage({type:'beta-command',action,...extra},location.origin);
const txt=(id,v)=>{$(id).textContent=v??''};const num=v=>Math.max(0,Math.min(100,Number(v)||0));const pct=(id,v)=>{$(id).style.width=num(v)+'%'};
function launch(next){moment=next;current=null;callsKey='';choicesKey='';afterKey='';archiveKey='';layoutKey='';$('layoutTrack').replaceChildren();txt('layoutCount','Preparing layout…');$('lineFace').hidden=true;$('lineSpeaker').hidden=true;$('archive').replaceChildren();$('afterTalk').replaceChildren();$('calls').replaceChildren();$('afterOptions').replaceChildren();$('liveOptions').replaceChildren();$('liveDecision').hidden=true;$('tv').classList.remove('is-decision');$('pause').disabled=false;$('seek').disabled=false;txt('lineText','Preparing the ring footage…');$('betaError').hidden=true;txt('notice','Isolated layout test — no career data is saved.');txt('sound',soundOn?'Sound: on':'Sound: off');$('sound').setAttribute('aria-pressed',String(soundOn));renderMode(next==='after');frame.src='ring-animation-lab.html?view=match&beta=1&rev=684&w=rex&f=silas&promotion=crown&seed=2718&minutes=5&cornerJob=support&sfx='+(soundOn?'1':'0')+'&speed=1';}
function renderMode(after){$('matchTab').setAttribute('aria-pressed',String(!after));$('afterTab').setAttribute('aria-pressed',String(after));$('matchTab').classList.toggle('on',!after);$('afterTab').classList.toggle('on',after);$('tv').classList.toggle('is-after',after);const desk=$('controlHeading').closest('.beta-desk'),controls=$('controlHeading').closest('.beta-controls'),narration=$('watchHeading').closest('.beta-narration'),first=after?controls:narration;if(desk.firstElementChild!==first)desk.insertBefore(first,desk.firstElementChild);$('callDock').hidden=after;$('layoutPanel').hidden=after;$('matchControls').hidden=after;$('afterControls').hidden=!after;$('matchComments').hidden=after;$('afterTalk').hidden=!after;$('momentum').hidden=after;txt('stripTitle',after?'North Crown: after the bell':'North Crown live');txt('watchHeading',after?'After the bell':'Live commentary');txt('narrationNote',after?'Post-match conversation':'Commentary booth');txt('controlHeading',after?'After the bell decisions':'Ringside');txt('liveLabel',after?'AFTER THE BELL':'LIVE');}
function archive(){
 if(!current)return;const rows=current.rows||[],key=JSON.stringify([filter,rows]);if(key===archiveKey)return;archiveKey=key;
 const frag=document.createDocumentFragment(),latest=rows.at(-1);
 if(latest){txt('lineTime',latest.t);txt('lineText',latest.text);$('lNow').className='now '+latest.kind+(latest.big?' big':'')+(latest.speaker?' v-'+latest.who:'');$('lineSpeaker').hidden=!latest.speaker;$('lineFace').hidden=!latest.speaker?.img;
  if(latest.speaker){txt('lineSpeaker',latest.speaker.name);$('lineFace').alt=latest.speaker.name;if(latest.speaker.img)$('lineFace').src=latest.speaker.img;}}
 for(const row of rows.slice(0,-1).reverse()){
  if(filter==='key'&&!row.big&&!['crowd','bad','alert','rating','you'].includes(row.kind))continue;
  const li=document.createElement('li');li.className=row.kind+(row.big?' big':'')+(row.speaker?' v-'+row.who:'');const t=document.createElement('span');t.className='t';t.textContent=row.t;const s=document.createElement('span');if(row.speaker){const b=document.createElement('b');b.className='spk';b.textContent=row.speaker.short||row.speaker.name;s.append(b);}s.append(document.createTextNode(row.text));li.append(t,s);frag.append(li);
 }
 if(!frag.childNodes.length&&filter==='key'){const li=document.createElement('li');li.className='commentary-empty';li.textContent='No key moments yet. The current call remains visible above.';frag.append(li);}
 $('archive').replaceChildren(frag);
}
function renderLayout(m){
 const root=$('layoutTrack');if(!m){root.replaceChildren();layoutKey='';txt('layoutCount','Called live');return;}
 txt('layoutCount',m.done+'/'+m.total+' '+(m.unit||'beats'));
 const key=JSON.stringify(m.beats);
 if(key!==layoutKey){
  layoutKey=key;const track=document.createElement('div');track.className='ps-track';
  const icons={achieved:'✓',adapted:'↻',missed:'✗',due:'▸'},shorts={Shine:'Shine',Heat:'Heat',Comeback:'Back','Big spot':'Spot',Finish:'Fin',Vow:'Vow'};
  for(const lane of [...new Set(m.beats.map(b=>b.lane))].sort((a,b)=>a-b)){
   const row=document.createElement('div');row.className='ps-lane'+(lane===2?' vow-lane':'');
   for(const b of m.beats.filter(b=>b.lane===lane)){
    const el=document.createElement('div');el.className='ps-beat s-'+b.state+' own-'+b.owner+(b.vow?' vow':'');el.style.left=num(b.start)+'%';el.style.width=Math.min(num(b.width),100-num(b.start))+'%';el.title=b.title;el.setAttribute('role','img');el.setAttribute('aria-label',b.title+' '+b.state);
    const title=document.createElement('b'),full=document.createElement('span'),short=document.createElement('span');full.className='ps-full';short.className='ps-short';const icon=icons[b.state]?icons[b.state]+' ':'';full.textContent=icon+b.slot;short.textContent=icon+(b.short||shorts[b.slot]||b.slot);title.append(full,short);
    const move=document.createElement('span');move.textContent=b.move;el.append(title,move);
    if(b.mark!=null){const mark=document.createElement('em');mark.className='ps-mark';mark.style.left=num(b.mark)+'%';el.append(mark);}row.append(el);
   }track.append(row);
  }
  const head=document.createElement('i');head.className='ps-head';track.append(head);root.replaceChildren(track);
 }
 const head=root.querySelector('.ps-head');if(head){head.hidden=m.head==null;head.style.left=num(m.head)+'%';}
}
function renderChoices(s,after){
 const choice=s.waiting?s.choice:null,live=!!choice&&!after;
 $('tv').classList.toggle('is-decision',live);$('liveDecision').hidden=!live;$('matchControls').hidden=after||live;
 $('pause').disabled=!!choice;$('seek').disabled=!!choice||after;
 if(live){txt('controlHeading','Ringside decision · '+(choice.clock||s.clock));txt('liveDecisionTitle',choice.title);txt('liveDecisionBody',choice.body);}
 const key=JSON.stringify([after,choice]);if(key===choicesKey)return;choicesKey=key;
 const target=$(after?'afterOptions':'liveOptions'),other=$(after?'liveOptions':'afterOptions');other.replaceChildren();
 const buttons=(choice?.options||[]).map(o=>{const b=document.createElement('button');b.className='decision-option';const title=document.createElement('b');title.textContent=o.label;const hint=document.createElement('span');hint.textContent=o.hint;b.append(title,hint);b.onclick=()=>{for(const button of target.querySelectorAll('button'))button.disabled=true;send('choose',{id:o.id,token:choice.token});};return b;});
 target.replaceChildren(...buttons);
 if(live&&buttons.length){$('controlBody').scrollTop=0;buttons[0].focus({preventScroll:true});if(window.matchMedia('(max-width:899px)').matches)$('liveDecision').scrollIntoView({block:'nearest'});}
}
function render(s){current=s;const after=moment==='after'||['after','complete'].includes(s.mode);if(s.mode==='after')moment='after';renderMode(after);
 for(const [key,id] of [['w','w'],['f','f']]){const p=s[key];if(!p)continue;txt(id+'Name',p.short||p.name);pct(id+'Energy',p.energy);if(p.path&&$(''+id+'Pic').getAttribute('src')!==p.path){$(id+'Pic').src=p.path;$(id+'Pic').alt=p.name;}}
 txt('sound',s.sound?'Sound: on':'Sound: off');$('sound').setAttribute('aria-pressed',String(!!s.sound));$('sound').title=s.soundStatus||'Toggle sound';txt('notice',s.sound&&/blocked|music unavailable/i.test(s.soundStatus||'')?'Audio unavailable or blocked — click the TV to retry.':'Isolated layout test — no career data is saved.');txt('clock',s.clock);txt('stars',Number.isFinite(s.rating)?s.rating.toFixed(2)+' ★':'–');txt('crowd',s.crowd);pct('crowdBar',s.crowd);$('crowdMeter').setAttribute('aria-valuenow',String(num(s.crowd)));renderLayout(s.layout);pct('momBar',50+(Number(s.momentum)||0)/2);$('momentum').setAttribute('aria-valuenow',String(Math.round(Number(s.momentum)||0)));txt('callsLeft',s.remaining==null?'—':'●'.repeat(Math.max(0,Math.min(3,s.remaining)))+'○'.repeat(3-Math.max(0,Math.min(3,s.remaining))));txt('pause',s.paused?'Resume':'Pause');archive();
 const ck=JSON.stringify(s.calls);if(ck!==callsKey){callsKey=ck;const frag=document.createDocumentFragment();(s.calls||[]).forEach(o=>{const b=document.createElement('button');b.className='btn call';b.disabled=!o.enabled;b.textContent=o.pending?'Big spot queued':o.name;b.classList.toggle('pending',!!o.pending);b.title=o.pending?'Waiting for a legal opening':o.hint;b.onclick=()=>send('call',{id:o.id});frag.append(b);});$('calls').replaceChildren(frag);}
 if(after&&s.after){txt('afterTitle',s.after.title||s.after.stepLabel);txt('afterAsk',s.after.ask||s.after.planLabel);const k=JSON.stringify(s.after.log);if(k!==afterKey){afterKey=k;const frag=document.createDocumentFragment();for(const entry of s.after.log||[]){const row=document.createElement('div');row.className='bub '+(entry.side==='w'?'l':entry.side==='f'?'r':'c aside');const say=document.createElement('div');say.className='say';if(entry.who){const small=document.createElement('small');small.textContent=entry.who;say.append(small);}const p=document.createElement('p');p.textContent=entry.text;say.append(p);row.append(say);frag.append(row);}$('afterTalk').replaceChildren(frag);$('afterTalk').scrollTop=$('afterTalk').scrollHeight;}
 const cons=s.after.cons||[];$('consequences').hidden=!cons.length;$('cons').replaceChildren(...cons.map(o=>{const li=document.createElement('li');li.className=o.tone>0?'up':o.tone<0?'down':'';li.textContent=o.text;return li;}));}
 renderChoices(s,after);
 $('footNext').hidden=s.mode!=='complete';txt('foot',after?'The bell has gone. This is an isolated test bout.':'Layout prototype · actual ring renderer · isolated test match');}
 window.addEventListener('message',e=>{if(e.source!==frame.contentWindow||e.origin!==location.origin)return;const d=e.data;if(d?.type==='beta-ready')send('start',{moment,sound:soundOn});else if(d?.type==='beta-state')render(d.state);else if(d?.type==='beta-error'){txt('betaError','Ring view could not load: '+String(d.message));$('betaError').hidden=false;}});
 $('matchTab').onclick=()=>launch('match');$('afterTab').onclick=()=>launch('after');$('restart').onclick=()=>launch(moment);$('footNext').onclick=()=>launch('match');$('pause').onclick=()=>send('pause');$('sound').onclick=()=>{soundOn=!(current?.sound??soundOn);send('sound',{on:soundOn});};$('seek').onclick=()=>send('seek');$('camera').onchange=e=>send('camera',{value:e.target.value});for(const b of document.querySelectorAll('[data-speed]'))b.onclick=()=>{send('speed',{value:b.dataset.speed});for(const q of document.querySelectorAll('[data-speed]'))q.setAttribute('aria-pressed',String(q===b));};$('allLines').onclick=()=>{filter='all';$('allLines').setAttribute('aria-pressed','true');$('keyLines').setAttribute('aria-pressed','false');archive();};$('keyLines').onclick=()=>{filter='key';$('allLines').setAttribute('aria-pressed','false');$('keyLines').setAttribute('aria-pressed','true');archive();};launch('match');
})();