const assert=require('assert');
const fs=require('fs');
const s=require('./school.js');
assert.strictEqual(s.MODULES.length,7);
assert.strictEqual(s.totalLessons(),40);
assert.strictEqual(s.freeLessons(),4);
assert.strictEqual(s.MODULES[0].free,true);
assert.ok(s.MODULES.slice(1).every(m=>!m.free),'modules 2-7 locked');
assert.strictEqual(s.SCHOOL_PAUSED,true,'paid school paused');
assert.strictEqual(s.SCHOOL_CHECKOUT_URL,'','no school checkout link published');
assert.deepStrictEqual(s.TABS,['modules','timeline','glossary','progress','peer']);
assert.ok(htmlPeer(),'peer tab wired');
function htmlPeer(){const h=require('fs').readFileSync(__dirname+'/school.html','utf8');return h.includes('data-tab="peer"')&&h.includes('peer.js')&&h.includes('peer.css')&&h.includes('id="peer-app"');}
const titles=s.MODULES.flatMap(m=>m.lessons.map(l=>l.title)).join(' | ');
for(const name of ['Ptolemy','Valens','Dorotheus','Manilius',"Abu Ma'shar",'Lilly','Etteilla','Levi','Papus','Waite','Smith','Crowley','Jodorowsky','Pollack','Chaldeans','Mamluk','Visconti','Marseille','twelve houses','Whole-sign versus quadrant','North and South','Rahu and Ketu','Aspects','Dignities'])
  assert.ok(titles.includes(name),'missing '+name);
for(const m of s.MODULES) for(const l of m.lessons){
  assert.ok(l.intro.length>=2&&l.steps.length>=3&&l.compare&&l.exercise,l.id);
  assert.ok(l.quiz.options.length===3&&l.quiz.answer>=0&&l.quiz.answer<3&&l.quiz.why,l.id);
}
const allText=s.MODULES.flatMap(m=>m.lessons.flatMap(l=>[l.title,...l.intro,l.compare])).join(' ');
for(const term of ['1st, body','12th, isolation','angular','succedent','cadent','Head of the Dragon','Tail of the Dragon','eclipses','applying','reception','detriment','peregrine','combustion'])
  assert.ok(allText.toLowerCase().includes(term.toLowerCase()),'missing content '+term);
assert.ok(!fs.readFileSync(__dirname+'/school.js','utf8').includes('buy.stripe.com/14A'),'school Stripe link removed from code');
assert.ok(s.GLOSSARY.length>=37&&s.TIMELINE.length>=12);
const html=fs.readFileSync(__dirname+'/school.html','utf8');
const idx=fs.readFileSync(__dirname+'/index.html','utf8');
// Owner unlock: ?owner=1 or the localStorage flag unlocks all; public stays locked.
assert.strictEqual(s.OWNER_KEY,'fate-daily:school-owner:v1');
assert.strictEqual(s.OWNER_UNLOCKED,false,'no owner flag in test env');
assert.strictEqual(s.ownerFromSearch('?owner=1'),true);
assert.strictEqual(s.ownerFromSearch('?x=2&owner=0'),false);
assert.strictEqual(s.ownerFromSearch('?owner='),null);
assert.strictEqual(s.ownerFromSearch(''),null);
assert.strictEqual(s.resolveOwner('?owner=1',null),true,'url unlocks');
assert.strictEqual(s.resolveOwner('', '1'),true,'stored flag unlocks');
assert.strictEqual(s.resolveOwner('?owner=0','1'),false,'url relocks over stored flag');
assert.strictEqual(s.resolveOwner('',null),false,'public default locked');
assert.strictEqual(s.isLocked(s.MODULES[0]),false,'module 1 free');
assert.strictEqual(s.isLocked(s.MODULES[1]),true,'module 2 locked for public');
assert.ok(html.includes('href="school.html?owner=1"'),'discreet owner link');
assert.ok(html.includes('Paid modules are paused'),'paused wording public');
assert.ok(!html.includes('$49.99'),'no school price sold on page');
assert.ok(!idx.includes('School is separate, priced at $49.99'),'index no longer sells school');
assert.ok(html.includes('school.js')&&html.includes('school.css'));
assert.ok((idx.match(/school\.html/g)||[]).length>=2,'nav+hero links');
assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(html+fs.readFileSync(__dirname+'/school.js','utf8')),'emoji-free');
assert.ok(html.includes('for entertainment only'),'footer disclaimer');

// Peer tab regression: #peer must not fall back to Modules (stale-cache bug)
assert.strictEqual(s.tabFromHash('#peer'),'peer');
assert.strictEqual(s.tabFromHash('peer'),'peer');
assert.strictEqual(s.tabFromHash('#peer-review'),'peer');
assert.strictEqual(s.tabFromHash('#timeline'),'timeline');
assert.strictEqual(s.tabFromHash(''),'modules');
assert.ok(html.includes('id="tab-peer"')&&html.includes('aria-controls="peer"')&&html.includes('id="peer" role="tabpanel"'),'peer button/panel pair');
assert.ok(html.includes('school.js?v=')&&html.includes('peer.js?v='),'cache-busted scripts so new HTML never pairs with stale JS');
const sjs=fs.readFileSync(__dirname+'/school.js','utf8');
assert.ok(sjs.includes('knownTabs')&&sjs.includes('initTabs(); render();'),'DOM-derived tabs, tabs bound before render');

/* Capstone (Module 7, Advanced Practice): case studies + final assessment. */
const m7 = s.MODULES[6];
assert.ok(m7.title.includes('Advanced Practice'), 'module 7 carries the directive name');
const capstone = m7.lessons.filter(l => ['p4','p5','p6'].includes(l.id));
assert.strictEqual(capstone.length, 3, 'capstone lessons p4-p6 built');
assert.ok(capstone[2].intro.join(' ').includes('Assessment criteria'), 'final assessment states its criteria');
assert.ok(m7.lessons.some(l => (l.refs || []).some(r => r.href.includes('archives.html'))), 'lessons deep-link into the Archives');
/* Entitlement structure: invalid ids never entitled; a Worker-verified
 * active subscription is. SCHOOL_PAUSED untouched. */
(async () => {
  assert.deepStrictEqual(await s.checkUniversityEntitlement('bogus'), { entitled: false });
  const okFetch = async () => ({ ok: true, json: async () => ({ entitled: true }) });
  assert.deepStrictEqual(await s.checkUniversityEntitlement('cs_test123', okFetch), { entitled: true });
  const noFetch = async () => ({ ok: true, json: async () => ({ entitled: false }) });
  assert.deepStrictEqual(await s.checkUniversityEntitlement('cs_test123', noFetch), { entitled: false });
  assert.strictEqual(s.SCHOOL_PAUSED, true, 'checkout still paused');
  console.log('school.test.js OK: 7 modules, 40 lessons (37 + capstone), 4 free, paid modules paused, no checkout link, entitlement structure');
})().catch(e => { console.error(e); process.exit(1); });
