/* account.js — the "Your readings" page (ACCOUNTS-BUILD.md).
 * A member account is the forum's identity (fate-daily-services,
 * /account routes): a handle and a code emailed to you — no password,
 * no real name. This page lists the readings the member saved from
 * reading.html, opens one in full (regenerated here from the stored
 * record by paid.js's own builder + renderer), and deletes — a
 * reading, or the whole account.
 * The session token rides in localStorage under the forum's key
 * (circle.js uses the same one), so signing in here signs you in
 * there: one account, two doors.
 * Honesty rule (house standard): if the account service is not
 * configured or its email key is unbound (501), this page says
 * accounts are not open yet and fakes nothing — no reading is ever
 * shown that the Worker did not confirm. */
(function (global) {
  "use strict";
  var WORKER_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  var TOKEN_KEY = "fate-daily:forum-token:v1";
  var SIGN_NAMES = {
    aries: "Aries", taurus: "Taurus", gemini: "Gemini", cancer: "Cancer",
    leo: "Leo", virgo: "Virgo", libra: "Libra", scorpio: "Scorpio",
    sagittarius: "Sagittarius", capricorn: "Capricorn",
    aquarius: "Aquarius", pisces: "Pisces"
  };
  var MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function validateEmail(email) {
    var e = String(email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 254) {
      return { ok: false, error: "Enter the email address the code should go to." };
    }
    return { ok: true, email: e.toLowerCase() };
  }
  function humanDate(iso) {
    var p = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!p) return "";
    var month = Number(p[2]);
    if (month < 1 || month > 12) return "";
    return MONTHS_SHORT[month - 1] + " " + Number(p[3]) + ", " + p[1];
  }
  /* The details a reading was built from, in the saved-details line's
   * own terms (paid.js's disclosure): sign, what it was about, the
   * person when named, the card and the day it was drawn. A field the
   * record does not carry is omitted, never invented. Accepts either
   * a full stored record or the Worker's list item (same field names). */
  function readingSummary(r) {
    r = r || {};
    var parts = [];
    if (r.sign && SIGN_NAMES[r.sign]) parts.push(SIGN_NAMES[r.sign]);
    var about = r.focusLabel || r.question || "";
    if (about) parts.push(about);
    if (r.person) parts.push("re: " + r.person);
    if (r.cardName) {
      parts.push(r.cardName + (r.reversed ? " reversed" : ""));
      /* The draw date is its own fact (cardDate since paid.js's
         split); `date` is the reading/purchase date and stands in
         only for records saved before the split, whose draw
         stamped it. */
      var when = humanDate(r.cardDate || r.date);
      if (when) parts.push("card drawn " + when);
    }
    if (r.yearAhead && r.year) parts.push("your " + r.year + ", month by month");
    return parts.join(" · ");
  }

  var api = {
    WORKER_URL: WORKER_URL, TOKEN_KEY: TOKEN_KEY,
    validateEmail: validateEmail, humanDate: humanDate,
    readingSummary: readingSummary
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FateAccount = api;

  if (typeof document === "undefined") return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function token() { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } }
  function setToken(t) {
    try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }
  function call(path, opts) {
    opts = opts || {};
    var headers = { "content-type": "application/json" };
    var t = token();
    if (t) headers.authorization = "Bearer " + t;
    return fetch(WORKER_URL + path, {
      method: opts.method || "GET", headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { status: res.status, data: data };
      });
    });
  }
  function val(id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  }

  var app = document.getElementById("account-app");
  if (!app) return;
  var readingHost = document.getElementById("account-reading");
  var state = { email: "", member: null, readings: [] };

  function renderSignedOut(msg) {
    app.innerHTML =
      '<div class="doctrine-box acct-form"><p class="verdict-label">Sign in</p>' +
      '<p class="muted">Sign in with a code we email you — no password, and a handle ' +
      'instead of your real name. New here? Your account is created the first time ' +
      'you sign in.</p>' +
      '<label>Email <input id="acct-email" type="email" autocomplete="email" placeholder="you@example.com"></label>' +
      '<p><button type="button" class="btn btn-gold" id="acct-send">Email me a sign-in code</button></p>' +
      '<div id="acct-step2" hidden>' +
      '<label>Sign-in code <input id="acct-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 digits"></label>' +
      '<label>New here? Pick a handle <input id="acct-handle" type="text" maxlength="20" placeholder="3–20 letters, numbers or underscores"></label>' +
      '<label><input id="acct-13" type="checkbox"> I am 13 or older</label>' +
      '<p><button type="button" class="btn btn-gold" id="acct-verify">Sign in</button></p>' +
      '</div>' +
      '<p class="tiny" id="acct-note" aria-live="polite">' + esc(msg || "") + '</p></div>';
    document.getElementById("acct-send").addEventListener("click", function () {
      var v = validateEmail(val("acct-email"));
      var n = document.getElementById("acct-note");
      if (!v.ok) { n.textContent = v.error; return; }
      state.email = v.email;
      n.textContent = "Sending…";
      call("/account/auth/request-code", { method: "POST", body: { email: v.email } })
        .then(function (r) {
          if (r.status === 501) {
            n.textContent = "Accounts are not open yet — sign-in codes can't be sent " +
              "until our email key is connected. Nothing about you was stored.";
            return;
          }
          if (r.data && r.data.sent) {
            document.getElementById("acct-step2").hidden = false;
            n.textContent = "Code sent — it works for 10 minutes. Already have an " +
              "account? Just the code. New here? Add a handle and the 13+ tick, once.";
          } else {
            n.textContent = (r.data && r.data.error) || "That code could not be sent just now.";
          }
        })
        .catch(function () { n.textContent = "Could not reach the account service just now."; });
    });
    document.getElementById("acct-verify").addEventListener("click", function () {
      var n = document.getElementById("acct-note");
      n.textContent = "Signing in…";
      call("/account/auth/verify", {
        method: "POST",
        body: {
          email: state.email, code: val("acct-code"), handle: val("acct-handle"),
          thirteen_plus: !!(document.getElementById("acct-13") || {}).checked
        }
      }).then(function (r) {
        if (r.data && r.data.signed_in && r.data.token) {
          setToken(r.data.token);
          state.member = r.data.member;
          renderAccount();
        } else {
          n.textContent = (r.data && r.data.error) || "That code did not sign you in.";
        }
      }).catch(function () { n.textContent = "Could not reach the account service just now."; });
    });
  }

  function readingCard(item) {
    var summary = readingSummary(item);
    return '<article class="acct-card"><h3>' + esc(summary || "A saved reading") + '</h3>' +
      '<p class="tiny">Saved ' + esc(humanDate(item.saved_at) || "") +
      (item.hasBirthChart ? ' · built from your birth chart' : ' · built from your sign and question') +
      '</p>' +
      '<div class="acct-actions">' +
      '<button type="button" data-open="' + item.id + '">Open this reading</button>' +
      '<button type="button" data-delete="' + item.id + '">Delete</button>' +
      '</div></article>';
  }

  function renderAccount() {
    call("/account/me").then(function (r) {
      if (r.status !== 200 || !r.data.member) {
        setToken(null);
        renderSignedOut("That sign-in has expired — sign in again.");
        return;
      }
      state.member = r.data.member;
      return call("/account/readings").then(function (lr) {
        state.readings = (lr.data && lr.data.readings) || [];
        var list = state.readings.length
          ? state.readings.map(readingCard).join("")
          : '<p class="muted">No saved readings yet. When you buy a Council of Masters ' +
            'reading, its page offers to save it here.</p>';
        app.innerHTML =
          '<p class="muted">Signed in as <strong>' + esc(state.member.handle) + '</strong> · ' +
          esc(r.data.email) + ' <button type="button" id="acct-signout" class="link-btn">Sign out</button></p>' +
          '<div id="acct-list">' + list + '</div>' +
          '<div class="doctrine-box"><p class="verdict-label">What this account holds</p>' +
          '<p class="muted">Only your saved readings — the record each was built from ' +
          '(sign, question, card, and birth details when you gave them). Nothing else is ' +
          'stored, and nothing here is used to profile or target you. Deleting a reading ' +
          'removes it outright; deleting the account removes everything, readings included.</p>' +
          '<p><button type="button" id="acct-delacct">Delete my account</button></p>' +
          '<p class="tiny" id="acct-note" aria-live="polite"></p></div>';
        document.getElementById("acct-signout").addEventListener("click", function () {
          call("/account/auth/sign-out", { method: "POST" }).catch(function () {});
          setToken(null);
          if (readingHost) readingHost.innerHTML = "";
          renderSignedOut("Signed out.");
        });
        var delAcct = document.getElementById("acct-delacct");
        delAcct.addEventListener("click", function () {
          if (delAcct.getAttribute("data-armed") !== "1") {
            delAcct.setAttribute("data-armed", "1");
            delAcct.textContent = "Tap again to delete the account and every saved reading";
            return;
          }
          call("/account/me/delete", { method: "POST", body: { confirm: true } })
            .then(function (dr) {
              if (dr.data && dr.data.deleted) {
                setToken(null);
                if (readingHost) readingHost.innerHTML = "";
                renderSignedOut("Your account is deleted — readings, handle and all.");
              } else {
                document.getElementById("acct-note").textContent =
                  (dr.data && dr.data.error) || "That deletion did not go through.";
              }
            })
            .catch(function () {
              document.getElementById("acct-note").textContent =
                "Could not reach the account service just now.";
            });
        });
        app.querySelectorAll("[data-open]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            openReading(Number(btn.getAttribute("data-open")));
          });
        });
        app.querySelectorAll("[data-delete]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (btn.getAttribute("data-armed") !== "1") {
              btn.setAttribute("data-armed", "1");
              btn.textContent = "Tap again to delete";
              return;
            }
            var id = Number(btn.getAttribute("data-delete"));
            call("/account/readings/" + id, { method: "DELETE" }).then(function (dr) {
              if (dr.data && dr.data.deleted) {
                var card = btn.closest(".acct-card");
                if (card) card.remove();
                if (readingHost && readingHost.getAttribute("data-reading-id") === String(id)) {
                  readingHost.innerHTML = "";
                }
              }
            });
          });
        });
      });
    }).catch(function () {
      app.innerHTML = '<p class="muted">Could not reach the account service just now. ' +
        'Nothing was changed — try again in a moment.</p>';
    });
  }

  function openReading(id) {
    if (!readingHost) return;
    readingHost.innerHTML = '<p class="muted">Opening your reading…</p>';
    call("/account/readings/" + id).then(function (r) {
      if (r.status !== 200 || !r.data.reading) {
        readingHost.innerHTML = '<p class="muted">That reading could not be opened.</p>';
        return;
      }
      var saved = r.data.reading;
      var P = global.FatePaid;
      if (!P || !P.buildReading || !P.renderReading) {
        readingHost.innerHTML = '<p class="muted">The reading reader did not load — reload the page.</p>';
        return;
      }
      var deps = {
        Astro: global.FateAstro || null, Greats: global.FateGreats || null,
        Tarot: global.FateTarotGreats || null, deck: global.TAROT_DECK || []
      };
      var reading = P.buildReading(saved.record, deps);
      var disclosure = "Saved to your account" +
        (saved.saved_at ? " on " + humanDate(saved.saved_at) : "") +
        " — " + (readingSummary(saved.record) || "your reading") + ".";
      readingHost.setAttribute("data-reading-id", String(id));
      P.renderReading(readingHost, reading, disclosure);
      readingHost.scrollIntoView({ behavior: "smooth" });
    }).catch(function () {
      readingHost.innerHTML = '<p class="muted">Could not reach the account service just now.</p>';
    });
  }

  if (token()) renderAccount();
  else renderSignedOut("");
})(typeof self !== "undefined" ? self : this);
