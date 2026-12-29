const assert = require("assert");
const W = require("./war.js");

// No-repeat: 30 consecutive days, no line repeats
let history = [];
const seen = new Set();
for (let day = 0; day < 30; day++) {
  const pick = W.pickNoRepeat(W.WARM_LINES, history.slice(-30), day * 7 + 3);
  assert.strictEqual(pick.repeated, false, "day " + day + " should not repeat");
  assert.ok(!seen.has(pick.line), "duplicate line on day " + day);
  seen.add(pick.line);
  history.push(W.hash(pick.line));
}
// Exhaustion is reported openly, not hidden
const all = W.WARM_LINES.map(W.hash);
assert.strictEqual(W.pickNoRepeat(W.WARM_LINES, all, 0).repeated, true);
// Tone toggle
assert.strictEqual(W.toneLine(0, "honest line", "honest"), "honest line");
assert.strictEqual(W.toneLine(0, "honest line", "warm"), W.WARM_LINES[0]);
assert.ok(W.WARM_LINES.length >= 31, "need at least 31 warm lines for a month");
// Warm lines: no cruelty markers
for (const l of W.WARM_LINES) assert.ok(!/break up|you are broken|worthless|stupid/i.test(l), l);
// Explain-why includes working
const why = W.explainWhy({ dateLabel: "Monday", cardName: "The Star", sunSign: "29° Sagittarius", moonSign: "24° Taurus", moonPhase: "Waxing Gibbous", tone: "warm" });
assert.ok(why.length >= 5 && why.join(" ").includes("The Star") && why.join(" ").includes("30 days"));
console.log("war.test.js: all passing (" + W.WARM_LINES.length + " warm lines, 30-day no-repeat verified)");
