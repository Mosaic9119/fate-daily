/* Dec 29 navigation brief — the repair items deployed independently of
   the menu question: item 2 fonts, item 5 Back-button, item 6 scroll
   offsets, item 7 School lesson count. Item 4 (hero order — question
   block above the price cards) is HELD undeployed on branch
   wip/item4-hero-order-held, mockup-gated by Mosaic's ruling; its
   assertion returns with the approved design build. */
const assert = require('assert');
const fs = require('fs');
const read = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8');

const tabs = read('tabs.js');
/* Item 5: tab changes push history; Back re-activates via popstate. */
assert.ok(tabs.includes('history.pushState'), 'tab change pushes history state');
assert.ok(tabs.includes('popstate'), 'popstate listener re-activates the tab');
assert.ok(!tabs.includes('replaceState'), 'no replaceState shortcut remains');
/* Item 7: the School has 40 lessons everywhere the count is stated. */
assert.ok(tabs.includes('40 lessons'), 'school teaser says 40 lessons');
assert.ok(!tabs.includes('37 lessons'), 'no stale 37-lesson count in tabs.js');

/* Item 6: anchored sections clear the sticky header. */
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

/* Item 4 is held (see header): the verdict block must still sit BELOW
   the price cards in the live home page until the design build lands. */
const idx = read('index.html');
assert.ok(idx.indexOf('id="verdict-app"') > idx.indexOf('class="hero-offer'),
  'held item 4: verdict question block still below the FREE / $4.99 cards');

console.log('navfix.test.js OK: fonts unified, Back-button tabs, scroll offsets, 40 lessons (item 4 held)');
