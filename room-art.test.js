/* Home-grid room engravings verification. Run: node room-art.test.js
 * The ten portrait engravings live in the site asset tree; each home-grid
 * room card shows its engraving (no line icons, no purple card surface). */
"use strict";
const fs = require("fs");
const path = require("path");
const DIR = path.join(__dirname, "assets", "rooms", "engravings");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
let failures = 0;
function ok(label, cond, extra) {
  if (!cond) failures++;
  console.log((cond ? "PASS" : "FAIL") + " " + label + (extra ? ": " + extra : ""));
}

const ALL = ["arcana", "archives", "circle", "editions", "emporium", "journal",
  "observatory", "oracle", "synastry", "university"];
let allExist = true;
for (const name of ALL) {
  const p = path.join(DIR, name + ".webp");
  if (!fs.existsSync(p) || fs.statSync(p).size < 100000) allExist = false;
}
ok("all ten engravings exist in assets/rooms/engravings", allExist);

/* Card -> engraving mapping on the home grid (Council takes the observatory
 * engraving so it does not duplicate the Oracle card beside it). */
const CARDS = {
  "#verdict": "oracle", "#council": "observatory", "#compare": "synastry",
  "#tarot-greats": "arcana", "school.html": "university",
  "archives.html": "archives", "journal.html": "journal", "circle.html": "circle"
};
let allMapped = true;
for (const [href, art] of Object.entries(CARDS)) {
  const re = new RegExp('<a class="empire-card" href="' + href.replace(".", "\\.") +
    '"><img class="empire-art" src="assets/rooms/engravings/' + art + '\\.webp"');
  if (!re.test(html)) allMapped = false;
}
ok("each home-grid card shows its mapped engraving", allMapped);

const grid = html.slice(html.indexOf('class="empire-grid"'), html.indexOf('</section>', html.indexOf('class="empire-grid"')));
ok("no line-icon svg remains in the empire grid", !grid.includes("<svg"));
ok("empire card surface is navy, not purple",
  !/\.empire-card\{[^}]*48,27,73/.test(css) && /\.empire-card\{[^}]*#0B1026/.test(css));
ok("engraving images cover-crop without stretching",
  /\.empire-art\{[^}]*object-fit:cover/.test(css) && /\.empire-art\{[^}]*width:100%/.test(css));

console.log(failures ? "\n" + failures + " FAILURE(S)" : "\nALL ROOM-ART CHECKS PASS");
process.exit(failures ? 1 : 0);
