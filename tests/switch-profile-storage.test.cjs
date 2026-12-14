'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {core}=require('./_source.cjs');
const {prefix,adapter}=require('../switch/profile-storage.js');
const origin='https://example.com',a='a'.repeat(32),b='b'.repeat(32);
const values=new Map();
const raw={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
const scope=id=>prefix('?hubProfile='+id,true,origin,'/switch/',origin);
const make=(profile,edition='switch')=>{
 const root={OfficeCareerEdition:edition,addEventListener(){}};
 if(profile!==undefined)root.OfficeProfileStorage=adapter(()=>raw,profile);
 vm.runInNewContext(core,{window:root,localStorage:raw,Date,Math,JSON,console});
 return root.OfficeGame;
};
const desktop=make(undefined,'desktop');desktop.fresh();desktop.S.cash=12345;assert.equal(desktop.save(),true);
const standalone=make('');standalone.fresh();standalone.S.cash=6789;assert.equal(standalone.save(),true);
const p1=make(scope(a)),p2=make(scope(b));
assert.equal(p1.hasSave(),false);p1.fresh();p1.S.cash=1111;assert.equal(p1.save(),true);
assert.equal(p2.hasSave(),false);p2.fresh();p2.S.cash=2222;assert.equal(p2.save(),true);
assert.equal(make(scope(a)).load().cash,1111);assert.equal(make(scope(b)).load().cash,2222);
const keys=['the-office-switch-match-v1','the-office-switch-planning-v1','the-office-switch-management-mode','the-office-switch-broadcast-length','the-office-switch-beta-vision','the-office-switch-appearance-v1','the-office-switch-descriptions-v1'];
const s1=adapter(()=>raw,scope(a)),s2=adapter(()=>raw,scope(b)),old=adapter(()=>raw,'');
for(const k of keys){old.setItem(k,'legacy');s1.setItem(k,'one');assert.equal(s2.getItem(k),null);s2.setItem(k,'two');assert.equal(s1.getItem(k),'one');assert.equal(old.getItem(k),'legacy');assert.equal(s1.matches(scope(a)+k,k),true);assert.equal(s2.matches(scope(a)+k,k),false);}
p1.wipe();s1.removeItem(keys[0]);s1.removeItem(keys[1]);assert.equal(p1.hasSave(),false);assert.equal(p2.load().cash,2222);assert.equal(s2.getItem(keys[0]),'two');assert.equal(s2.getItem(keys[1]),'two');
assert.equal(make('').load().cash,6789);assert.equal(make(undefined,'desktop').load().cash,12345);
for(const invalid of [prefix('?hubProfile='+a,false,origin,'/switch/',origin),prefix('?hubProfile='+a,true,'https://other.example','/switch/',origin),prefix('?hubProfile=bad',true,origin,'/switch/',origin),prefix('?hubProfile='+a+'&hubProfile='+b,true,origin,'/switch/',origin)]){
 assert.equal(invalid,null);const bad=make(invalid);assert.equal(bad.hasSave(),false);bad.fresh();assert.equal(bad.save(),false);assert.equal(make('').load().cash,6789);
}
assert.throws(()=>s1.setItem('narbe-hub-settings','wrong'));
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('switch/index.html'),app=read('switch/app.js');
assert.ok(html.indexOf('switch/profile-storage.js')>=0&&html.indexOf('switch/profile-storage.js')<html.indexOf('assets/js/career.js'));
assert.match(app,/profileStorage\.setItem\(MATCH_KEY/);assert.match(app,/profileStorage\.setItem\(PLAN_KEY/);
assert.match(app,/key===HUB_APPEARANCE_KEY\?localStorage\.getItem\(key\):profileStorage\.getItem\(key\)/);
assert.equal(JSON.parse(read('switch/hub.config.json')).profileSaves,1);
console.log('PASS Office profile careers, match/planning snapshots, settings, reset, legacy desktop and standalone isolation');
