const assert=require('assert');
const fs=require('fs');
const t=require('./tabs.js');
assert.deepStrictEqual(t.GROUPS.map(g=>g.label),['Reading','Chart','Tarot','School','Daily']);
assert.strictEqual(t.SECTION_TAB.empire,'reading');assert.strictEqual(t.SECTION_TAB.council,'reading');assert.strictEqual(t.SECTION_TAB.shop,undefined);
assert.strictEqual(t.SECTION_TAB.verdict,'reading');
assert.strictEqual(t.SECTION_TAB.pricing,'reading');
assert.strictEqual(t.SECTION_TAB.chart,'chart');
assert.strictEqual(t.SECTION_TAB.greats,'chart');
assert.strictEqual(t.SECTION_TAB.compare,'chart');
assert.strictEqual(t.SECTION_TAB.compat,'chart');
assert.strictEqual(t.SECTION_TAB.free,'tarot');
assert.strictEqual(t.SECTION_TAB['tarot-greats'],'tarot');
assert.strictEqual(t.SECTION_TAB.daily,'daily');
const idx=fs.readFileSync(__dirname+'/index.html','utf8');
for(const id of ['verdict','daily','free','chart','greats','tarot-greats','compare','compat','zodiac','year2027','promise','pricing','empire','council'])
  assert.ok(idx.includes('id="'+id+'"'),'section kept '+id);
assert.ok(idx.includes('tabs.js'),'tabs wired');
assert.ok(idx.includes('$4.99'),'price kept');assert.ok(idx.includes('shop.html'),'emporium linked (real shop built 2026-12-28; the old placeholder-shop ban is superseded)');assert.ok(idx.includes('empire-hero.jpg')&&idx.includes('One question.')&&idx.includes('Centuries of wisdom.'));assert.ok(idx.includes('Never provide an interpretation without explaining the wisdom behind it'));for(const n of ['The Oracle','Council of Masters','Synastry','The Arcana','The University','The Archives','The Book of Fate','The Inner Circle','ptolemy-engraving.jpg','valens-engraving.jpg','lilly-engraving.jpg'])assert.ok(idx.includes(n),'empire '+n);
for(const label of ['>Reading<','>Chart<','>Tarot<','>School<','>Daily<'])
  assert.ok(idx.includes(label),'nav '+label);
const school=fs.readFileSync(__dirname+'/school.html','utf8');
for(const tab of ['modules','timeline','glossary','progress'])
  assert.ok(school.includes('data-tab="'+tab+'"'),'school tab '+tab);
console.log('tabs.test.js OK: Reading/Chart/Tarot/School/Daily + school tabs');
