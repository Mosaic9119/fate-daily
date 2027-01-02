"use strict";
/* version-stamp.test.js — the deploy version stamp (Mosaic catch,
 * Jan 1, 2027, 20:40 CST: his Instagram browser showed the NEW
 * order summary while Safari on the same phone showed the OLD one —
 * GitHub Pages serves .js/.css at max-age=14400 and the pages named
 * their scripts without any version, so each browser served its own
 * stale copy; Perplexity had flagged this Dec 31). The rule: every
 * first-party script/stylesheet reference, on every page, carries
 * the one deploy stamp from scripts/deploy-version.txt, applied by
 * scripts/stamp-version.js at deploy time — including the two
 * runtime loaders (places.js -> gazetteer.js, archives.js -> its
 * data files), whose URLs are separate cache entries.
 * Run: node version-stamp.test.js */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const ROOT = __dirname;

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name); }
}

const version = fs.readFileSync(path.join(ROOT, "scripts", "deploy-version.txt"), "utf8").trim();
check("deploy version recorded (" + version + ")", /^[A-Za-z0-9._-]+$/.test(version));

const REF = /(?:src|href)="([A-Za-z0-9._-]+\.(?:js|css))(\?[^"]*)?"/g;
function unstampedIn(file) {
  const dir = path.dirname(file);
  const text = fs.readFileSync(file, "utf8");
  const bad = [];
  let m;
  REF.lastIndex = 0;
  while ((m = REF.exec(text))) {
    if (!fs.existsSync(path.join(dir, m[1]))) continue; // not ours / not beside the page
    if (m[2] !== "?v=" + version) bad.push(m[1] + (m[2] || ""));
  }
  return bad;
}

const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"))
  .map((f) => path.join(ROOT, f));
const tplDir = path.join(ROOT, "assets", "templates");
if (fs.existsSync(tplDir)) {
  for (const f of fs.readdirSync(tplDir)) {
    if (f.endsWith(".html")) pages.push(path.join(tplDir, f));
  }
}
for (const p of pages) {
  const bad = unstampedIn(p);
  check(path.relative(ROOT, p) + ": every first-party js/css ref carries ?v=" + version,
    bad.length === 0);
  if (bad.length) console.log("    unstamped: " + bad.join(", "));
}

for (const loader of ["places.js"]) {
  const text = fs.readFileSync(path.join(ROOT, loader), "utf8");
  const bad = [];
  const re = /"([A-Za-z0-9._-]+\.js)(\?v=[^"]*)?"/g;
  let m;
  while ((m = re.exec(text))) {
    if (!fs.existsSync(path.join(ROOT, m[1]))) continue;
    if (m[2] !== "?v=" + version) bad.push(m[1] + (m[2] || ""));
  }
  check(loader + ": runtime-loaded scripts carry ?v=" + version, bad.length === 0);
  if (bad.length) console.log("    unstamped: " + bad.join(", "));
}
{
  const text = fs.readFileSync(path.join(ROOT, "archives.js"), "utf8");
  check("archives.js: DATA_STAMP carries ?v=" + version,
    text.includes('DATA_STAMP = "?v=' + version + '"'));
  check("archives.js: loader appends DATA_STAMP to the bare dataFile",
    text.includes("w.dataFile + DATA_STAMP"));
  check("archives.js: dataFile catalog stays bare (archives.test.js reads the files by name)",
    !/dataFile:\s*"[^"]*\?/.test(text));
}

console.log("version-stamp: " + pass + " passed, " + fail + " failed");
assert.strictEqual(fail, 0);
