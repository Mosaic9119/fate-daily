/* circle.test.js — Inner Circle validation + Worker board behavior. */
"use strict";
const assert = require("assert");
const C = require("./circle.js");

assert.strictEqual(C.validatePost("", "hi").ok, true);
assert.strictEqual(C.validatePost("", "x").ok, false);
assert.strictEqual(C.validatePost("", "x".repeat(501)).ok, false);
assert.strictEqual(C.validatePost("", "  a real message  ").name, "Anonymous reader");
assert.strictEqual(C.validatePost("Dot", "hello").name, "Dot");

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
