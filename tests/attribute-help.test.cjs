'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/js/data.js'),'utf8'),ctx);
const D=ctx.OfficeData;
assert.equal(D.SCOUT_ATTRIBUTES.length,5);
assert.equal(D.PROFILE_ATTRIBUTES.length,10);
assert.equal(new Set(D.PROFILE_ATTRIBUTES).size,10);
for(const key of D.PROFILE_ATTRIBUTES){
 assert.ok(D.ATTRIBUTE_HELP[key]?.label);
 assert.ok(D.ATTRIBUTE_HELP[key]?.text);
}
assert.match(D.ATTRIBUTE_HELP.fatigue.text,/Higher is worse/);
assert.match(D.SCOUT_RATING_HELP,/estimates, not exact/);
const ui=fs.readFileSync(path.join(__dirname,'../assets/js/ui.js'),'utf8');
const sw=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8');
function helper(source){return source.match(/^function attributeHelp\([^\n]+\n[\s\S]*?^}/m)[0];}
const desktop=vm.runInNewContext(helper(ui)+'\nattributeHelp',{D,esc:x=>x});
const compact=desktop(D.SCOUT_ATTRIBUTES,{scouting:true});
assert.match(compact,/<details class="attribute-help"><summary>/);
assert.ok(compact.includes(D.SCOUT_RATING_HELP));
assert.ok(!compact.includes(D.ATTRIBUTE_HELP.ego.text));
assert.ok(desktop(D.PROFILE_ATTRIBUTES).includes(D.ATTRIBUTE_HELP.ego.text));
assert.ok(!desktop(D.PROFILE_ATTRIBUTES).includes(D.SCOUT_RATING_HELP));
let result,returned=false;
const reportPages=(title,lines,ret)=>{result={title,lines,ret};};
const accessible=vm.runInNewContext(helper(sw)+'\nattributeHelp',{D,reportPages});
accessible(D.SCOUT_ATTRIBUTES,()=>{returned=true;},true);
assert.equal(result.title,'Wrestler attribute guide');
assert.equal(result.lines.length,6);
assert.equal(result.lines[5],D.SCOUT_RATING_HELP);
assert.equal(result.lines[0],D.ATTRIBUTE_HELP.ring.label+': '+D.ATTRIBUTE_HELP.ring.text);
result.ret();assert.ok(returned);
accessible(D.PROFILE_ATTRIBUTES,()=>{});
assert.equal(result.lines.length,10);
assert.ok(result.lines.some(line=>line.includes(D.ATTRIBUTE_HELP.fatigue.text)));
assert.match(sw,/a\('attribute-help','What do these attributes mean\?'/);
console.log('PASS FB04: shared definitions, read-only desktop disclosure and Switch report pages, scouting estimates and condition guidance');
