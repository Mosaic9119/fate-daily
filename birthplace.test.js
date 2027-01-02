/* Birthplace field behavior (Mosaic's live catch + follow-up,
 * Dec 31, 2026): he typed "San Antonio, Tx" into the sign-up
 * birthplace field and the strict name lookup dropped it silently
 * — the stored text matched nothing, so the chart prefill skipped
 * his place. Then his follow-up: "What about everyone else?" —
 * the preset table holds only 15 cities, and the chart page's
 * custom route demands hand-typed coordinates no visitor knows.
 * This suite pins the whole cure:
 *   - places.js resolves typed variants to the table entry and
 *     refuses nonsense;
 *   - the bundled gazetteer (GeoNames, CC BY 4.0 — US places of
 *     5,000+, world cities of 15,000+, each with coordinates and
 *     an IANA timezone) widens the same module: suggestions as the
 *     member types, and any stored display name resolves back to
 *     its coordinates on any device;
 *   - session.js and paid.js offer a saved place in the table's
 *     own spelling or as the form's custom place with real
 *     coordinates (the member Mosaic was creating mid-sign-up
 *     benefits with no re-entry — resolution happens at read
 *     time, on the stored string);
 *   - every sign-up/profile birthplace field (account page, paid
 *     panel, forum) carries live suggestions, the matched /
 *     unmatched note, and submits a resolving value canonically.
 * Run: node birthplace.test.js */
"use strict";
const assert = require("assert");
const fs = require("fs");
const read = (f) => fs.readFileSync(__dirname + "/" + f, "utf8");

const Places = require("./places.js");
const Session = require("./session.js");

let failures = 0;
function check(label, ok) {
  console.log((ok ? "PASS" : "FAIL") + " " + label);
  if (!ok) failures++;
}

/* --- the typed variants resolve (presets, no gazetteer yet) --- */
for (const typed of ["San Antonio, Tx", "san antonio tx", "San Antonio, TX"]) {
  const r = Places.resolveByName(typed);
  check(JSON.stringify(typed) + " resolves to the San Antonio table entry",
    !!r && r.name === "San Antonio, TX" && r.lat === 29.4241 && r.lon === -98.4936);
}
check("a nonsense place does not resolve",
  Places.resolveByName("Zxqvania, ZZ") === null &&
  Places.resolveByName("Custom place (enter coordinates)") === null);
check("before the gazetteer loads, suggestions are the presets alone",
  Places.gazetteerCount() === 0 &&
  Places.searchPlaces("san antonio", 8).length === 1 &&
  Places.searchPlaces("san antonio", 8)[0].preset === true &&
  Places.searchPlaces("valley city", 8).length === 0);

/* --- the gazetteer widens the same table --- */
const G = require("./gazetteer.js");
check("gazetteer.js carries tz data + rows",
  Array.isArray(G.tz) && typeof G.text === "string" && G.text.length > 1000000);
check("registerGazetteer takes the table in",
  Places.registerGazetteer(G) === true && Places.gazetteerCount() > 37000);
const vc = Places.searchPlaces("valley city", 8);
check("a US town past the presets is suggested with its timezone",
  vc.length >= 1 && vc[0].name === "Valley City, ND" && vc[0].preset === false &&
  vc[0].tz === "America/Chicago" && Math.abs(vc[0].lat - 46.923) < 0.01);
check("presets still lead their own suggestions",
  Places.searchPlaces("san antonio", 8)[0].name === "San Antonio, TX" &&
  Places.searchPlaces("san antonio", 8)[0].preset === true);
check("a diacritic place is found by its folded name",
  Places.searchPlaces("reykjavik", 8).some((p) => p.name === "Reykjavík, Iceland"));
const vcp = Places.resolveTypedPlace("Valley City, ND");
check("a stored gazetteer name resolves back to coordinates",
  !!vcp && vcp.preset === false && vcp.tz === "America/Chicago" &&
  Math.abs(vcp.lon - -98.003) < 0.01);
check("...and loosely typed, too",
  (Places.resolveTypedPlace("valley city nd") || {}).name === "Valley City, ND");
check("a nonsense place still resolves nowhere with the gazetteer in",
  Places.resolveTypedPlace("Zxqvania, ZZ") === null);

/* --- the read paths offer the stored string, canonically --- */
check("session prefill offers the stored 'San Antonio, Tx' as 'San Antonio, TX'",
  Session.profileFormValues(
    { dob: "1990-06-15", birth_place: "San Antonio, Tx" }, Places, "").placeName === "San Antonio, TX");
check("session prefill still refuses a place the table does not know",
  Session.profileFormValues(
    { dob: "1990-06-15", birth_place: "Zxqvania, ZZ" }, Places, "").placeName === "");
const gvals = Session.profileFormValues(
  { dob: "1990-06-15", birth_place: "Valley City, ND" }, Places, "");
check("a gazetteer birthplace travels as a place record, not a picker name",
  gvals.placeName === "" && !!gvals.place && gvals.place.name === "Valley City, ND" &&
  gvals.place.tz === "America/Chicago");
const gplan = Session.chartPrefillPlan(gvals,
  { dateValue: "", timeValue: "", cityTouched: false });
check("the chart prefill plan carries the gazetteer place to the custom route",
  !!gplan.place && gplan.place.name === "Valley City, ND");
check("...but never over a city the visitor already chose",
  Session.chartPrefillPlan(gvals,
    { dateValue: "", timeValue: "", cityTouched: true }).place === null);

/* --- no field stays a silent void: source pins --- */
for (const f of ["account.js", "paid.js", "circle.js"]) {
  const src = read(f);
  check(f + " names the matched place on the field",
    src.includes("Chart place: ") && src.includes("the chart will use this place."));
  check(f + " says plainly when the text resolves to nothing",
    src.includes("Not a place the chart knows yet") &&
    src.includes("the chart can't use it until it matches a place on the list"));
  check(f + " suggests real places as the member types and submits canonically",
    src.includes("searchPlaces") && src.includes("place-suggest") &&
    src.includes("ensureGazetteer") && src.includes("resolveTypedPlace") &&
    /birth_place:\s*birthplaceValue\(/.test(src));
}
check("account.js wires both its birthplace fields (sign-up + profile)",
  (read("account.js").match(/wireBirthplace\(/g) || []).length >= 3 &&
  read("account.js").includes('wireBirthplace("acct-bplace", "acct-bplace-note")') &&
  read("account.js").includes('wireBirthplace("prof-bplace", "prof-bplace-note")'));
check("circle.html loads places.js for the forum sign-up field",
  read("circle.html").includes('<script src="places.js?v='));  // deploy-stamped (version-stamp.test.js owns the exact stamp)
check("the suggestion box is styled",
  read("styles.css").includes(".place-suggest"));

/* --- paid.js's own profile path resolves both depths --- */
check("paid.js profileFormData resolves presets and gazetteer places",
  read("paid.js").includes("Places.resolveByName(p.birth_place)") &&
  read("paid.js").includes("placeName = resolved.name") &&
  read("paid.js").includes("Places.resolveTypedPlace(p.birth_place)") &&
  read("paid.js").includes('placeName = "Custom place"'));

console.log(failures ? failures + " FAILURES" : "birthplace.test.js OK");
process.exit(failures ? 1 : 0);
