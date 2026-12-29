/* circle.js — the Inner Circle page: membership structure, the join
 * list (via the Worker's /subscribe), and the members' commons board
 * (via the Worker's /circle, with report-to-hide moderation and
 * on-device hiding). Membership enrollment is NOT open: no
 * subscription exists to sell, and this page never pretends otherwise.
 * Privacy: the board is pseudonymous — no email is collected or shown;
 * names are optional display names only. */
(function (global) {
  "use strict";
  var WORKER_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  var HIDE_KEY = "fate-daily:circle-hidden:v1";

  function validatePost(name, text) {
    var t = String(text || "").trim();
    if (t.length < 2) return { ok: false, error: "Write a little more than that." };
    if (t.length > 500) return { ok: false, error: "Keep it to 500 characters." };
    return { ok: true, name: String(name || "").trim().slice(0, 40) || "Anonymous reader", text: t };
  }

  var api = { WORKER_URL: WORKER_URL, validatePost: validatePost };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FateCircle = api;

  function init() {
    var board = document.getElementById("circle-board");
    var form = document.getElementById("circle-form");
    var joinForm = document.getElementById("circle-join");
    if (!board) return;
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    function hiddenSet() {
      try { return new Set(JSON.parse(localStorage.getItem(HIDE_KEY) || "[]")); } catch (e) { return new Set(); }
    }
    function render(messages, configured) {
      var hidden = hiddenSet();
      var visible = (messages || []).filter(function (m) { return !hidden.has(m.id); });
      if (!configured) {
        board.innerHTML = '<p class="muted">The commons board opens when its message store is configured at deploy time. Until then nothing can be posted — and this page will never fake a post.</p>';
        return;
      }
      if (!visible.length) {
        board.innerHTML = '<p class="muted">No messages yet. The first voice in the commons could be yours.</p>';
        return;
      }
      board.innerHTML = visible.map(function (m) {
        return '<article class="circle-msg"><p><b>' + esc(m.name) + '</b> <span class="muted">' +
          esc(new Date(m.at).toLocaleString()) + '</span></p><p>' + esc(m.text) + "</p>" +
          '<p><button type="button" data-report="' + esc(m.id) + '">Report</button> ' +
          '<button type="button" data-hide="' + esc(m.id) + '">Hide on this device</button></p></article>';
      }).join("");
    }
    function load() {
      fetch(WORKER_URL + "/circle").then(function (res) {
        if (res.status === 501) { render([], false); return null; }
        return res.json();
      }).then(function (data) { if (data) render(data.messages || [], true); })
        .catch(function () { render([], false); });
    }
    board.addEventListener("click", function (ev) {
      var t = ev.target;
      var rep = t.getAttribute && t.getAttribute("data-report");
      var hid = t.getAttribute && t.getAttribute("data-hide");
      if (rep) {
        fetch(WORKER_URL + "/circle/report", { method: "POST", body: JSON.stringify({ id: rep }) })
          .then(function () { load(); });
      }
      if (hid) {
        var set = hiddenSet(); set.add(hid);
        try { localStorage.setItem(HIDE_KEY, JSON.stringify(Array.from(set))); } catch (e) {}
        load();
      }
    });
    if (form) form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var status = document.getElementById("circle-status");
      var v = validatePost(document.getElementById("circle-name").value, document.getElementById("circle-text").value);
      if (!v.ok) { status.textContent = v.error; return; }
      fetch(WORKER_URL + "/circle", { method: "POST", body: JSON.stringify(v) })
        .then(function (res) { return res.json().then(function (data) { return { status: res.status, data: data }; }); })
        .then(function (r) {
          if (r.status === 501) { status.textContent = "The board's store is not configured yet — your message was not posted."; return; }
          if (r.data && r.data.posted) { status.textContent = "Posted to the commons."; form.reset(); load(); }
          else status.textContent = "That message could not be posted.";
        })
        .catch(function () { status.textContent = "The board could not be reached — your message was not posted."; });
    });
    if (joinForm) joinForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var status = document.getElementById("circle-join-status");
      var email = document.getElementById("circle-email").value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = "Enter a valid email address."; return; }
      fetch(WORKER_URL + "/subscribe", { method: "POST", body: JSON.stringify({ email: email, sign: "", focus: "inner-circle" }) })
        .then(function (res) { return res.json().then(function (data) { return { status: res.status, data: data }; }); })
        .then(function (r) {
          if (r.data && r.data.stored) status.textContent = "You're on the list. We will write when the Circle opens.";
          else status.textContent = "The signup service could not store that just now — email fatedailyapp@gmail.com to join instead.";
        })
        .catch(function () { status.textContent = "The signup service could not be reached — email fatedailyapp@gmail.com to join instead."; });
    });
    load();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
