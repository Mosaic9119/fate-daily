/* Dec 29 navigation work, in two rounds.
   Round 1 (repairs, deployed as 721b9ef): item 2 fonts, item 5
   Back-button, item 6 scroll offsets, item 7 School lesson count.
   Round 2 (the redesign, this build): Perplexity's mockup as the
   reference of record, approved by Mosaic — ONE bottom menu
   (Ask / Today / Chart / Tarot / More) on every page, Ask question
   first with the price cards out of the hero (item 4 landed), the
   same menu on the standalone pages via nav.js. */
const assert = require('assert');
const fs = require('fs');
const read = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8');

const tabs = read('tabs.js');
/* Item 5: tab changes push history; Back re-activates via popstate. */
assert.ok(tabs.includes('history.pushState'), 'tab change pushes history state');
assert.ok(tabs.includes('popstate'), 'popstate listener re-activates the tab');
assert.ok(!tabs.includes('replaceState'), 'no replaceState shortcut remains');
/* Item 7: the School has 40 lessons everywhere the count is stated. */
assert.ok(tabs.includes('40 lessons'), 'school copy says 40 lessons');
assert.ok(!tabs.includes('37 lessons'), 'no stale 37-lesson count in tabs.js');

/* Item 6: anchored sections clear the sticky brand bar. */
const css = read('styles.css');
assert.ok(css.includes('scroll-margin-top'), 'scroll-margin offsets present');

/* Item 2 (fonts): every page loads the home page's full font stack. */
const PAGES = ['index.html', 'archives.html', 'school.html', 'shop.html', 'reading.html',
  'journal.html', 'circle.html', 'deck.html', 'privacy.html', 'terms.html', 'delete-data.html'];
for (const p of PAGES) {
  const html = read(p);
  assert.ok(html.includes('Cinzel+Decorative'), p + ' loads Cinzel Decorative');
  assert.ok(html.includes('IM+Fell+English'), p + ' loads IM Fell English');
  assert.ok(html.includes('Pirata+One'), p + ' loads Pirata One');
}

/* Item 4 LANDED with the redesign: the hero's FREE / $4.99 price cards
   are gone; the question block leads the home page, and the $4.99 offer
   sits under the free verdict inside the funnel's verdict render. */
const idx = read('index.html');
assert.ok(!idx.includes('hero-offer'), 'price cards removed from the hero');
assert.ok(idx.includes('id="verdict-app"'), 'verdict question block present in the hero');
assert.ok(read('funnel.js').includes('paid-offer'), 'offer renders under the verdict (funnel paid-offer)');

/* The one menu: a bottom tab bar, text labels, thumb reach + safe area. */
assert.ok(css.includes('.bottom-nav'), 'bottom nav styled');
assert.ok(css.includes('env(safe-area-inset-bottom)'), 'safe-area padding on the bar');
assert.ok(css.includes('min-height:48px'), 'menu targets are at least 48px');
assert.ok(tabs.includes('bottom-nav'), 'home builds the bottom bar (tabs.js)');
assert.ok(!idx.includes('<nav aria-label="Fate Daily">'), 'no second menu in the home topbar');
for (const p of PAGES.slice(1)) {
  const html = read(p);
  assert.ok(!html.includes('site-header'), p + ': variant header removed');
  assert.ok(html.includes('nav.js'), p + ': shared bottom menu wired (nav.js)');
  assert.ok(!/<nav aria-label="Fate Daily">/.test(html), p + ': no top nav menu remains');
}
/* nav.js carries the same five labels and the five Empire rooms. */
const nav = read('nav.js');
for (const label of ['"Ask"', '"Today"', '"Chart"', '"Tarot"'])
  assert.ok(nav.includes(label), 'nav.js label ' + label);
assert.ok(nav.includes('>More</button>'), 'nav.js label More');
for (const room of ['school.html', 'archives.html', 'shop.html', 'journal.html', 'circle.html'])
  assert.ok(nav.includes(room), 'nav.js More room ' + room);
assert.ok(nav.includes('index.html#daily'), 'nav.js Today links to the daily');
assert.ok(nav.includes('index.html#chart'), 'nav.js Chart links to the chart');

console.log('navfix.test.js OK: fonts, Back-button, scroll offsets, 40 lessons, one bottom menu everywhere, hero price cards removed');
