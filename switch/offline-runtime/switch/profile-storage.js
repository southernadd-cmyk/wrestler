/* Individual Switch Hub profile saves. Resolve once at startup; do not change desktop keys. */
(function(root){
'use strict';
const keys=new Set(['the-office-switch-v22','the-office-switch-match-v1','the-office-switch-planning-v1','the-office-switch-management-mode','the-office-switch-routine-delegation','the-office-switch-broadcast-length','the-office-switch-beta-vision','the-office-switch-appearance-v1','the-office-switch-descriptions-v1']);
function prefix(search,embedded,parentOrigin,parentPath,origin){
 const q=new URLSearchParams(search);
 if(!q.has('hubProfile'))return '';
 const id=q.get('hubProfile');
 if(!embedded||parentOrigin!==origin||!/^\/switch\/(?:index\.html)?$/.test(parentPath)||!/^[a-f0-9]{32}$/.test(id)||q.getAll('hubProfile').length!==1)return null;
 return 'switch-hub-save-v1:'+id+':office:';
}
function browserPrefix(win){
 let parentOrigin='',parentPath='';
 try{parentOrigin=win.parent.location.origin;parentPath=win.parent.location.pathname}catch(_){}
 return prefix(win.location.search,win.parent!==win,parentOrigin,parentPath,win.location.origin);
}
function adapter(getStorage,scope){
 function key(k){
  if(scope===null||!keys.has(k))throw Error('Invalid Office profile save context or key');
  return scope+k;
 }
 return {getItem:k=>getStorage().getItem(key(k)),setItem:(k,v)=>getStorage().setItem(key(k),v),removeItem:k=>getStorage().removeItem(key(k)),matches:(actual,k)=>scope!==null&&keys.has(k)&&actual===key(k)};
}
const api={prefix,browserPrefix,adapter};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.OfficeProfileStorage=adapter(()=>root.localStorage,browserPrefix(root));
})(typeof window==='object'?window:globalThis);
