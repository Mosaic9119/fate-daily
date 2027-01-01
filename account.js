/* account.js — the Account page (ACCOUNTS-BUILD.md).
 * A member account is the forum's identity (fate-daily-services,
 * /account routes): a handle and a code emailed to you — no password,
 * no real name. This page lists the readings the member saved from
 * reading.html, opens one in full (regenerated here from the stored
 * record by paid.js's own builder + renderer), shows the account's
 * profile plainly, and deletes — a reading, or the whole account.
 * The session rides in the Worker's HttpOnly cookie only — no token
 * is ever stored in page storage — so signing in here signs you in
 * at the forum too: one account, two doors. Creating the account is
 * one flow: the age group alone first, then handle and date of
 * birth (the server derives the age status from the birthday),
 * then the email for the code. On fatedaily.app the calls prefer
 * the same-site /api door (see apiBase) — the cookie is
 * first-party there, which is what lets it survive in WebKit.
 * This page is also the site's front door: the landing gate
 * (gate.js, on index.html) sends a signed-out visitor who opens
 * the link straight here (Mosaic, Dec 31, 2026, 20:16 CST: "They
 * have a page as soon as you click the link that directs you to
 * creating a account"), so the signed-out render leads with the
 * create box, and completing either flow — sign-up or log-in —
 * lands the member in the app (enterApp), not in this page's
 * account home. The account home still renders here for a
 * signed-in member who opens this page directly (the Account
 * door): one page, both jobs.
 * Honesty rule (house standard): if the account service is not
 * configured or its email key is unbound (501), this page says
 * accounts are not open yet and fakes nothing — no reading is ever
 * shown that the Worker did not confirm. */
