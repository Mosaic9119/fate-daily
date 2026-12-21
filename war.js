/* Fate Daily — anti-Co-Star quick wins.
   No-repeat daily line ledger, warm/honest tone toggle, explain-why breakdown.
   All state stays in localStorage on this device. No network, no account. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FateWar = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var WARM_LINES = [
    "You are not behind. One honest step today moves the whole road.",
    "Send the simple version. Clarity is kindness, to them and to you.",
    "Rest is part of the work. Take it without apology.",
    "You already know. Trust the quiet answer and act gently.",
    "You do not need to audition. The right room recognizes you.",
    "Start small and start today. Ugly beginnings still count.",
    "Some feelings just need your own witness first.",
    "That pattern is information. You can choose a new response.",
    "The door is open. Walk through at your own pace.",
    "Say it plainly and kindly. People can meet you there.",
    "Fewer tabs, one decision. That is enough for today.",
    "An opinion is not a prophecy. Your life is still yours.",
    "Water first, then decide. Your body is on your side.",
    "Outgrowing a room is growth, not betrayal.",
    "A short, sincere apology can set you both free.",
    "Momentum is merciful. Move first, motivation follows.",
    "Loyalty is beautiful. Make sure it includes you.",
    "A quiet, steady day can heal more than a dramatic one.",
    "Let the plan bend. Bending is not breaking.",
    "You never had to earn being treated well.",
    "Close one loop today. Peace loves a finished edge.",
    "Guard your energy like gold. Spend it where it grows.",
    "Ask clearly for what you want. You are allowed to want it.",
    "It is not too late. This is simply your season to begin.",
    "Forgiveness can free you without reopening the door.",
    "You are the common denominator, and that means you hold the key.",
    "Make the call. Relief usually lives on the other side.",
    "Silence is information. Believe it, and choose yourself.",
    "You can leave the place that keeps costing you peace.",
    "Small and done is a victory. Let it count.",
    "Leave tomorrow to tomorrow. Tonight, be here."
  ];

  function hash(s) {
    var h = 2166136261;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  /* Pick the first candidate (rotating from seed) whose hash is not in recent history.
     Guarantees no repeat within the history window while candidates remain. */
  function pickNoRepeat(candidates, historyHashes, seed) {
    if (!candidates.length) return null;
    var recent = {};
    (historyHashes || []).forEach(function (h) { recent[h] = true; });
    var start = ((seed % candidates.length) + candidates.length) % candidates.length;
    for (var k = 0; k < candidates.length; k++) {
      var c = candidates[(start + k) % candidates.length];
      if (!recent[hash(c)]) return { line: c, index: (start + k) % candidates.length, repeated: false };
    }
    return { line: candidates[start], index: start, repeated: true };
  }

  function toneLine(index, honestLine, tone) {
    if (tone === "warm") return WARM_LINES[((index % WARM_LINES.length) + WARM_LINES.length) % WARM_LINES.length];
    return honestLine;
  }

  function explainWhy(opts) {
    var out = [];
    out.push("Date: " + opts.dateLabel + " — the same reading all day, so it can be checked, shared, and compared tomorrow.");
    if (opts.cardName) out.push("Card: " + opts.cardName + " from the full 78-card deck, drawn by a date-seeded shuffle anyone can reproduce.");
    if (opts.sunSign) out.push("Sun today: " + opts.sunSign + (opts.moonSign ? ". Moon today: " + opts.moonSign + "." : "."));
    if (opts.moonPhase) out.push("Moon phase: " + opts.moonPhase + ", computed from the Sun-Moon angle, not copied from a table.");
    out.push("No-repeat ledger: this line is checked against your last 30 days on this device before it is shown.");
    out.push("Tone: " + (opts.tone === "warm" ? "Warm majesty" : "Honest, never cruel") + " — you choose, and the choice is remembered here, not on a server.");
    return out;
  }

  var api = { WARM_LINES: WARM_LINES, hash: hash, pickNoRepeat: pickNoRepeat, toneLine: toneLine, explainWhy: explainWhy };

  /* ---------- Browser wiring ---------- */
  if (typeof document !== "undefined") {
    var KEY = "fateDailyNoRepeat", TONE_KEY = "fateDailyTone";
    function loadHistory() {
      try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
    }
    function saveHistory(h) {
      try { localStorage.setItem(KEY, JSON.stringify(h.slice(-60))); } catch (e) {}
    }
    function init() {
      var lineEl = document.getElementById("daily-line");
      var statusEl = document.getElementById("norepeat-status");
      var whyEl = document.getElementById("why-breakdown");
      if (!lineEl) return;
      var today = new Date();
      var dateKey = today.getFullYear() + "-" + (today.getMonth() + 1) + "-" + today.getDate();
      var dayIndex = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
      var honest = lineEl.textContent.trim();
      var tone = "warm";
      try { tone = localStorage.getItem(TONE_KEY) || "warm"; } catch (e) {}

      function render() {
        var base = toneLine(dayIndex, honest, tone);
        var history = loadHistory().filter(function (e) { return e.date !== dateKey; });
        var recentHashes = history.slice(-30).map(function (e) { return e.hash; });
        var pool = tone === "warm" ? WARM_LINES : [honest].concat(WARM_LINES);
        var pick = pickNoRepeat(pool, recentHashes, dayIndex);
        lineEl.textContent = pick.line;
        var entry = { date: dateKey, hash: hash(pick.line), tone: tone };
        saveHistory(history.concat([entry]));
        if (statusEl) {
          statusEl.textContent = pick.repeated
            ? "No-repeat ledger: every line in this voice has been seen in the last 30 days, so the cycle restarts openly."
            : "No-repeat promise kept: this line has not appeared in your last 30 days on this device.";
        }
        document.querySelectorAll("[data-tone]").forEach(function (btn) {
          btn.setAttribute("aria-pressed", btn.getAttribute("data-tone") === tone ? "true" : "false");
          btn.classList.toggle("tone-active", btn.getAttribute("data-tone") === tone);
        });
        if (whyEl) {
          var cardEl = document.querySelector("#daily-result h3");
          var sunSign = null, moonSign = null, phase = null;
          if (typeof FateAstro !== "undefined") {
            var lons = FateAstro.longitudes(today);
            sunSign = FateAstro.formatLon(lons.Sun);
            moonSign = FateAstro.formatLon(lons.Moon);
            phase = FateAstro.moonPhase(today).name;
          }
          var items = explainWhy({
            dateLabel: today.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
            cardName: cardEl ? cardEl.textContent.trim() : null,
            sunSign: sunSign, moonSign: moonSign, moonPhase: phase, tone: tone
          });
          whyEl.innerHTML = items.map(function (t) {
            return "<li>" + t.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</li>";
          }).join("");
        }
      }
      document.querySelectorAll("[data-tone]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          tone = btn.getAttribute("data-tone");
          try { localStorage.setItem(TONE_KEY, tone); } catch (e) {}
          render();
        });
      });
      render();
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }

  return api;
});
