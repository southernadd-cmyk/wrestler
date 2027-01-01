'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
test('canonical worker and exact deterministic Switch-only snapshot',()=>{
 const worker=fs.readFileSync('switch/offline-worker.js');assert.equal(crypto.createHash('sha256').update(worker).digest('hex'),'7047be91bfad295379b4df06e5514417f9629361849adcd5cfad17236c51a620');
 execFileSync(process.execPath,['scripts/prepare-switch-offline.cjs','--check'],{stdio:'pipe'});
});
test('pinned offline voice chooses device only, preserves preference, bypasses Hub and gives reader fallback',async()=>{
 const source=fs.readFileSync('switch/vendor/narbe-choice-voice.js','utf8').split('/* upstream: voice-manager.js */')[1];
 for(const local of [true,false]){const calls=[],status={textContent:''},cloud={name:'Cloud',lang:'en-GB',localService:false},device={name:'Device',lang:'en-GB',localService:true};
  const window={location:{search:'?hubOffline=1'},navigator:{onLine:true},document:{getElementById:()=>status},NarbePlatform:{speech:{getVoices:()=>local?[cloud,device]:[cloud],onVoicesChanged(){},cancel(){},speak(t,o){calls.push([t,o.voice.name]);return {started:Promise.resolve(true),finished:Promise.resolve({reason:'end',started:true}),cancel(){}}}},settings:{open:()=>({readCached:()=>({ttsEnabled:true,voiceName:'Cloud',rate:1,pitch:1,volume:1}),save:p=>p})}}};window.parent={SwitchHubSpeech:{version:1,speak(){assert.fail('Offline never calls Hub neural speech')}}};
  vm.runInNewContext(source,{window,console,setTimeout,clearTimeout});const v=window.NarbeVoiceManager,result=await v.speak('I need help, please!',{force:true,voice:cloud}).finished;
  assert.equal(v.getSettings().voiceName,'Cloud');assert.deepEqual(calls,local?[['I need help, please!','Device']]:[]);assert.equal(result.reason,local?'end':'unavailable');if(!local)assert.equal(status.textContent,'I need help, please!');
 }
});
