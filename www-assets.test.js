// Clean-checkout assertion for the native (www) build — added Dec 29, 2026
// per Astra's independent audit. The build was silently dropping
// currently-used assets: five room paintings (observatory, arcana,
// synastry, editions, emporium) and every .jpg (tetrabiblos-manuscript,
// book-of-fate-journal among them). build-www.js now copies them; this
// suite fails if any asset referenced from the pages or styles is absent
// from www/ after a build. Run scripts/build-www.js first.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = __dirname, www = path.join(root, "www");
assert.ok(fs.existsSync(www), "www/ exists — run scripts/build-www.js first");

// The seven assets Astra's audit named, explicitly.
for (const a of ["assets/rooms/observatory.webp", "assets/rooms/arcana.webp",
                 "assets/rooms/synastry.webp", "assets/rooms/editions.webp",
                 "assets/rooms/emporium.webp", "assets/tetrabiblos-manuscript.jpg",
                 "assets/book-of-fate-journal.jpg"]) {
  assert.ok(fs.existsSync(path.join(www, a)), "named asset present in www: " + a);
}

// Every local asset referenced from markup or styles must exist in www/.
const exts = /\.(webp|jpg|jpeg|png|gif|svg|ico|css|js|webmanifest)([?#].*)?$/i;
const missing = [];
for (const f of fs.readdirSync(root).filter(f => /\.(html|css)$/.test(f))) {
  const text = fs.readFileSync(path.join(root, f), "utf8");
  const refs = new Set();
  for (const m of text.matchAll(/(?:src|href|content)\s*=\s*"([^"]+)"/g)) refs.add(m[1]);
  for (const m of text.matchAll(/url\(\s*"?([^")]+)"?\s*\)/g)) refs.add(m[1]);
  for (const ref of refs) {
    if (/^(https?:)?\/\//.test(ref) || /^(data:|mailto:|tel:|#)/.test(ref)) continue;
    const clean = ref.split(/[?#]/)[0].replace(/^\.\//, "");
    if (!exts.test(clean) || clean.startsWith("../")) continue;
    if (!fs.existsSync(path.join(www, clean))) missing.push(f + " -> " + clean);
  }
}
assert.deepEqual(missing, [], "referenced assets missing from www/:\n" + missing.join("\n"));

// The five topic-button emblems ship whole and byte-identical in the
// native build (Astra's Dec 30, 2026 packaging regression: funnel.js
// builds these paths in JS, so the markup scan above cannot catch a
// missing copy — assert them explicitly).
for (const a of ["topic-person.webp", "topic-love.webp", "topic-money.webp",
                 "topic-career.webp", "topic-myself.webp"]) {
  const src = path.join(root, "assets", "topics", a);
  const dst = path.join(www, "assets", "topics", a);
  assert.ok(fs.existsSync(dst), "topic emblem present in www: " + a);
  assert.ok(fs.readFileSync(src).equals(fs.readFileSync(dst)),
            "topic emblem byte-identical in www: " + a);
}

// The illustrated deck ships whole in the native build.
const srcDeck = fs.readdirSync(path.join(root, "assets", "deck", "astra")).length;
const wwwDeck = fs.readdirSync(path.join(www, "assets", "deck", "astra")).length;
assert.equal(wwwDeck, srcDeck, "deck artwork complete in www (" + wwwDeck + "/" + srcDeck + ")");
console.log("www-assets.test.js: OK — no referenced asset missing from www/");
