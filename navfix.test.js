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

/* Item 2 (fonts), as amended by the exact-app round (point 4): every
   page loads Pirata One + IM Fell English + Jost — and the old display
   serif is gone from every page, stylesheet and script. */
const PAGES = ['index.html', 'archives.html', 'school.html', 'shop.html', 'reading.html',
  'journal.html', 'circle.html', 'deck.html', 'privacy.html', 'terms.html', 'delete-data.html'];
for (const p of PAGES) {
  const html = read(p);
  assert.ok(!html.includes('Cinzel'), p + ': old display serif removed');
  assert.ok(!html.includes('Cormorant'), p + ': old quote serif removed');
  assert.ok(html.includes('IM+Fell+English'), p + ' loads IM Fell English');
  assert.ok(html.includes('Pirata+One'), p + ' loads Pirata One');
  assert.ok(html.includes('Jost'), p + ' loads Jost');
}
for (const f of ['styles.css', 'shop.css', 'school.css', 'peer.css', 'tabs.js', 'nav.js', 'funnel.js', 'app.js']) {
  assert.ok(!read(f).includes('Cinzel'), f + ': no old display serif anywhere');
  assert.ok(!read(f).includes('Cormorant'), f + ': no old quote serif anywhere');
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
assert.ok(nav.includes('itemInner("more", "More")'), 'nav.js label More (icon + label)');
for (const room of ['school.html', 'archives.html', 'shop.html', 'journal.html', 'circle.html'])
  assert.ok(nav.includes(room), 'nav.js More room ' + room);
assert.ok(nav.includes('index.html#daily'), 'nav.js Today links to the daily');
assert.ok(nav.includes('index.html#chart'), 'nav.js Chart links to the chart');

/* Reconciliation round (Dec 29, later): the live app brought frame by
   frame in line with Perplexity's mockup — Mosaic's ruling that his
   mockup, not Otzar's paraphrase, is the reference of record. */
const funnel = read('funnel.js');
assert.ok(funnel.includes('Choose a topic. Then pick your sign or draw a tarot card.'),
  'topic subline is Astra\u2019s settled line (item 15, Dec 31 22:17 — replaces "Get a straight answer", ruled an overclaim)');
assert.ok(funnel.includes('Free. No account.'), 'free note under the topics');
assert.ok(css.includes('.focus-grid{display:grid;grid-template-columns:1fr 1fr'), 'topics in the 1+2+2 grid');
assert.ok(css.includes('.focus-grid .focus-btn:first-child{grid-column:1/-1}'), 'first topic spans full width');
assert.ok(idx.includes('not live until the paid reading passes its check'), '2027 panel states its gate honestly');

/* Exact-app round (Dec 29, later): Perplexity's 10-point diff under the
   reconciliation note, relaying Mosaic's "I want this exact app." */
assert.ok(idx.includes('One question. Centuries of wisdom.'), 'exact-app headline (point 3)');
assert.ok(idx.includes('Compare two modern readings inspired by different traditions.'),
  'homepage sub-line is Astra\u2019s settled line (item 15, Dec 31 22:17 — replaces the mockup\u2019s "See how the old masters answer it", ruled an overclaim)');
assert.ok(!idx.includes('Start with a question.'), 'reconciliation headline retired');
assert.ok(funnel.includes('What is this about?'), 'question heading in the funnel (point 3)');
assert.ok(!funnel.includes('Step 1 of 2') && !funnel.includes('Step 2 of 2'), 'no step labels anywhere (point 3)');
assert.ok(css.includes('background:url("assets/rooms/observatory.webp")'), 'observatory painting behind the Ask headline (point 2)');
assert.ok(!/\.hero-bg\{[^}]*empire-hero/.test(css), 'hero backdrop is not the old hero image (point 2)');
for (const hex of ['#0B1026', '#121B3D', '#16224A', '#080D22'])
  assert.ok(css.includes(hex), 'exact palette present: ' + hex + ' (point 1)');
assert.ok(css.includes('.panel,.panel.highlight{'), 'sections unboxed (point 5)');
assert.ok(css.includes('.tarot-banner{height:180px;object-position:50% 78%}'), 'tarot banner crop: 180px at 50% 78%');
assert.ok(idx.includes('class="section-banner tarot-banner" src="assets/rooms/arcana.webp"'), 'tarot banner is the arcana painting at the top of the Tarot tab');
assert.ok(idx.includes('class="council-art" src="assets/rooms/engravings/oracle.webp"'), 'Council picture is the oracle engraving (point 7)');
assert.ok(css.includes('.council-art{') && css.includes('height:190px;object-fit:cover;object-position:50% 58%'), 'Council picture: 190px at 50% 58% (point 7)');
assert.ok(!idx.includes('council-chamber.webp'), 'council-chamber usage replaced per point 7');
assert.ok(idx.includes('id="quiz-open"') && idx.includes('id="quiz-wrap" hidden'), '2027 quiz is one card that opens it (point 7)');
assert.ok(css.includes('#daily-result .tarot-face{flex:0 0 auto;width:210px;height:315px}'), 'Today card ~210px wide (point 8)');
assert.ok(css.includes('.screen-off{display:none!important}'), 'tool screens hide off-screen sections (point 9)');
assert.ok(tabs.includes('tool-back'), 'tool screens carry a Back arrow (point 9)');
assert.ok(tabs.includes('history.back()'), 'Back arrow unwinds the tool history entry (point 9)');
assert.ok(idx.slice(idx.indexOf('id="chart-chooser"'), idx.indexOf('id="chart"')).includes('assets/rooms/observatory.webp'), 'observatory painting heads the Chart tab (point 9)');
assert.ok(!tabs.includes('more-arrow'), 'More rows carry no arrows (point 10)');
assert.ok(tabs.includes('<h2>More</h2>'), 'More heading is "More" (point 10)');
assert.ok(idx.includes('>Ask a question</a>'), 'Today carries the Ask a question button');
assert.ok(idx.includes('<summary>Why this reading?</summary>'), 'Today why link matches the mockup');
assert.ok(idx.includes('<h2>Whose chart?</h2>'), 'Chart chooser heading matches the mockup');
/* Bottom bar: every label paired with its gold line icon, both builders. */
for (const src of [tabs, nav]) {
  assert.ok(src.includes('nav-ico'), 'bar items carry icons');
  assert.ok(src.includes('M21 11.5a8.38'), 'ask speech-bubble icon present');
  assert.ok(src.includes('M4 7h16M4 12h16M4 17h16'), 'more three-lines icon present');
}
assert.ok(css.includes('.nav-ico svg{width:21px;height:21px}'), 'bar icons sized');
/* More rows carry the mockup's one-line descriptions. */
for (const d of ['40 lessons in astrology and tarot.', 'Read the masters in the original.',
  'Digital products and editions.', 'Your private journal on this device.', "Members' posts and rooms."])
  assert.ok(tabs.includes(d), 'More row copy: ' + d);
/* Explore the Empire: his visible-first order on Ask. Searched inside
   the Empire section only — the oracle engraving also serves as the
   Council picture higher on Ask (exact-app point 7). */
const empireSlice = idx.slice(idx.indexOf('id="empire"'), idx.indexOf('id="council"'));
const order = ['engravings/university.webp', 'engravings/archives.webp', 'engravings/emporium.webp',
  'engravings/journal.webp', 'engravings/circle.webp', 'engravings/oracle.webp'].map((s) => empireSlice.indexOf(s));
assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), 'Explore order: School, Archives, Emporium, Book of Fate, Inner Circle first');
assert.ok(css.includes('.empire-grid{display:flex;overflow-x:auto'), 'Explore scrolls horizontally on phones');
/* The account door (Mosaic's catch, Dec 31, 2026, 19:20 CST: "There's
   no login account" on the front-door path; and 19:28: "I want account
   when you login" — logging in lands in an account home): the entry is
   labelled Account in BOTH More builders and the Explore grid, and the
   two account pages point at each other — one account for readings
   and the Inner Circle. */
