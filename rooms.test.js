// Rooms art — RECONCILED Dec 29, 2026 per Astra's independent audit.
// HISTORY: this suite used to assert a data-room system — pages carrying
// data-room="..." hooks, styled by rooms.css and tracked by rooms.js.
// That system was deliberately retired in the rebuild rounds; no live page
// loads rooms.css/rooms.js or carries data-room, so the suite failed on
// clean main. Per Astra's direction the TEST was reconciled to the site as
// it actually stands (the restored section banners); no artwork was
// changed to satisfy it.
// CURRENT TRUTH asserted here:
//  - Chart opens with the observatory painting, Tarot with the arcana
//    temple, Synastry (Compare) with the sun-and-moon terrace — section
//    banners on index.html; the Editions press room banners archives.html.
//    EXACT-APP AMENDMENT (Dec 29, later): the Chart and Tarot paintings
//    moved to the very top of their tabs (the chooser / tab-head
//    sections), because each tool now opens as its own screen; the
//    Tarot banner carries the card-table crop (tarot-banner class).
//    The paintings themselves are unchanged.
//  - The Emporium painting backs the Emporium page via shop.css.
//  - All ten room paintings exist in assets/rooms/ as valid WEBP files.
//    The remaining five (oracle, university, archives, journal, circle)
//    are held in the tree; their rooms are reached through the home grid
//    and the More list, which carry the engravings. The paintings are NOT
//    asserted as displayed, because today they are not.
//  - The retired hooks stay retired: no page loads rooms.css/rooms.js and
//    no page carries data-room.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");

const html = read("index.html");
const chart = html.slice(html.indexOf('id="chart-chooser"'), html.indexOf('id="chart"'));
assert.ok(chart.includes('<img class="section-banner" src="assets/rooms/observatory.webp"'),
  "chart tab opens with the observatory painting");
const tarot = html.slice(html.indexOf('id="tarot-head"'), html.indexOf('id="free"'));
assert.ok(tarot.includes('<img class="section-banner tarot-banner" src="assets/rooms/arcana.webp"'),
  "tarot tab opens with the arcana painting, card-table crop");
const compare = html.slice(html.indexOf('id="compare"'), html.indexOf('id="compat"'));
assert.ok(compare.includes('<img class="section-banner" src="assets/rooms/synastry.webp"'),
  "compare section banners with the synastry terrace painting");
assert.ok(read("archives.html").includes('<img class="section-banner" src="assets/rooms/editions.webp"'),
  "editions block banners with the press-room painting");
assert.ok(read("shop.css").includes("assets/rooms/emporium.webp"),
  "emporium painting backs the Emporium page via shop.css");

for (const room of ["oracle", "observatory", "arcana", "synastry", "university",
                    "archives", "editions", "journal", "circle", "emporium"]) {
  const file = path.join(__dirname, "assets", "rooms", room + ".webp");
  assert.ok(fs.existsSync(file), "painting in tree: " + room);
  assert.equal(fs.readFileSync(file).toString("ascii", 8, 12), "WEBP", "valid webp: " + room);
}

for (const page of fs.readdirSync(__dirname).filter(f => f.endsWith(".html"))) {
  const pageHtml = read(page);
  assert.ok(!pageHtml.includes('href="rooms.css"'), page + " does not load the retired rooms.css");
  assert.ok(!pageHtml.includes('src="rooms.js"'), page + " does not load the retired rooms.js");
  assert.ok(!pageHtml.includes("data-room="), page + " carries no retired data-room hook");
}
console.log("rooms.test.js: OK — banners reconciled (Astra audit, Dec 29)");
