'use strict';
const assert=require('node:assert/strict');
const {enabled,create}=require('../switch/keyboard-choice.js');
const origin='https://example.test',parent={location:{origin,pathname:'/switch/'}};
function candidate(search='?hubKeyboard=1',host=parent){return {location:{origin,search},parent:host};}
assert.equal(enabled(candidate()),true);
assert.equal(enabled(candidate('?hubKeyboard=1',{location:{origin,pathname:'/switch/index.html'}})),true);
for(const q of ['', '?hubKeyboard=0','?hubKeyboard=1&hubKeyboard=1','?hubKeyboard=true'])assert.equal(enabled(candidate(q)),false);
assert.equal(enabled(candidate('?hubKeyboard=1',{location:{origin,pathname:'/other/'}})),false);
assert.equal(enabled(candidate('?hubKeyboard=1',{location:{origin:'https://other.test',pathname:'/switch/'}})),false);
const standalone=candidate();standalone.parent=standalone;assert.equal(enabled(standalone),false);
assert.equal(enabled(candidate('?hubKeyboard=1',{get location(){throw Error('cross origin')}})),false);

const listeners=new Map(),spoken=[],seen=[];
const doc={activeElement:null,focused:true,hasFocus(){return this.focused},addEventListener(k,f){listeners.set(k,f)},removeEventListener(k){listeners.delete(k)}};
function item(id){const element={focus(){doc.activeElement=this;listeners.get('focusin')?.({target:this});}};return {id,element};}
let items=[item('one'),item('two')];
const native=create({document:doc,getLabel:x=>x.id,speak:t=>spoken.push(t),onHighlight:(x,state)=>seen.push([x?.id,state])});
native.open(items,{restoreId:'two'});
assert.equal(native.getState().id,'two');
assert.deepEqual(spoken,[],'redrawing a screen does not interrupt its narration');
items[0].element.focus();assert.deepEqual(spoken,['one']);
native.setSuspended(true);items[1].element.focus();assert.equal(native.getState().id,'two');assert.deepEqual(spoken,['one']);
native.setSuspended(false);native.announceCurrent();assert.deepEqual(spoken,['one','two']);
items=[item('one'),item('two')];native.setItems(items,{restoreId:'two'});assert.equal(doc.activeElement,items[1].element);
doc.focused=false;native.open([item('another')]);assert.equal(native.getState().id,null);assert.equal(doc.activeElement,items[1].element);
assert.equal(native.getState().parked,false);assert.equal(native.getState().braked,false);
native.dispose();assert.equal(listeners.size,0);
console.log('PASS trusted native opt-in, focus restoration, narrative gating and disposal');
