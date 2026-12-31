const assert=require('assert');
const fs=require('fs');
const t=require('./tabs.js');
/* Dec 29 redesign: one bottom menu — Ask / Today / Chart / Tarot / More. */
assert.deepStrictEqual(t.GROUPS.map(g=>g.label),['Ask','Today','Chart','Tarot','More']);
assert.deepStrictEqual(t.GROUPS.map(g=>g.id),['ask','today','chart','tarot','more']);
assert.strictEqual(t.SECTION_TAB.verdict,'ask');
assert.strictEqual(t.SECTION_TAB.empire,'ask');
assert.strictEqual(t.SECTION_TAB.year2027,'ask');
assert.strictEqual(t.SECTION_TAB['today-preview'],'ask');
assert.strictEqual(t.SECTION_TAB['council-preview'],'ask');
assert.strictEqual(t.SECTION_TAB.daily,'today');
assert.strictEqual(t.SECTION_TAB.chart,'chart');
assert.strictEqual(t.SECTION_TAB.greats,'chart');
assert.strictEqual(t.SECTION_TAB.compare,'chart');
assert.strictEqual(t.SECTION_TAB.compat,'chart');
assert.strictEqual(t.SECTION_TAB.zodiac,'chart');
assert.strictEqual(t.SECTION_TAB.free,'tarot');
assert.strictEqual(t.SECTION_TAB['tarot-greats'],'tarot');
assert.strictEqual(t.SECTION_TAB.spreads,'tarot');
assert.strictEqual(t.SECTION_TAB.council,'more');
assert.strictEqual(t.SECTION_TAB.synthesis,'more');
assert.strictEqual(t.SECTION_TAB.archives,'more');
assert.strictEqual(t.SECTION_TAB.pricing,'more');
assert.strictEqual(t.SECTION_TAB.promise,'more');
assert.strictEqual(t.SECTION_TAB.shop,undefined);
const idx=fs.readFileSync(__dirname+'/index.html','utf8');
for(const id of ['verdict','daily','free','chart','greats','tarot-greats','compare','compat','zodiac','year2027','promise','pricing','empire','council','today-preview','council-preview','chart-chooser','tarot-head','archives','synthesis','spreads'])
  assert.ok(idx.includes('id="'+id+'"'),'section kept '+id);
assert.ok(idx.includes('tabs.js'),'tabs wired');
assert.ok(idx.includes('$4.99'),'price kept');assert.ok(fs.readFileSync(__dirname+'/tabs.js','utf8').includes('shop.html'),'emporium linked from the More rooms list (real shop built 2026-12-28; the old placeholder-shop ban is superseded)');assert.ok(idx.includes('One question. Centuries of wisdom.'));/* exact-app headline, Perplexity's 10-point diff under Mosaic's "I want this exact app" ruling Dec 29 */assert.ok(!idx.includes('Start with a question.'));/* reconciliation-round headline retired by the exact-app diff */assert.ok(idx.includes('Never provide an interpretation without explaining the wisdom behind it'));for(const n of ['The Oracle','Council of Masters','Synastry','The Arcana','The University','The Archives','The Book of Fate','The Inner Circle','ptolemy-engraving.jpg','valens-engraving.jpg','lilly-engraving.jpg'])assert.ok(idx.includes(n),'empire '+n);
/* The old stacked top nav is gone from the home page: the brand bar
   carries no menu, and the price cards left the hero (item 4 landed). */
assert.ok(!idx.includes('hero-offer'),'hero price cards removed');
assert.ok(!idx.includes('nav-cta'),'no topbar nav CTA remains');
assert.ok(!idx.includes('>Reading<'),'old top nav label gone');
const tabsSrc=fs.readFileSync(__dirname+'/tabs.js','utf8');
for(const label of ['"Ask"','"Today"','"Chart"','"Tarot"','"More"'])
  assert.ok(tabsSrc.includes('label: '+label),'menu label '+label);
assert.ok(tabsSrc.includes('bottom-nav'),'bottom tab bar built by tabs.js');
/* Exact-app point 9: Chart/Tarot tools are their own screens over a
   painting + choices root. */
assert.deepStrictEqual(t.SCREENS.chart.root,['chart-chooser']);
assert.deepStrictEqual(t.SCREENS.tarot.root,['tarot-head']);
assert.ok(t.SCREENS.chart.chart.includes('chart')&&t.SCREENS.chart.compare.includes('compare'),'chart tools mapped');
assert.ok(t.SCREENS.tarot.free.includes('free')&&t.SCREENS.tarot['tarot-greats'].includes('tarot-greats'),'tarot tools mapped');
assert.deepStrictEqual(t.SECTION_SCREEN['chart-chooser'],['chart','root']);
assert.deepStrictEqual(t.SECTION_SCREEN.spreads,['tarot','tarot-greats']);
const school=fs.readFileSync(__dirname+'/school.html','utf8');
for(const tab of ['modules','timeline','glossary','progress'])
  assert.ok(school.includes('data-tab="'+tab+'"'),'school tab '+tab);
console.log('tabs.test.js OK: Ask/Today/Chart/Tarot/More bottom menu + school tabs');
