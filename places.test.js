/* Shared places module. Run: node places.test.js */
const assert = require("assert");
const P = require("./places.js");

// One shared table, Fargo first, custom sentinel last.
assert.strictEqual(P.CITIES.length, 16);
assert.strictEqual(P.CITIES[0][0], "Fargo, ND");
assert.strictEqual(P.CUSTOM_INDEX, 15);
assert.strictEqual(P.CITIES[P.CUSTOM_INDEX][3], null);

// resolvePlace: preset index (as the DOM string) -> name/lat/lon/tz.
let fargo = P.resolvePlace("0", {});
assert.deepStrictEqual(fargo, { name: "Fargo, ND", lat: 46.8772, lon: -96.7898, tz: "America/Chicago", offsetHours: null });
let london = P.resolvePlace("14", {});
assert.strictEqual(london.tz, "Europe/London");
// Blank/unknown select values fall back to the first preset, never 0/0/0.
assert.strictEqual(P.resolvePlace("", {}).name, "Fargo, ND");
assert.strictEqual(P.resolvePlace("bogus", {}).lat, 46.8772);

// resolvePlace: custom row uses the entered coordinates + fixed offset.
let custom = P.resolvePlace("15", { lat: "10.5", lon: "-20.25", offsetHours: "1" });
assert.deepStrictEqual(custom, { name: "Custom place", lat: 10.5, lon: -20.25, tz: "", offsetHours: 1 });
// Custom with missing/out-of-range inputs resolves to null, not 0/0/0.
assert.strictEqual(P.resolvePlace("15", { lat: "", lon: "", offsetHours: "" }), null);
assert.strictEqual(P.resolvePlace("15", { lat: "999", lon: "0", offsetHours: "0" }), null);

// localToUtc is DST-correct: Fargo is CDT (UTC-5) in June, CST (UTC-6) in January.
assert.strictEqual(P.localToUtc(1990, 6, 15, 8, 30, "America/Chicago").toISOString(), "1990-06-15T13:30:00.000Z");
assert.strictEqual(P.localToUtc(1990, 1, 15, 8, 30, "America/Chicago").toISOString(), "1990-01-15T14:30:00.000Z");
// Historical offsets: January 1985 Fargo was CST (UTC-6).
assert.strictEqual(P.localToUtc(1985, 1, 1, 3, 30, "America/Chicago").toISOString(), "1985-01-01T09:30:00.000Z");

assert.strictEqual(P.indexOfName("Chicago, IL"), 2);
assert.strictEqual(P.indexOfName("Nowhere"), -1);

// Forgiving name resolution (Mosaic's live catch, Dec 31, 2026: he
// typed "San Antonio, Tx" at sign-up and the strict === lookup
// dropped his place silently). Case, stray spaces, a missing comma
// and periods do not change the place.
const sa = P.CITIES.findIndex((c) => c[0] === "San Antonio, TX");
assert.ok(sa > 0);
for (const typed of ["San Antonio, Tx", "san antonio tx", "SAN ANTONIO, TX",
                     "  San   Antonio,  TX ", "San Antonio TX", "san antonio, tx"]) {
  const r = P.resolveByName(typed);
  assert.ok(r, "resolves: " + JSON.stringify(typed));
  assert.strictEqual(r.index, sa);
  assert.strictEqual(r.name, "San Antonio, TX");
  assert.strictEqual(r.lat, 29.4241);
  assert.strictEqual(r.lon, -98.4936);
  assert.strictEqual(P.indexOfName(typed), sa);
}
// A nonsense place resolves to nothing — never dressed up as a row.
assert.strictEqual(P.resolveByName("Atlantis, TX"), null);
assert.strictEqual(P.resolveByName("Nowhere"), null);
assert.strictEqual(P.resolveByName(""), null);
assert.strictEqual(P.resolveByName("   "), null);
assert.strictEqual(P.resolveByName(null), null);
assert.strictEqual(P.indexOfName("Atlantis, TX"), -1);
// The custom sentinel is not a place and never resolves.
assert.strictEqual(P.resolveByName("Custom place (enter coordinates)"), null);
assert.strictEqual(P.indexOfName("Custom place (enter coordinates)"), -1);

// Full state names fold to the tables' abbreviations (Perplexity's
// phone test, Jan 1, 2027: "Chicago, Illinois" was rejected while
// "Chicago, IL" resolved). Presets first:
assert.strictEqual(P.indexOfName("Chicago, Illinois"), 2);
assert.strictEqual(P.resolveByName("Chicago, Illinois").name, "Chicago, IL");
assert.strictEqual(P.indexOfName("Fargo, North Dakota"), 0);
assert.strictEqual(P.indexOfName("San Antonio, Texas"), sa);
assert.strictEqual(P.indexOfName("New York, New York"), 6);
// ...and through the gazetteer path (typed text and table keys fold
// the same way): register a two-row gazetteer and resolve by the
// spelled-out state, the abbreviation, and a multi-word state.
assert.ok(P.registerGazetteer({
  text: "Springfield, IL\t39.7817\t-89.6501\t0\n" +
        "Bismarck, ND\t46.8083\t-100.7837\t0\n" +
        "Tbilisi, Georgia\t41.6941\t44.8337\t1",
  tz: ["America/Chicago", "Asia/Tbilisi"]
}));
assert.strictEqual(P.resolveTypedPlace("Springfield, Illinois").name, "Springfield, IL");
assert.strictEqual(P.resolveTypedPlace("Springfield, IL").name, "Springfield, IL");
assert.strictEqual(P.resolveTypedPlace("Bismarck, North Dakota").name, "Bismarck, ND");
// The country Georgia folds identically on both sides, so it still resolves.
assert.strictEqual(P.resolveTypedPlace("Tbilisi, Georgia").name, "Tbilisi, Georgia");
console.log("places.test.js OK");
