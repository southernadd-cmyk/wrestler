const assert=require('node:assert/strict');const fs=require('node:fs');

const m=JSON.parse(fs.readFileSync('switch/hub.config.json','utf8'));assert.equal(m.schemaVersion,1);assert.equal(m.id,'office');assert.equal(m.launchPath,'./');assert.equal(m.standalone,true);assert.equal(typeof m.hubs.switch,'boolean');assert.equal(typeof m.hubs.benny,'boolean');assert.ok(m.title&&m.description&&m.version);

