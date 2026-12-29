/* shop.test.js — the Emporium sells only real digital products. */
"use strict";
const assert = require("assert");
const fs = require("fs");
const shop = require("./shop.js");

/* The windows engine still computes real upcoming windows. */
const from = new Date("2026-12-23T12:00:00Z");
const w = shop.upcomingWindows(from, 180);
assert.ok(w.length >= 8, "windows found " + w.length);
const types = new Set(w.map((x) => x.type));
for (const t of ["mercury-retrograde", "venus-ingress", "mars-ingress"]) assert.ok(types.has(t), t);
assert.ok(types.has("new-moon") || types.has("full-moon") || types.has("eclipse"), "lunation");
for (let i = 1; i < w.length; i++) assert.ok(w[i].date >= w[i - 1].date, "sorted");

/* The catalogue: five real digital products, honest statuses, and a
 * price ONLY where a real price exists. No placeholders, no physical
 * goods, no affiliate inventions, no checkout except the Council's. */
assert.strictEqual(shop.PRODUCTS.length, 5);
const byId = Object.fromEntries(shop.PRODUCTS.map((p) => [p.id, p]));
for (const p of shop.PRODUCTS) {
  assert.ok(!/placeholder/i.test(p.name + p.blurb), p.id + " is not a placeholder");
  assert.ok(["available", "paused", "in-progress"].includes(p.status), p.id + " status is honest");
  assert.ok(p.href && !/^https?:/.test(p.href), p.id + " links inside the site");
  const html = shop.productHTML(p);
  if (p.price == null) assert.ok(!/\$\d/.test(html), p.id + " shows no invented price");
  if (p.status !== "available") assert.ok(!html.includes("btn-gold"), p.id + " has no buy button while " + p.status);
}
assert.strictEqual(byId["council-reading"].price, 4.99);
assert.ok(shop.productHTML(byId["council-reading"]).includes("$4.99"));
assert.ok(shop.productHTML(byId["council-reading"]).includes("index.html#pricing"),
  "the only checkout path is the verified Council flow on the home page");
assert.strictEqual(byId["digital-deck"].price, 0);
assert.strictEqual(byId["university"].status, "paused");
assert.strictEqual(byId["university"].price, null, "paused enrollment prints no price");
assert.ok(fs.existsSync(__dirname + "/shop.html"), "the Emporium has a real page");
assert.ok(fs.existsSync(__dirname + "/deck.html"), "the digital deck has a real page");
assert.ok(shop.productsFor("mercury-retrograde").some((p) => p.id === "council-reading"));
console.log("shop.test.js OK:", w.length, "windows; catalogue:", shop.PRODUCTS.map((p) => p.id).join(", "));
