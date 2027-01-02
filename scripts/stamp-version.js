// Fate Daily — deploy version stamper.
//
// WHY: GitHub Pages (behind Cloudflare) serves our .js/.css with
// Cache-Control: max-age=14400 — four hours. Pages used to reference
// first-party scripts by plain filename, so after every deploy a
// browser could lawfully serve its stale copy for hours; on
// 2027-01-01 Mosaic's phone showed the NEW order summary in the
// Instagram browser and the OLD one in Safari at the same time
// (Perplexity had flagged unversioned script caching on Dec 31).
//
// THE RULE: every first-party script/stylesheet reference, on every
// page, carries the SAME deploy stamp: name.js?v=<deploy-id>. The
// stamp changes on every deploy, so a browser that has the new HTML
// (10-minute cache) can only fetch the new code — the URL itself is
// new. Ad-hoc per-file stamps from December (?v=20261224-dot and
// kin) are normalized to the one stamp.
//
// RUN IT AT EVERY DEPLOY, before running the test suites:
//   node scripts/stamp-version.js            (stamp = current UTC YYYYMMDDHHmm)
//   node scripts/stamp-version.js 202701020245   (explicit stamp)
// It rewrites the root *.html pages, the assets/templates pages,
// and the two runtime script loaders (places.js -> gazetteer.js,
// archives.js -> archives-data-*.js), records the stamp in
// scripts/deploy-version.txt (version-stamp.test.js asserts every
// reference carries exactly it), and prints what it touched.
// Then: node scripts/build-www.js, run the suites, deploy.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

function defaultVersion() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return '' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) +
         p(d.getUTCHours()) + p(d.getUTCMinutes());
}
const version = process.argv[2] || defaultVersion();
if (!/^[A-Za-z0-9._-]+$/.test(version)) {
  console.error('bad version stamp: ' + version);
  process.exit(1);
}

// A reference is stamped only when it names a plain first-party
// .js/.css file that exists beside the referencing page — external
// URLs, data URIs, images, the manifest and icons are untouched.
function stampHtml(file) {
  const dir = path.dirname(file);
  let html = fs.readFileSync(file, 'utf8'), n = 0;
  html = html.replace(/((?:src|href)=")([A-Za-z0-9._-]+\.(?:js|css))(\?[^"]*)?(")/g,
    (m, pre, name, _q, post) => {
      if (!fs.existsSync(path.join(dir, name))) return m;
      n++;
      return pre + name + '?v=' + version + post;
    });
  if (n) fs.writeFileSync(file, html);
  return n;
}

// Runtime loaders build their URLs in JS, so the files they fetch
// are separate cache entries and need the stamp inside the code.
// places.js loads gazetteer.js by a stamped literal. archives.js
// keeps its dataFile catalog bare (archives.test.js reads those
// files by name) and appends a DATA_STAMP constant at load time —
// the stamper owns the constant's value.
function stampLoader(file) {
  let js = fs.readFileSync(file, 'utf8'), n = 0;
  js = js.replace(/"([A-Za-z0-9._-]+\.js)(\?v=[^"]*)?"/g,
    (m, name) => {
      if (!fs.existsSync(path.join(root, name))) return m;
      n++;
      return '"' + name + '?v=' + version + '"';
    });
  if (n) fs.writeFileSync(file, js);
  return n;
}
function stampDataStamp(file) {
  let js = fs.readFileSync(file, 'utf8'), n = 0;
  js = js.replace(/DATA_STAMP = "\?v=[^"]*"/g,
    () => { n++; return 'DATA_STAMP = "?v=' + version + '"'; });
  if (n) fs.writeFileSync(file, js);
  return n;
}

let total = 0;
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'))
  .map((f) => path.join(root, f));
const tplDir = path.join(root, 'assets', 'templates');
if (fs.existsSync(tplDir)) {
  for (const f of fs.readdirSync(tplDir)) {
    if (f.endsWith('.html')) pages.push(path.join(tplDir, f));
  }
}
for (const p of pages) {
  const n = stampHtml(p);
  if (n) { total += n; console.log('stamped ' + n + ' refs in ' + path.relative(root, p)); }
}
for (const f of ['places.js']) {
  const n = stampLoader(path.join(root, f));
  if (n) { total += n; console.log('stamped ' + n + ' loader refs in ' + f); }
}
{
  const n = stampDataStamp(path.join(root, 'archives.js'));
  if (n) { total += n; console.log('stamped DATA_STAMP in archives.js'); }
}
fs.writeFileSync(path.join(__dirname, 'deploy-version.txt'), version + '\n');
console.log('deploy version: ' + version + ' (' + total + ' references)');
