'use strict';
// Fast numerical check of the actual ring-animation renderer; no browser
// installation or duplicated animation implementation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..','assets','js'),context=vm.createContext({window:{},document:{getElementById:()=>({getContext:()=>({})})},console});
for(const name of ["match-graph","match-catalog","graph-narration","technique-registry","technique-backgrounds"])vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),context,{filename:name+'.js'});
vm.runInContext('window.OfficeMatch={GRAPH:window.OfficeMatchGraph.install({}).Graph}',context);
for(const name of ['lab-audio','lab-live','lab-render'])vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),context,{filename:name+'.js'});
const result=vm.runInContext('window.OfficeRingLabRender(false,e=>{throw e},true).audit()',context);
assert.equal(result.invalid,0,'non-finite authored or solved poses');
assert.equal(result.missing.length,0,'unmapped nodes');
assert.equal(result.covered,result.edges,'unmapped graph edges');
assert.ok(result.nodes>900&&result.edges>6000,'actual complete graph');
console.log('PASS ring animation: '+result.nodes+' nodes, '+result.edges+' edges; '+result.contactReview+' / '+result.contactSamples+' contact samples exceed 2px (diagnostic, not a release gate).');
