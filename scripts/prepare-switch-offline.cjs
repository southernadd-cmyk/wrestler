/* Deterministic Switch-only release closure; the original desktop site and
 * normal Switch entry remain unchanged. Mirrored files reuse the source Git
 * blobs, keeping offline assets local to the canonical game-worker scope. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),base=path.join(root,'switch'),mirror=path.join(base,'offline-runtime'),check=process.argv.includes('--check');
const files=new Set(),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const safe=p=>p.split('/').every(s=>/^[A-Za-z0-9_. -]+$/.test(s)&&s!=='.'&&s!=='..'&&!s.startsWith('.'));
function add(p){assert.ok(safe(p),'unsafe runtime path '+p);const full=path.join(root,p);assert.ok(fs.lstatSync(full).isFile()&&!fs.lstatSync(full).isSymbolicLink(),'invalid runtime asset '+p);files.add(p);}
function entries(dir,regex){for(const f of fs.readdirSync(path.join(root,dir)).sort())if(regex.test(f))add(dir+'/'+f);}
const entry=fs.readFileSync(path.join(base,'index.html'),'utf8'),ring=fs.readFileSync(path.join(root,'ring-animation-lab.html'),'utf8');
// Every local entry script, stylesheet, playable image and favicon. Ignore
// metadata-only OG/Twitter URLs and the base tag itself.
for(const m of entry.matchAll(/<(?:script|link|img)\b[^>]*\b(?:src|href)="([^"#?]+)(?:\?[^"#]*)?"/gi)){const p=m[1];if(!/^https?:/.test(p)&&p!=='../')add(p);}
add('ring-animation-lab.html');add('assets/js/ring-portrait-sample.js');
const dynamic=ring.match(/const files=live\?(\[.*?\]):/);assert.ok(dynamic,'ring dependency declaration changed');for(const n of JSON.parse(dynamic[1]))add('assets/js/'+n+'.js');
for(const n of ['lab-audio','lab-live','lab-render','tag-match'])add('assets/js/'+n+'.js');
// Individual age cells are the real portraits and ring skin/cloth samplers.
// The ten larger atlas sheets are unused in the Switch renderer. Keep every
// current/future career cell and complete legacy portrait/belt fallbacks.
entries('assets/portrait-ages/cells',/^\d{2}-[0-8]-[0-7]\.webp$/);entries('assets/portraits',/\.(?:png|webp)$/);entries('assets/belts',/\.webp$/);add('assets/portrait-atlas.png');
entries('assets/promo-banks',/^[a-z0-9-]+\.[a-f0-9]{8}\.json$/);entries('switch/fonts',/\.(?:txt|md)$/i);add('LICENSE');add('CONTENT-LICENSE.md');
assert.ok([...files].every(f=>!/^assets\/audio\//.test(f)&&!/^assets\/portrait-ages\/atlas-/.test(f)),'desktop audio/atlas not part of Switch runtime');
const ordered=[...files].sort();
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{assert.ok(!e.isSymbolicLink(),'No symlinks in mirror');const p=path.join(dir,e.name);return e.isDirectory()?walk(p):[p];});}
if(check){assert.deepEqual(walk(mirror).map(p=>path.relative(mirror,p).split(path.sep).join('/')).sort(),ordered,'Offline runtime closure changed; regenerate snapshot');for(const f of ordered)assert.deepEqual(fs.readFileSync(path.join(mirror,f)),fs.readFileSync(path.join(root,f)),'Stale offline mirror '+f);}
else {fs.rmSync(mirror,{recursive:true,force:true});for(const f of ordered){const p=path.join(mirror,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.copyFileSync(path.join(root,f),p);}execFileSync(process.execPath,[path.join(__dirname,'generate-offline-manifest.cjs'),base,'office','index.html','hub.config.json','offline-runtime'],{stdio:'inherit'});}
const listed=['hub.config.json','index.html',...ordered.map(f=>'offline-runtime/'+f)].sort(),m=JSON.parse(fs.readFileSync(path.join(base,'offline-manifest.json')));assert.equal(m.schemaVersion,1);assert.equal(m.gameId,'office');assert.equal(m.entry,'index.html');assert.deepEqual(m.files.map(f=>f.path),listed,'Wrong snapshot closure');let total=0;for(const f of m.files){const b=fs.readFileSync(path.join(base,f.path));assert.equal(f.bytes,b.length,f.path);assert.equal(f.sha256,hash(b),f.path);assert.ok(b.length<=64*1024*1024);total+=b.length;}assert.equal(total,m.totalBytes);assert.ok(total<=256*1024*1024);assert.equal(m.version,hash(JSON.stringify(m.files)));console.log('Verified Office Switch offline release',m.files.length,total,m.version);
