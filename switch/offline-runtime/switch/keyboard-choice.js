/* Session-only native keyboard receiver. Never changes shared scan preferences. */
(function(root){
'use strict';
function enabled(win){
 const q=new URLSearchParams(win.location.search);
 if(q.getAll('hubKeyboard').length!==1||q.get('hubKeyboard')!=='1')return false;
 try{return win.parent!==win&&win.parent.location.origin===win.location.origin&&/^\/switch\/(?:index\.html)?$/.test(win.parent.location.pathname);}
 catch(_){return false;}
}
function create({document,host,getLabel,speak,onHighlight}){
 let items=[],suspended=false,rendering=false,help=null,disposed=false;
 const current=()=>document.hasFocus()?items.find(x=>x.element===document.activeElement)||null:null;
 const state=()=>({id:current()?.id??null,parked:false,suspended,braked:false});
 const paint=()=>onHighlight(current(),state());
 function focused(e){
  if(disposed)return;
  paint();
  const item=current();
  if(item&&e.target===item.element&&!rendering&&!suspended&&!help)speak(getLabel(item));
 }
 function blurred(){queueMicrotask(()=>{if(!disposed)paint();});}
 document.addEventListener('focusin',focused);
 document.addEventListener('focusout',blurred);
 function render(list,{restoreId=null,move=true}={}){
  items=list;help=null;
  rendering=true;
  if(move&&document.hasFocus()){
   const item=items.find(x=>x.id===restoreId)||items[0];
   if(item&&item.element!==document.activeElement)item.element.focus();
  }
  rendering=false;paint();
 }
 return {
  open:render,
  setItems(list,opts={}){render(list,opts);},
  getState:state,
  setSuspended(value){suspended=!!value;paint();},
  announceCurrent(intro=''){
   const item=current();
   if(suspended||help)return;
   const message=[intro,item?getLabel(item):''].filter(Boolean).join('. ');
   if(message)speak(message);
  },
  holdForSpeech(ticket){
   help=ticket;
   Promise.resolve(ticket?.finished).then(clear,clear);
   function clear(){if(help===ticket)help=null;}
  },
  dispose(){disposed=true;help=null;items=[];document.removeEventListener('focusin',focused);document.removeEventListener('focusout',blurred);}
 };
}
const api={enabled,create};
if(typeof module!=='undefined')module.exports=api;
else {
 root.OfficeKeyboardChoices=api;
 root.officeKeyboardNavigation=enabled(root);
 if(root.officeKeyboardNavigation){
  root.document.documentElement.setAttribute('data-office-keyboard','');
  root.document.documentElement.setAttribute('data-scan-exclude','');
 }
}
})(typeof globalThis!=='undefined'?globalThis:this);