(function (global) {
  "use strict";
  var WORKER_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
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
    WORKER_URL: WORKER_URL,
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
  /* Which door to the Worker: on fatedaily.app itself, the Worker
   * also answers same-site under /api (a first-party route), and
   * that door is preferred — WebKit blocks the cross-site
   * workers.dev cookie on iPhones, so a session started there
   * cannot survive there. The probe is the side-effect-free status
   * check: a JSON answer means the first-party door is live; a 404
   * (the static host answering instead) or any failure falls back
   * to the workers.dev origin. Probed once per page load. */
  var resolvedBase = null;
  function apiBase() {
    if (resolvedBase) return resolvedBase;
    resolvedBase = Promise.resolve(WORKER_URL);
    try {
      if (typeof location !== "undefined" && /(^|\.)fatedaily\.app$/.test(location.hostname)) {
        resolvedBase = fetch("/api/account/auth/status", { method: "GET" })
          .then(function (r) {
            var ct = r.headers.get("content-type") || "";
            return (r.status !== 404 && ct.indexOf("application/json") >= 0) ? "/api" : WORKER_URL;
          })
          .catch(function () { return WORKER_URL; });
      }
    } catch (e) { resolvedBase = Promise.resolve(WORKER_URL); }
    return resolvedBase;
  }

  function call(path, opts) {
    opts = opts || {};
    /* The session is the Worker's HttpOnly cookie: credentials ride
     * along, and no token is ever held by this page. */
    return apiBase().then(function (base) {
      return fetch(base + path, {
        method: opts.method || "GET",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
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
  var state = { member: null, readings: [], profile: null };
  /* The two signed-out flows keep COMPLETELY separate state —
   * email, code step, age pass, creation grant (Astra's successor
   * check, Dec 31, 2026, 21:02 CST). They used to share one
   * state.email, and the sign-in box attached a pending creation
   * grant to its code request: the Worker binds a grant to
   * whatever email the request names, so a grant started for one
   * address could issue a creation code to the sign-in address,
   * and the shared email let one flow's code be verified against
   * the other flow's address. The age pass and the creation grant
   * live in memory only — never in page storage. A login NEVER
   * carries a creation grant, and starting one flow clears the
   * competing flow's pending state: a half-finished sign-up does
   * not survive the switch to sign-in, nor the reverse. */
  var signup = { grant: null, agePass: null, email: "" };
  var login = { email: "" };
  function clearSignup() { signup.grant = null; signup.agePass = null; signup.email = ""; }
  function clearLogin() { login.email = ""; }

  /* The surface entries (the top bar's Log in · Sign up, the home
   * hero's Log in / Create account) route here with the flow named
   * in the hash — #login opens on the sign-in box, #signup on the
   * create box — and the named box is scrolled into view with its
   * first field focused. Signed in, the hashes mean nothing: the
   * account home is already on screen. */
  function openFlowFromHash() {
    var h = location.hash;
    if (h !== "#login" && h !== "#signup") return;
    var box = document.getElementById(h === "#login" ? "acct-login-box" : "acct-signup-box");
    if (!box) return;
    box.scrollIntoView({ behavior: "smooth", block: "start" });
    var focusEl = h === "#login"
      ? document.getElementById("acct-email")
      : document.querySelector('input[name="acct-ageband"]');
    if (focusEl) {
      setTimeout(function () {
        try { focusEl.focus({ preventScroll: true }); } catch (e) { focusEl.focus(); }
      }, 350);
    }
  }

  /* Completing sign-up or log-in lands the member in the app
   * (Mosaic, Dec 31, 2026, 20:16 CST — the entry page is a door,
   * not a room): the front-door home, session live. The one-shot
   * bypass tells the landing gate this arrival is a fresh sign-in,
   * so a cookie the status check somehow cannot see cannot bounce
   * the member straight back here. If the move itself fails, the
   * account home renders here instead — never a dead page. */
  function enterApp() {
    try {
      try { sessionStorage.setItem("fd_gate_pass", "1"); } catch (e) {}
      location.replace("index.html");
    } catch (e) {
      renderAccount();
    }
  }

  /* The guest door's record (Mosaic's ruling, Dec 31, 2026,
   * 20:49 CST): clicking a [data-guest-door] link — the rendered
   * "Look around first" and the footer's "Back to Fate Daily" —
   * sets the fd_guest session cookie on the way into the app.
   * Both gate layers honor it (the edge gate in the services
   * Worker and gate.js on the home page), so the trip in is a
   * working guest path, not a loop back to sign-up. A session
   * cookie on purpose: the choice lasts the browser session, and
   * a fresh session lands on this entry page first again, as the
   * gate rules. The cookie is not a credential — it opens
   * nothing but the public front door. */
  function markGuest() {
    try {
      document.cookie = "fd_guest=1; Path=/; SameSite=Lax" +
        (location.protocol === "https:" ? "; Secure" : "");
    } catch (e) { /* the navigation still proceeds */ }
  }
  function wireGuestDoor() {
    var links = document.querySelectorAll("[data-guest-door]");
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute("data-guest-wired") === "1") continue;
      links[i].setAttribute("data-guest-wired", "1");
      links[i].addEventListener("click", markGuest);
    }
  }

  function renderSignedOut(msg) {
    var loginBox =
      '<div class="doctrine-box acct-form" id="acct-login-box"><p class="verdict-label">Sign in</p>' +
      '<p class="muted">Sign in with a code we email you — no password, and a handle ' +
      'instead of your real name.</p>' +
      '<label>Email <input id="acct-email" type="email" autocomplete="email" placeholder="you@example.com"></label>' +
      '<p><button type="button" class="btn btn-gold" id="acct-send">Email me a sign-in code</button></p>' +
      '<div id="acct-step2" hidden>' +
      '<label>Sign-in code <input id="acct-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 digits"></label>' +
      '<p><button type="button" class="btn btn-gold" id="acct-verify">Sign in</button></p>' +
      '</div>' +
      '<p class="tiny" id="acct-note" aria-live="polite">' + esc(msg || "") + '</p></div>';
    var signupBox =
      '<div class="doctrine-box acct-form" id="acct-signup-box"><p class="verdict-label">New here? Create your account</p>' +
      '<p class="muted">Sign up asks for your birthday: first your age group, then a ' +
      'handle and your date of birth, then your email — the code we send to it ' +
      'finishes the account. No account is created without the birthday.</p>' +
      '<div id="acct-age-block">' +
      '<p class="muted">Creating an account starts with one question — your age group. ' +
      'Nothing else is asked until this is answered, and an under-13 answer is refused ' +
      'on the spot: nothing is kept from it.</p>' +
      '<label><input type="radio" name="acct-ageband" value="under13"> Under 13</label>' +
      '<label><input type="radio" name="acct-ageband" value="minor"> 13–17</label>' +
      '<label><input type="radio" name="acct-ageband" value="adult"> 18 or older</label>' +
      '<p><button type="button" class="btn btn-gold" id="acct-age-continue">Continue</button></p>' +
      '<p class="tiny" id="acct-age-note" aria-live="polite"></p></div>' +
      '<div id="acct-profile-block" hidden>' +
      '<p class="muted">Now a handle and your date of birth. Your birthday sets the age ' +
      'rules on the account (accounts are 13+, and private messages run inside age ' +
      'groups — 13–17 with 13–17, adults with adults) and never changes afterwards. ' +
      'It is a declaration we rely on to set those rules — we do not check it against ' +
      'ID — and it is never shown to other members and never used to profile or ' +
      'target you. Birth time and birthplace are optional — they power your chart ' +
      'features, and you can add or change them later.</p>' +
      '<label>Handle <input id="acct-handle" type="text" maxlength="20" placeholder="3–20 letters, numbers or underscores"></label>' +
      '<label>Birthday (date of birth) <input id="acct-dob" type="date"></label>' +
      '<label>Birth time (optional) <input id="acct-btime" type="time"></label>' +
      '<label>Birthplace (optional) <input id="acct-bplace" type="text" maxlength="80" placeholder="City, region"></label>' +
      '<p><button type="button" class="btn btn-gold" id="acct-create">Continue to email</button></p>' +
      '<p class="tiny" id="acct-create-note" aria-live="polite"></p></div>' +
      /* The email and code steps live INSIDE the create box
       * (Perplexity's catch, Dec 31, 2026: the flow used to hand
       * the new person off to the separate sign-in box below to
       * enter their email). One continuous flow in this box: age
       * group → handle + birthday → email → code → into the app.
       * The calls are the same ones the sign-in box makes — the
       * code request carries the creation grant, and entering the
       * code is what creates the account. */
      '<div id="acct-email-block" hidden>' +
      '<p class="muted">Last step, still in this box — your email. We send a code ' +
      'to it, and entering the code finishes creating the account.</p>' +
      '<label>Email <input id="acct-su-email" type="email" autocomplete="email" placeholder="you@example.com"></label>' +
      '<p><button type="button" class="btn btn-gold" id="acct-su-send">Email me the code</button></p>' +
      '<div id="acct-su-step2" hidden>' +
      '<label>Code <input id="acct-su-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 digits"></label>' +
      '<p><button type="button" class="btn btn-gold" id="acct-su-verify">Create my account</button></p>' +
      '</div>' +
      '<p class="tiny" id="acct-su-note" aria-live="polite"></p></div></div>';
    /* The guest door (Mosaic's ruling, Dec 31, 2026, 20:49 CST):
     * a small "Look around first" link under the boxes. The gate
     * still lands a signed-out visitor on this page first; from
     * here, looking around is one tap — the link leads into the
     * app as a guest, and wireGuestDoor records the choice (the
     * fd_guest cookie) so neither gate layer bounces the trip
     * straight back here. */
    var guestLine =
      '<p class="tiny acct-guest">Not ready for an account? ' +
      '<a href="index.html" data-guest-door>Look around first</a> — the app is ' +
      'open to look through. An account is only for saving readings and the ' +
      'Inner Circle.</p>';
    /* Create leads: this page is where the link lands a new
     * visitor, and the page directs them to creating an account
     * (Mosaic, Dec 31, 2026, 20:16 CST). Log in — the returning
     * member's box — follows. */
    app.innerHTML = signupBox + loginBox + guestLine;
    wireGuestDoor();
    document.getElementById("acct-age-continue").addEventListener("click", function () {
      clearLogin();
      var n = document.getElementById("acct-age-note");
      var picked = document.querySelector('input[name="acct-ageband"]:checked');
      if (!picked) { n.textContent = "Choose your age group to continue."; return; }
      n.textContent = "Checking…";
      call("/account/auth/age-step", { method: "POST", body: { age_band: picked.value } })
        .then(function (r) {
          if (r.status === 501) {
            n.textContent = "Accounts are not open yet — nothing about you was stored.";
            return;
          }
          if (r.data && r.data.ok && r.data.age_pass) {
            signup.agePass = r.data.age_pass;
            document.getElementById("acct-age-block").hidden = true;
            document.getElementById("acct-profile-block").hidden = false;
          } else {
            n.textContent = (r.data && r.data.error) || "That step could not be completed.";
          }
        })
        .catch(function () { n.textContent = "Could not reach the account service just now."; });
    });
    document.getElementById("acct-create").addEventListener("click", function () {
      clearLogin();
      var n = document.getElementById("acct-create-note");
      n.textContent = "Checking…";
      call("/account/auth/signup-profile", {
        method: "POST",
        body: {
          age_pass: signup.agePass,
          handle: val("acct-handle"), dob: val("acct-dob"),
          birth_time: val("acct-btime") || undefined,
          birth_place: val("acct-bplace") || undefined
        }
      }).then(function (r) {
        if (r.status === 501) {
          n.textContent = "Accounts are not open yet — nothing about you was stored.";
          return;
        }
        if (r.data && r.data.ok && r.data.grant) {
          signup.grant = r.data.grant;
          signup.agePass = null;
          n.textContent = "Account started — the email step is right here, in this box.";
          document.getElementById("acct-profile-block").hidden = true;
          document.getElementById("acct-email-block").hidden = false;
          var em = document.getElementById("acct-su-email");
          if (em) em.focus();
        } else {
          n.textContent = (r.data && r.data.error) || "That step could not be completed.";
        }
      }).catch(function () { n.textContent = "Could not reach the account service just now."; });
    });
    /* The create box's own email step: the code request carries
     * the creation grant (a code request for a new email without
     * one is refused server-side), and the verify below is the
     * step that creates the account. Same endpoints and body
     * shapes the sign-in box uses — the grant is the only
     * difference, and it is what makes this a creation. */
    document.getElementById("acct-su-send").addEventListener("click", function () {
      clearLogin();
      var n = document.getElementById("acct-su-note");
      var v = validateEmail(val("acct-su-email"));
      if (!v.ok) { n.textContent = v.error; return; }
      signup.email = v.email;
      n.textContent = "Sending…";
      call("/account/auth/request-code", {
        method: "POST",
        body: { email: v.email, signup_grant: signup.grant }
      }).then(function (r) {
        if (r.status === 501) {
          n.textContent = "Accounts are not open yet — sign-in codes can't be sent " +
            "until our email key is connected. Nothing about you was stored.";
          return;
        }
        if (r.data && r.data.sent) {
          document.getElementById("acct-su-step2").hidden = false;
          n.textContent = "Code sent — it works for 10 minutes.";
        } else {
          n.textContent = (r.data && r.data.error) || "That code could not be sent just now.";
        }
      }).catch(function () { n.textContent = "Could not reach the account service just now."; });
    });
    document.getElementById("acct-su-verify").addEventListener("click", function () {
      var n = document.getElementById("acct-su-note");
      n.textContent = "Creating your account…";
      call("/account/auth/verify", {
        method: "POST",
        body: { email: signup.email, code: val("acct-su-code") }
      }).then(function (r) {
        if (r.data && r.data.signed_in) {
          clearSignup();
          clearLogin();
          state.member = r.data.member;
          enterApp();
        } else {
          n.textContent = (r.data && r.data.error) || "That code did not finish the account.";
        }
      }).catch(function () { n.textContent = "Could not reach the account service just now."; });
    });
    document.getElementById("acct-send").addEventListener("click", function () {
      /* Switching to sign-in abandons any half-finished sign-up:
       * its grant and age pass are cleared here, and this request
       * is a plain login — a creation grant is NEVER sent on a
       * login (Astra's direction, Dec 31, 2026, 21:02 CST). */
      clearSignup();
      var v = validateEmail(val("acct-email"));
      var n = document.getElementById("acct-note");
      if (!v.ok) { n.textContent = v.error; return; }
      login.email = v.email;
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
            n.textContent = "Code sent — it works for 10 minutes.";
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
        body: { email: login.email, code: val("acct-code") }
      }).then(function (r) {
        if (r.data && r.data.signed_in) {
          clearSignup();
          clearLogin();
          state.member = r.data.member;
          enterApp();
        } else {
          n.textContent = (r.data && r.data.error) || "That code did not sign you in.";
        }
      }).catch(function () { n.textContent = "Could not reach the account service just now."; });
    });
    openFlowFromHash();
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

  function profileHtml(p, member, email) {
    p = p || {};
    member = member || {};
    var bandLine = p.age_status === "adult"
      ? "Private messages: you are in the adult group (18+) — members message within their own age group."
      : p.age_status === "minor"
        ? "Private messages: you are in the 13–17 group — members message within their own age group."
        : "Private messages: unavailable until your date of birth is on the account — your age group can't be verified without it.";
    return '<div class="doctrine-box acct-form"><p class="verdict-label">Your profile</p>' +
      '<p class="muted">Handle: <strong>' + esc(member.handle || "") + '</strong> — the name ' +
      'you post under in the Inner Circle.</p>' +
      '<p class="muted">You sign in as <strong>' + esc(email || "") + '</strong>' +
      (member.created_at ? ' · member since ' + esc(humanDate(member.created_at) || member.created_at) : '') + '.</p>' +
      (p.dob
        ? '<p class="muted">Date of birth: <strong>' + esc(humanDate(p.dob) || p.dob) + '</strong> — ' +
          'set when the account was created; it does not change, because the age rules run on it.</p>'
        : '<p class="muted">No date of birth is on this account yet (it was created before ' +
          'birthdays were collected). You can set it once, below — the age rules run on it, ' +
          'and afterwards it does not change.</p>' +
          '<label>Birthday (date of birth) <input id="prof-dob" type="date"></label>') +
      '<label>Birth time (optional) <input id="prof-btime" type="time" value="' + esc(p.birth_time || "") + '"></label>' +
      '<label>Birthplace (optional) <input id="prof-bplace" type="text" maxlength="80" value="' + esc(p.birth_place || "") + '"></label>' +
      '<p><button type="button" id="prof-save">Save profile</button></p>' +
      '<p class="muted">' + bandLine + '</p>' +
      '<p class="tiny" id="prof-note" aria-live="polite"></p></div>';
  }

  function renderAccount() {
    call("/account/me").then(function (r) {
      if (r.status !== 200 || !r.data.member) {
        renderSignedOut("That sign-in has expired — sign in again.");
        return;
      }
      state.member = r.data.member;
      state.profile = r.data.profile || null;
      return call("/account/readings").then(function (lr) {
        state.readings = (lr.data && lr.data.readings) || [];
        var list = state.readings.length
          ? state.readings.map(readingCard).join("")
          : '<p class="muted">No saved readings yet. A Council of Masters reading bought ' +
            'while you are signed in saves itself here; bought signed out, its page offers ' +
            'the save here.</p>';
        app.innerHTML =
          profileHtml(state.profile, state.member, r.data.email) +
          '<div class="doctrine-box"><p class="verdict-label">Your saved readings</p>' +
          '<div id="acct-list">' + list + '</div></div>' +
          '<div class="doctrine-box"><p class="verdict-label">Your Inner Circle identity</p>' +
          '<p class="muted">In the Inner Circle you are <strong>' + esc(state.member.handle) +
          '</strong> — the same handle, the same sign-in, the same account. The forum and ' +
          'your readings are one account, not two.</p>' +
          '<p><a class="btn btn-gold" href="circle.html">Enter the Inner Circle</a></p></div>' +
          '<div class="doctrine-box"><p class="verdict-label">What this account holds</p>' +
          '<p class="muted">Your profile (handle, date of birth, and birth time and ' +
          'birthplace when you gave them) and your saved readings — the record each was ' +
          'built from (sign, question, card, and birth details when you gave them). ' +
          'Nothing here is used to profile or target you. Deleting a reading removes ' +
          'it outright; deleting the account removes everything — profile and readings.</p>' +
          '<p><button type="button" id="acct-signout">Sign out</button></p>' +
          '<p><button type="button" id="acct-delacct">Delete my account</button></p>' +
          '<p class="tiny" id="acct-note" aria-live="polite"></p></div>';
        var profSave = document.getElementById("prof-save");
        if (profSave) profSave.addEventListener("click", function () {
          var n = document.getElementById("prof-note");
          var body = {
            birth_time: val("prof-btime") || "",
            birth_place: val("prof-bplace") || ""
          };
          var dobEl = document.getElementById("prof-dob");
          if (dobEl && dobEl.value) body.dob = dobEl.value;
          n.textContent = "Saving…";
          call("/account/profile", { method: "POST", body: body }).then(function (pr) {
            if (pr.data && pr.data.updated) {
              state.profile = pr.data.profile;
              n.textContent = "Saved.";
              renderAccount();
            } else {
              n.textContent = (pr.data && pr.data.error) || "That save did not go through.";
            }
          }).catch(function () { n.textContent = "Could not reach the account service just now."; });
        });
        document.getElementById("acct-signout").addEventListener("click", function () {
          clearSignup();
          clearLogin();
          call("/account/auth/sign-out", { method: "POST" }).catch(function () {});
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

  /* A surface entry tapped while already on this page changes only
   * the hash — re-open the named flow without a reload. */
  window.addEventListener("hashchange", openFlowFromHash);

  /* The footer's guest-door link is static markup — wire it now;
   * renderSignedOut wires the rendered "Look around first" too. */
  wireGuestDoor();

  /* Boot on the side-effect-free status check: it creates nothing,
   * sends nothing — it only asks whether the cookie session is live. */
  call("/account/auth/status").then(function (r) {
    if (r.status === 200 && r.data && r.data.signed_in) renderAccount();
    else renderSignedOut("");
  }).catch(function () { renderSignedOut(""); });
})(typeof self !== "undefined" ? self : this);
