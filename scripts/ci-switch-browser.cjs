'use strict';
// Conservative path routing for Switch and its shared game/renderer assets.
// A missing/invalid diff is not evidence that the browser test can be skipped.
const {execFileSync}=require('node:child_process');
function requiresSwitchBrowser(files){
 return files.some(file=>{
  if(/\.(md|mdx)$/i.test(file)||file.startsWith('docs/'))return false;
  if(file==='assets/js/ui.js'||/^assets\/js\/(?:tag-(?:match|circuit|teams)-ui|office-menu-sfx|beta-vision-results)\.js$/.test(file))return false;
  return /^(switch\/|assets\/(?:js\/|css\/|promo-banks\/|portrait-ages\/|portraits\/|audio\/)|assets\/portrait-atlas\.png$|ring-animation-lab\.html$|favicon\.ico$|tests\/switch-|tests\/_source\.cjs$|scripts\/ci-switch-browser\.cjs$|\.github\/workflows\/tests\.yml$)/.test(file);
 });
}
function fromDiff(base,head){
 if(!/^[0-9a-f]{40}$/.test(base||'')||!/^[0-9a-f]{40}$/.test(head||''))return true;
 try{return requiresSwitchBrowser(execFileSync('git',['diff','--name-only','--no-renames','-z',base,head],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).split('\0').filter(Boolean));}
 catch(_){return true;}
}
if(require.main===module)process.stdout.write(String(fromDiff(process.argv[2],process.argv[3])));
module.exports={requiresSwitchBrowser,fromDiff};
