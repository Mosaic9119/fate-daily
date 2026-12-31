/* circle.test.js — Inner Circle client validation + Worker board behavior.
 * The client half tracks the forum rebuild (FORUM-BUILD.md): circle.js
 * now validates handles, threads, and messages for the /forum routes.
 * The worker half still exercises verify.js's legacy /circle board,
 * which keeps its own behavior until the forum flip. */
"use strict";
const assert = require("assert");
const C = require("./circle.js");

assert.strictEqual(C.validateHandle("north_reader").ok, true);
assert.strictEqual(C.validateHandle("North_Reader").handle, "north_reader");
assert.strictEqual(C.validateHandle("ab").ok, false);
assert.strictEqual(C.validateHandle("has space").ok, false);
assert.strictEqual(C.validateHandle("x".repeat(21)).ok, false);
assert.strictEqual(C.validateThread("A title", "A real opening post.").ok, true);
assert.strictEqual(C.validateThread("no", "body").ok, false);
assert.strictEqual(C.validateThread("A title", "x").ok, false);
assert.strictEqual(C.validateThread("A title", "x".repeat(4001)).ok, false);
assert.strictEqual(C.validateMessage("hello").ok, true);
assert.strictEqual(C.validateMessage("   ").ok, false);
assert.strictEqual(C.validateMessage("x".repeat(2001)).ok, false);
assert.deepStrictEqual(C.REACTION_KINDS, ["like", "insightful", "thanks"]);

(async function main() {
  const W = await import("./worker/verify.js");
  /* Unconfigured store: honest 501s, never a fake post. */
  let res = await W.default.fetch(new Request("https://x/circle"), {});
  assert.strictEqual(res.status, 501);
  res = await W.default.fetch(new Request("https://x/circle", { method: "POST", body: JSON.stringify({ text: "hello commons" }) }), {});
  assert.strictEqual(res.status, 501);
  assert.strictEqual((await res.json()).posted, false);

  /* With a KV store: post -> list -> report x3 -> hidden (moderation). */
  const kv = {};
  const env = { CIRCLE: {
    async get(k) { return k in kv ? kv[k] : null; },
    async put(k, v) { kv[k] = v; }
  } };
  res = await W.default.fetch(new Request("https://x/circle", { method: "POST", body: JSON.stringify({ name: "Reader", text: "My first comparison." }) }), env);
  const posted = await res.json();
  assert.strictEqual(posted.posted, true);
  res = await W.default.fetch(new Request("https://x/circle"), env);
  let data = await res.json();
  assert.strictEqual(data.messages.length, 1);
  assert.strictEqual(data.messages[0].name, "Reader");
  assert.ok(!("reports" in data.messages[0]), "moderation internals are not exposed");
  for (let i = 0; i < 3; i++) {
    res = await W.default.fetch(new Request("https://x/circle/report", { method: "POST", body: JSON.stringify({ id: posted.id }) }), env);
  }
  assert.strictEqual((await res.json()).hidden, true, "third report hides the message");
  res = await W.default.fetch(new Request("https://x/circle"), env);
  data = await res.json();
  assert.strictEqual(data.messages.length, 0, "hidden messages leave the board");
  console.log("circle.test.js OK");
})().catch((e) => { console.error(e); process.exit(1); });
