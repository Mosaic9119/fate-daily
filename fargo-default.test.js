/* fargo-default.test.js — Perplexity PASS re-check, Dec 29 evening.
 *
 * The defect: a visitor who enters a birth TIME but never picks a city
 * got a Fargo chart, because every birthplace <select> opens on Fargo,
 * ND and the flows treated that untouched default as a choice. The paid
 * flow's buildReading already had the correct rule (known time + no
 * place = angles withheld, page asks). This suite pins the matching
 * behavior in the free flows and both paid seams, plus the same round's
 * og:image and sitemap fixes. Functional gather coverage lives in
 * browser-wiring.test.js; these are the wiring assertions for the DOM
 * handlers Node cannot drive. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = __dirname;
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

/* --- The three on-screen tools: touched flag + ask-guard + label. --- */
for (const [file, ask] of [
  ["chart.js", "have not picked a birthplace"],
  ["greats-ui.js", "have not picked a birthplace"],
  ["compare.js", "Pick "]
]) {
  const src = read(file);
  assert.ok(src.includes('setAttribute("data-touched", "1")'),
    file + " marks its city select data-touched on change");
  assert.ok(src.includes('getAttribute("data-touched")'),
    file + " reads the touched flag before using the default city");
  assert.ok(src.includes(ask), file + " asks for the birthplace when time is known and the city is untouched");
}
assert.ok(read("chart.js").includes("esc(placeLabel)"),
  "chart.js labels the birthplace used in the result");
assert.ok(read("greats-ui.js").includes("esc(placeLabel)"),
  "greats-ui.js labels the birthplace used in the result");
assert.ok(read("compare.js").includes("Birthplaces used:"),
  "compare.js labels both birthplaces used in the result");

/* --- Paid seams: gather + reading form. --- */
const paid = read("paid.js");
assert.ok(paid.includes("An untouched preset is not a choice"),
  "checkout gather: untouched preset is not a choice");
assert.ok(!paid.includes("chosenScore > 0 || out.birthDate"),
  "checkout gather: the birth-fields exception that saved Fargo is gone");
assert.ok(paid.includes('data-saved-place="1"'),
  "reading form marks a genuinely saved birthplace");
assert.ok(paid.includes("must not manufacture a Fargo"),
  "reading form: untouched default with no saved place saves no place");

/* --- places.js contract is unchanged: the resolver still resolves a
 * blank select to the first preset; the CHOICE judgment lives in the
 * form layer, where the visitor's action is visible. --- */
const P = require("./places.js");
assert.strictEqual(P.resolvePlace("", {}).name, "Fargo, ND");

/* --- og:image: absolute empire-hero URL on every page that declares
 * one, and no relative og:image anywhere. --- */
for (const f of fs.readdirSync(root).filter((x) => x.endsWith(".html"))) {
  const html = read(f);
  for (const m of html.matchAll(/property="og:image" content="([^"]+)"/g)) {
    assert.strictEqual(m[1], "https://fatedaily.app/empire-hero.jpg",
      f + " og:image is the absolute empire-hero URL");
  }
}
assert.ok(read("index.html").includes('property="og:image" content="https://fatedaily.app/empire-hero.jpg"'));
assert.ok(read("school.html").includes('property="og:image" content="https://fatedaily.app/empire-hero.jpg"'));

/* --- sitemap.xml + robots.txt. --- */
const sitemap = read("sitemap.xml");
for (const page of ["/", "/archives.html", "/school.html", "/deck.html",
                    "/circle.html", "/journal.html", "/shop.html",
                    "/privacy.html", "/terms.html"]) {
  assert.ok(sitemap.includes("<loc>https://fatedaily.app" + page + "</loc>"),
    "sitemap lists " + page);
}
assert.ok(!sitemap.includes("reading.html"),
  "sitemap does not list the private paid-reading page");
assert.ok(read("robots.txt").includes("Sitemap: https://fatedaily.app/sitemap.xml"),
  "robots.txt references the sitemap");

console.log("fargo-default.test.js OK");
