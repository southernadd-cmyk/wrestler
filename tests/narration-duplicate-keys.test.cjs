'use strict';
// L5: a repeated key in a narration table silently replaces the earlier
// entry, so its lines are never heard. The same move must have one entry, and
// rope_rebound must narrate the attacker running the ropes, as the move does.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'..','assets','js','graph-narration.js');
const lines=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n').split('\n');

function tableKeys(name){
 const start=lines.findIndex(l=>l.includes('const '+name+'={'));
 assert.ok(start>=0,'table found: '+name);
 const indent=lines[start].match(/^\s*/)[0].length+1,keys=[];
 for(let i=start+1;i<lines.length;i++){
  const l=lines[i],lead=l.match(/^\s*/)[0].length;
  if(lead<indent&&/^\s*\}/.test(l))break;
  if(lead===indent)for(const m of l.trimStart().matchAll(/(?:^|[,{]\s*)([A-Za-z_$][\w$]*)\s*:/g))keys.push(m[1]);
 }
 return keys;
}
for(const name of ['ACTION_NARRATION_VARIANTS','ARC_NARRATION_VARIANTS','BROADCAST_NAMES','BROADCAST_FAMILIES','BROADCAST_FAMILY_NAMES']){
 const keys=tableKeys(name),dups=keys.filter((k,i)=>keys.indexOf(k)!==i);
 assert.ok(keys.length>5,name+' has entries');
 assert.deepEqual(dups,[],name+' has no repeated keys');
}

// The surviving entries keep every distinct line from both former copies.
const {engine}=require('./_world.cjs');
const {root:r}=engine(1);
const entry=id=>{
 const at=lines.findIndex(l=>new RegExp('^\\s{2}'+id+':\\[').test(l)),out=[];
 for(let i=at+1;!/^\s{2}\],?\s*$/.test(lines[i]);i++)out.push(lines[i].trim().replace(/^'|',?$/g,''));
 return out;
};
const lockup=entry('lockup'),rebound=entry('rope_rebound');
assert.equal(lockup.length,11,'lockup keeps 8 + 3 lines');
assert.equal(new Set(lockup).size,lockup.length,'lockup lines are distinct');
assert.ok(lockup.every(x=>!/^Another lock-up/.test(x)),'no line assumes an earlier lock-up');
assert.equal(rebound.length,5,'rope_rebound keeps 2 + 3 lines');
// The move itself: "{A} changes direction twice off the ropes." The attacker runs.
assert.match(r.OfficeMatchGraph?.A?.rope_rebound?.lines?.[0]||fs.readFileSync(path.join(__dirname,'..','assets','js','match-catalog.js'),'utf8').match(/node\('rope_rebound','([^']+)'/)[1],/\{A\} changes direction/);
for(const x of rebound){
 assert.ok(!/sends \{D\} to the ropes|\{D\} runs the ropes|\{D\} rebounds/.test(x),'rope_rebound keeps the attacker running: '+x);
 assert.ok(x.includes('{A}')&&x.includes('{D}'),'names both wrestlers: '+x);
}
console.log('PASS L5: narration tables have no repeated keys; lockup (11) and rope_rebound (5) keep every distinct line with the attacker running the ropes');