assert.ok(tabs.includes('account.html') && tabs.includes('name: "Account"'), 'More panel (tabs.js) carries the Account entry');
assert.ok(tabs.includes('Log in or create yours — your profile, your readings, your forum.'), 'More panel Account subline');
assert.ok(nav.includes('["account.html", "Account"]'), 'More popup (nav.js) carries the Account entry');
assert.ok(idx.includes('href="account.html"') && idx.includes('<h3>Account</h3>'), 'Explore grid carries the Account card');
assert.ok(idx.includes('Log in or create yours — your profile, your readings, your forum.'), 'Explore Account card subline');
const circlePage = read('circle.html');
assert.ok(circlePage.includes('href="account.html"'), 'Inner Circle page links to the account page');
assert.ok(read('account.html').includes('href="circle.html"'), 'Account page links back to the Inner Circle');

/* Account on the surface (Mosaic, Dec 31, 2026, 19:45 CST: Log in and
   Create account unmissable on the opening screen, "like facebook and
   instagram" — the one exception to the brand-only top bar; the ONE
   menu is still the bottom tab bar, so the entry is a plain div, never
   a second nav). The hero carries the big buttons above the free Ask
   flow; the top bar carries the compact Log in · Sign up on the home
   page (static markup) and on every standalone page (nav.js injects
   it); tabs.js/nav.js swap both spots to the member's account door
   when the session is live. */
