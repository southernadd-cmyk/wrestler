'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const cp=require('node:child_process');
const root=path.join(__dirname,'..');
const route=path.join(root,'scripts/ci-ui-suites.sh');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'office-ci-routing-'));
function git(...args){return cp.execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();}
function write(text){fs.writeFileSync(path.join(dir,'assets/js/ui.js'),text);}
try{
 git('init','-q');git('config','user.name','CI Test');git('config','user.email','ci@example.test');
 fs.mkdirSync(path.join(dir,'assets/js'),{recursive:true});
 fs.mkdirSync(path.join(dir,'tests'),{recursive:true});
 fs.writeFileSync(path.join(dir,'tests/training-desk-ui.test.cjs'),"const src = 'assets/js/ui.js';\n");
 fs.writeFileSync(path.join(dir,'tests/other-render.test.cjs'),"const src = path.join(root, 'assets', 'js', 'ui.js');\n");
 fs.writeFileSync(path.join(dir,'tests/tag-match-ui.test.cjs'),"const src = 'assets/js/tag-match-ui.js';\n");
 const poster='function posterFace(img){\n return img.url;\n}\n';
 const promo='function showPromos(){\n return OfficeMic.choose();\n}\n';
 const finance='function updateCash(){\n return state.cash;\n}\n';
 const gap='\n// unrelated spacer\n'.repeat(8);
 const original=poster+gap+promo+gap+finance;
 write(original);git('add','.');git('commit','-qm','base');
 const base=git('rev-parse','HEAD');
 function check(text){write(text);git('add','.');git('commit','-qm','change');return cp.execFileSync('bash',[route,base,git('rev-parse','HEAD')],{cwd:dir,encoding:'utf8'}).trim().split('\n');}
 let result=check(original.replace('img.url','img.fileUrl'));
 assert.deepEqual(result,['tests/other-render.test.cjs','tests/training-desk-ui.test.cjs','tests/portrait-v4.test.cjs','tests/portrait-ageing.test.cjs']);
 result=check(original.replace('OfficeMic.choose()','OfficeMic.choose(2)'));
 assert.ok(result.includes('tests/promo-flow.test.cjs'));
 assert.ok(!result.includes('tests/early-career-finances.test.cjs'));
 result=check(original.replace('img.url','img.fileUrl').replace('state.cash','state.cash+1'));
 assert.ok(result.includes('tests/early-career-finances.test.cjs'));
 assert.ok(result.includes('tests/match-flow.test.cjs'));
 assert.ok(!result.includes('tests/promo-flow.test.cjs'));
 result=check(original.replace('OfficeMic.choose()','42'));
 assert.ok(result.includes('tests/promo-flow.test.cjs'),'removed domain call is still routed');
 write(poster+promo+finance);git('add','.');git('commit','-qm','adjacent baseline');
 const adjacentBase=git('rev-parse','HEAD');
 write(poster+promo+finance.replace('state.cash','state.cash+1'));git('add','.');git('commit','-qm','adjacent finance');
 result=cp.execFileSync('bash',[route,adjacentBase,git('rev-parse','HEAD')],{cwd:dir,encoding:'utf8'}).trim().split('\n');
 assert.ok(result.includes('tests/early-career-finances.test.cjs'));
 assert.ok(!result.includes('tests/promo-flow.test.cjs'),'adjacent unchanged promo must not route');
 assert.ok(result.includes('tests/training-desk-ui.test.cjs'),'unrelated UI edits still test Training');
 assert.ok(result.includes('tests/other-render.test.cjs'),'direct UI consumers discovered automatically');
 assert.ok(!result.includes('tests/tag-match-ui.test.cjs'),'similar file names are not direct UI dependencies');
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/tests.yml'),'utf8');
 assert.match(workflow,/scripts\/ci-ui-suites\.sh "\$BASE_SHA" "\$HEAD_SHA"/);
 assert.match(workflow,/\.github\/workflows\/tests\.yml\|scripts\/ci-ui-suites\.sh\)\s*add tests\/ci-routing\.test\.cjs/);
 assert.match(workflow,/for suite in tests\/\*\.test\.cjs/);
 assert.match(workflow,/assets\/js\/ui\.js\)\s*add tests\/ui-accessibility\.test\.cjs\s*add tests\/training-desk-ui\.test\.cjs/);
 // Execute the actual workflow selector against an audit-only diff, rather
 // than merely matching the text of the new case.
 const select=workflow.slice(workflow.indexOf('      - name: Select only relevant checks'),workflow.indexOf('      - uses: actions/setup-node@v4'));
 const bash=select.slice(select.indexOf('        run: |\n')+'        run: |\n'.length).split('\n').map(l=>l.replace(/^          /,'')).join('\n');
 for(const name of ['planning-career-audit.cjs','planning-career-audit.test.cjs','planning-career-instrumentation.test.cjs','match-flow.test.cjs','_sequence-continuation.cjs'])fs.writeFileSync(path.join(dir,'tests',name),'// fixture\n');
 git('add','.');git('commit','-qm','planning audit baseline');
 const auditBase=git('rev-parse','HEAD');
 fs.appendFileSync(path.join(dir,'tests/planning-career-audit.test.cjs'),'// changed\n');
 fs.appendFileSync(path.join(dir,'tests/planning-career-audit.cjs'),'// changed\n');
 git('add','.');git('commit','-qm','planning audit change');
 const out=path.join(dir,'github-output');
 const env={...process.env,RUNNER_TEMP:dir,GITHUB_OUTPUT:out,EVENT_NAME:'pull_request',REF_TYPE:'branch',FULL_REFACTOR:'false',FOCUSED_MF:'false',BASE_SHA:auditBase,HEAD_SHA:git('rev-parse','HEAD')};
 fs.writeFileSync(out,'');
 cp.execFileSync('bash',['-c',bash],{cwd:dir,env,encoding:'utf8'});
 assert.deepEqual(fs.readFileSync(path.join(dir,'fast-suites.txt'),'utf8').trim().split('\n').sort(),['tests/match-flow.test.cjs','tests/planning-career-instrumentation.test.cjs']);
 assert.match(fs.readFileSync(out,'utf8'),/mode=targeted/);
 for(const name of ['world-economy-balance.test.cjs','_standing-selectivity.cjs','world-standing-selectivity.test.cjs'])fs.writeFileSync(path.join(dir,'tests',name),'// fixture\n');
 git('add','.');git('commit','-qm','standing baseline');
 const standingBase=git('rev-parse','HEAD');
 fs.appendFileSync(path.join(dir,'tests/_standing-selectivity.cjs'),'// change\n');
 git('add','.');git('commit','-qm','standing policy edit');
 fs.writeFileSync(out,'');
 cp.execFileSync('bash',['-c',bash],{cwd:dir,env:{...env,BASE_SHA:standingBase,HEAD_SHA:git('rev-parse','HEAD')},encoding:'utf8'});
 assert.deepEqual(fs.readFileSync(path.join(dir,'fast-suites.txt'),'utf8').trim().split('\n').sort(),['tests/world-economy-balance.test.cjs','tests/world-standing-selectivity.test.cjs']);
 assert.match(workflow,/OFFICE_ECONOMY_FAST: '1'/);
 assert.match(workflow,/OFFICE_STANDING_REPLAY: '1'/);
 for(const event of ['schedule','workflow_dispatch']){
  fs.writeFileSync(out,'');
  cp.execFileSync('bash',['-c',bash],{cwd:dir,env:{...env,EVENT_NAME:event},encoding:'utf8'});
  assert.match(fs.readFileSync(out,'utf8'),/mode=full/);
 }
 fs.writeFileSync(out,'');
 cp.execFileSync('bash',['-c',bash],{cwd:dir,env:{...env,FULL_AUDIT:'true'},encoding:'utf8'});
 assert.match(fs.readFileSync(out,'utf8'),/mode=full/);
 // Exercise the real shard loop with synthetic Node suites, including the
 // two special long audits. Every ordinary test must run once, and a
 // failure must not prevent the remaining suites in its shard from running.
 const full=workflow.slice(workflow.indexOf('      - name: Run assigned suites without early exit'),workflow.indexOf('  planning-career-audit:'));
 const loop=full.slice(full.indexOf('        run: |\n')+'        run: |\n'.length).trimEnd().split('\n').map(l=>l.replace(/^          /,'')).join('\n');
 const shardDir=path.join(dir,'shard-fixtures');
 fs.mkdirSync(path.join(shardDir,'tests'),{recursive:true});
 const expected=Array.from({length:24},(_,i)=>'case-'+String(i).padStart(2,'0')+'.test.cjs').concat('world-economy-balance.test.cjs');
 const fixtures=expected.concat('planning-career-audit.test.cjs');
 for(const file of fixtures)fs.writeFileSync(path.join(shardDir,'tests',file),"require('node:fs').appendFileSync('ran.txt', "+JSON.stringify(file+'\n')+");\n"+(file==='case-00.test.cjs'?'process.exitCode=1;\n':''));
 for(const shard of ['0','1','2','3','4','5','economy']){
  const result=cp.spawnSync('bash',['-c',loop],{cwd:shardDir,env:{...process.env,SHARD:shard},encoding:'utf8'});
  assert.equal(result.status,shard==='0'?1:0,result.stdout+'\n'+result.stderr);
 }
 assert.deepEqual(fs.readFileSync(path.join(shardDir,'ran.txt'),'utf8').trim().split('\n').sort(),expected.sort());
 assert.match(workflow,/needs: \[tests, full-simulation, planning-career-audit, browser\]/);
 assert.match(workflow,/\[\[ "\$ROUTING" == success && "\$SIMULATION" == success && "\$PLANNING" == success && "\$BROWSER" == success \]\]/);
 assert.match(workflow,/suites=\(.*tests\/tag-career-browser\.cjs\)/);
 assert.match(workflow,/planning-career-audit:\s*\n\s*name: Full planning career audit/);
 assert.match(workflow,/run: node tests\/planning-career-audit\.test\.cjs/);

 const {requiresSwitchBrowser,fromDiff}=require('../scripts/ci-switch-browser.cjs');
 for(const file of ['switch/app.js','switch/vendor/graphics-quality.js','switch/fonts.css','assets/js/career.js','assets/js/lab-live.js','assets/js/ring-portrait-sample.js','assets/js/tag-match.js','assets/css/core.css','assets/promo-banks/worker.json','assets/portrait-ages/cells/1.webp','assets/audio/a.ogg','ring-animation-lab.html','tests/switch-accessibility-browser.cjs','.github/workflows/tests.yml','scripts/ci-switch-browser.cjs']){
  assert.equal(requiresSwitchBrowser([file]),true,file);
 }
 for(const file of ['readme.md','switch/README.md','docs/switch-audit.md','assets/js/ui.js','assets/js/tag-match-ui.js','tests/other.test.cjs']){
  assert.equal(requiresSwitchBrowser([file]),false,file);
 }
 const switchRoute=require.resolve('../scripts/ci-switch-browser.cjs');
 fs.mkdirSync(path.join(dir,'switch'),{recursive:true});
 fs.writeFileSync(path.join(dir,'switch','app.js'),'// fixture\n');
 git('add','.');git('commit','-qm','switch routing fixture');
 const switchHead=git('rev-parse','HEAD');
 assert.equal(cp.execFileSync('node',[switchRoute,switchHead,switchHead],{cwd:dir,encoding:'utf8'}),'false');
 fs.appendFileSync(path.join(dir,'switch','app.js'),'// edit\n');
 git('add','.');git('commit','-qm','switch runtime edit');
 assert.equal(cp.execFileSync('node',[switchRoute,switchHead,git('rev-parse','HEAD')],{cwd:dir,encoding:'utf8'}),'true');
 assert.equal(fromDiff('bad','bad'),true);
 assert.match(workflow,/SWITCH_CHANGED: \$\{\{ steps.browser-route.outputs.switch \}\}/);
 assert.match(workflow,/steps.browser-route.outputs.run == 'true'/);
 assert.match(workflow,/if \[\[ "\$EXPLICIT_AUDIT" != "true" \]\]; then\s+node tests\/switch-accessibility-browser.cjs/);
 console.log('PASS CI routing: portrait, promo, finance and focused planning audit; full audit retained separately');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
