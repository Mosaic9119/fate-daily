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
console.log("places.test.js OK");