assert.ok(idx.includes('id="topbar-account"'), 'home topbar carries the account entry');
assert.ok(idx.includes('href="account.html#login"') && idx.includes('>Log in</a>'), 'home topbar Log in routes to the sign-in flow');
assert.ok(idx.includes('href="account.html#signup"') && idx.includes('>Sign up</a>'), 'home topbar Sign up routes to the create flow');
assert.ok(idx.includes('id="hero-account"'), 'hero carries the account buttons');
assert.ok(idx.includes('>Create account</a>'), 'hero Create account button on the opening screen');
assert.ok(idx.indexOf('id="hero-account"') < idx.indexOf('id="verdict-app"'), 'account buttons sit above the free Ask flow, ungated');
assert.ok(nav.includes('topbar-account'), 'nav.js injects the topbar account entry on standalone pages');
assert.ok(nav.includes('account.html#login') && nav.includes('account.html#signup'), 'nav.js entry routes to both flows');
assert.ok(tabs.includes('getElementById("topbar-account")') && tabs.includes('getElementById("hero-account")'), 'tabs.js swaps both front-door spots when signed in');
assert.ok(nav.includes('topbar-account') && nav.includes('signedIn'), 'nav.js swaps the entry when signed in');
assert.ok(css.includes('.topbar-account') && css.includes('.hero-account'), 'account entry styled in the site language');

/* Disclaimer taken down ENTIRELY (Mosaic, Dec 31, 2026, 19:52 CST:
   "Taken down.." — "Even the entertainment purposes." Supersedes his
   Dec 20 "footer only" rule): no standalone Disclaimer section on the
   home page, and no entertainment line in any page's footer or
   rendered copy. Terms and Privacy keep their legal text — the
   ruling names the site's face, not those files. */
assert.ok(!idx.includes('Disclaimer'), 'no Disclaimer section on the home page');
assert.ok(!idx.includes('entertainment'), 'no entertainment line on the home page');
for (const p of PAGES.concat(['account.html'])) {
  if (p === 'terms.html' || p === 'privacy.html') continue;
  assert.ok(!read(p).includes('entertainment'), p + ': no entertainment line anywhere on the page');
}
assert.ok(!read('paid.js').includes('For entertainment only'), 'the reading page renders no entertainment line');

/* The landing gate (Mosaic, Dec 31, 2026, 20:16 CST: "They have a
   page as soon as you click the link that directs you to creating
   a account" — the hero buttons were not the pattern): the home
   page loads gate.js in its head, before the body and before the
   session module, and the gate sends only a definitive signed-out
   answer on the bare landing to the account entry page — signed
   in, failure, timeout or doubt all stay on the app. */
assert.ok(idx.includes('<script src="gate.js?v='), 'home loads the landing gate'); // deploy-stamped (version-stamp.test.js owns the exact stamp)
assert.ok(idx.indexOf('gate.js') < idx.indexOf('</head>'), 'the gate runs from the head, before the body');
assert.ok(idx.indexOf('gate.js') < idx.indexOf('session.js'), 'the gate runs before the session module');
const gate = read('gate.js');
assert.ok(gate.includes('location.replace("account.html")'), 'the gate sends signed-out landings to the entry page');
assert.ok(gate.includes('signed_in === false'), 'only a definitive signed-out answer redirects');
assert.ok(gate.includes('TIMEOUT_MS'), 'the probe is raced against a timeout — never a blank wait');
assert.ok(gate.includes('#daily') || gate.includes('hash'), 'app hashes are deep links, never gated');
assert.ok(gate.includes('classifyQuery') && gate.includes('fbclid'),
  'the gate ignores click tags — a tagged root link gates like a clean one (Perplexity, Dec 31, 2026)');
assert.ok(gate.includes('session_id') && gate.includes('cs_'),
  'the gate never touches a payment return (the checkout session_id)');
assert.ok(gate.includes('fd_guest') && gate.includes('hasGuestCookie'),
  'the gate honors the guest-door cookie (Mosaic, Dec 31, 2026, 20:49 CST)');

/* Footer links are gold on every page (Perplexity's catch,
   Dec 31, 2026: with no rule they fell back to the browser's
   default blue on the near-black ground — unreadable). One rule
   in the shared stylesheet covers every page's footer; the
   account page's link line, which sits above its <footer>,
   carries the matching class. */
assert.ok(css.includes('footer a{color:var(--gold)}'), 'footer links are gold');
assert.ok(css.includes('.footer-links a{color:var(--gold)}'), 'the standalone footer link line is gold too');
assert.ok(read('account.html').includes('class="tiny footer-links"'),
  'the account page link line carries the footer-links class');

console.log('navfix.test.js OK: fonts (Pirata/Fell/Jost only), Back-button, scroll offsets, 40 lessons, one bottom menu everywhere, hero price cards removed, mockup reconciliation, exact-app 10 points');
