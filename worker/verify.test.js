// Worker /event + sessionIsPaid, no network/secrets. Run: node worker/verify.test.js
const assert = require("assert");
(async () => {
  const W = await import("./verify.js");
  const paid = { payment_status:"paid", amount_total:499, currency:"usd",
    metadata:{ product:"full-masters-reading" } };
  assert.strictEqual(W.sessionIsPaid(paid), true);
  assert.strictEqual(W.sessionIsPaid({ ...paid, amount_total: 100 }), false);
  assert.strictEqual(W.sessionIsPaid({ ...paid, payment_status: "unpaid" }), false);
  const req = (body) => new Request("https://x/event", { method:"POST", body });
  // No Analytics Engine binding: honest 501, never fake-counted.
  let res = await W.default.fetch(req("comparison_complete"), {});
  assert.strictEqual(res.status, 501);
  assert.strictEqual((await res.json()).counted, false);
  // Extra fields are ignored, never stored: only the name is written.
  const extra = [];
  res = await W.default.fetch(req(JSON.stringify({ name:"comparison_complete", email:"a@b.com" })),
    { EVENTS:{ writeDataPoint(p){ extra.push(p); } } });
  assert.strictEqual(res.status, 204);
  assert.deepStrictEqual(extra, [{ blobs:["comparison_complete"], doubles:[1], indexes:["comparison_complete"] }]);
  // Unknown stage rejected.
  res = await W.default.fetch(req("not_a_stage"), { EVENTS:{ writeDataPoint(){} } });
  assert.strictEqual(res.status, 400);
  // Bound: writes exactly one name-only data point, 204.
  const points = [];
  res = await W.default.fetch(req(JSON.stringify({ name:"purchase_success" })),
    { EVENTS:{ writeDataPoint(p){ points.push(p); } } });
  assert.strictEqual(res.status, 204);
  assert.deepStrictEqual(points, [{ blobs:["purchase_success"], doubles:[1], indexes:["purchase_success"] }]);
  console.log("worker/verify.test.js OK");
})().catch(e=>{ console.error(e); process.exit(1); });
