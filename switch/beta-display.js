/* Passive, same-origin BETA-VISION transport for the Switch Edition.
   The renderer never owns career state, input, speech or match advancement. */
(function(root){'use strict';
function create(host,onError){
 let owner=null,frame=null,ready=false,booted=false,production=null,pending=[],staged=[],sentEvents=new Set(),tagKeys=new WeakMap(),serial=0,timeout=null,failed=false,current=null,playSerial=0,flushSerial=0;
 let quality='high';
 function setQuality(value){if(!['high','standard','low'].includes(value)||quality===value)return;quality=value;if(ready)send('switch-quality',{quality});}
 const copy=x=>JSON.parse(JSON.stringify(x));
 const snapshot=(m,t)=>copy(t?{...t,M:{...m,rState:m.r.getState()}}:{...m,rState:m.r.getState()});
 const send=(action,extra={})=>frame?.contentWindow?.postMessage({type:'beta-command',action,...extra},location.origin);
 function fail(){if(failed)return;failed=true;finish();flushSerial++;clearTimeout(timeout);host.dataset.betaFailed='true';host.hidden=true;frame?.remove();frame=null;pending=[];staged=[];onError?.();}
 function reset(){finish();flushSerial++;clearTimeout(timeout);frame?.remove();frame=null;owner=null;ready=false;booted=false;failed=false;production=null;pending=[];staged=[];sentEvents=new Set();tagKeys=new WeakMap();delete host.dataset.betaFailed;}
 function prepare(key,m,t,c,career){
  if(owner===key||!m||!c)return;
  reset();owner=key;
  try{
   production={version:1,contract:copy(c),career:copy(career),options:copy(m.o),checkpoint:snapshot(m,t),resume:true};
   if(t){production.format='tag';production.tag={checkpoint:production.checkpoint};}
   for(const e of m.graph?.events||[])sentEvents.add(e.seq??JSON.stringify(e));
   frame=document.createElement('iframe');frame.title='BETA-VISION ring footage';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.setAttribute('inert','');let src='ring-animation-lab.html?view=match&beta=1&switchDisplay=1&crt=0&sfx=0'+(t?'&tag=1':'');const q=location.search||'',pin=q.match(/(?:^|[?&])hubOfflineVersion=([a-f0-9]{64})(?:&|$)/);if(/(?:^|[?&])hubOffline=1(?:&|$)/.test(q)&&pin)src+='&hubOffline=1&hubOfflineVersion='+pin[1];frame.src=src;host.replaceChildren(frame);
   timeout=setTimeout(fail,8000);
  }catch(e){console.error(e);fail();}
 }
 function record(m,t,line,tagFrame){
  if(!owner||failed)return;
  try{
   const events=[];
   if(!t){for(const e of m.graph?.events||[]){const key=e.seq??JSON.stringify(e);if(!sentEvents.has(key)){sentEvents.add(key);events.push(copy(e));}}}
   let frameKey=null;if(tagFrame){if(!tagKeys.has(tagFrame))tagKeys.set(tagFrame,++serial);frameKey=tagKeys.get(tagFrame);}
   pending.push({line:copy(line),tag:!!t,checkpoint:snapshot(m,t),events,frame:tagFrame?copy(tagFrame):null,frameKey});
  }catch(e){console.error(e);fail();}
 }
 // A speech line and its visual share a bounded ticket. If the renderer
 // stalls, release both waits and leave the accessible commentary intact.
 function finish(){if(!current)return;const old=current;current=null;clearTimeout(old.timer);old.start();old.end();}
 function dispatch(){if(!current||!booted||current.sent)return;current.sent=true;send('switch-line',{...current.item,requestId:current.id});current.start();}
 function play(item){
  if(failed||!item)return;
  finish();
  let start,end;const started=new Promise(r=>start=r),finished=new Promise(r=>end=r);
  current={id:++playSerial,item,start,end,sent:false,timer:setTimeout(fail,18000)};
  dispatch();return {started,finished};
 }
 function show(){if(failed){host.hidden=true;return;}if(pending.length){staged=pending;pending=[];}host.hidden=false;}
 function speak(part){const i=staged.findIndex(x=>x.line.text===part.text&&x.line.who===part.who);if(i>=0){const item=staged[i];staged.splice(0,i+1);return play(item);}}
 async function flush(){const token=++flushSerial,lines=staged;staged=[];for(const item of lines){if(token!==flushSerial||failed)return;await play(item)?.finished;}}
 function pause(){flushSerial++;if(booted)send('switch-pause');finish();staged=[];}
 root.addEventListener('message',e=>{
  if(e.source!==frame?.contentWindow||e.origin!==location.origin)return;
  if(e.data?.type==='beta-ready'&&!ready){ready=true;send('switch-init',{production,quality});}
  else if(e.data?.type==='switch-display-ready'){booted=true;clearTimeout(timeout);dispatch();}
  else if(e.data?.type==='switch-display-done'&&current?.id===e.data.requestId)finish();
  else if(e.data?.type==='beta-error')fail();
 });
 return {prepare,record,show,speak,flush,pause,reset,setQuality};
}
root.OfficeSwitchBeta={create};
})(window);
