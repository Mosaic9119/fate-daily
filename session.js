/* Fate Daily — the member session, shared by the whole app.
 *
 * Mosaic's ruling (Dec 31, 2026, 19:34 CST): "One login should carry
 * memory all throughout the app like all other apps do at login and
 * signup." Until this file, the session reached only account.html and
 * circle.html; the Ask funnel, the chart, Today and the reading page
 * still ran on device-local storage alone. This module is the one
 * door the app loads the session through: the services Worker's
 * side-effect-free /account/auth/status check (the fd_forum HttpOnly
 * cookie — no token ever touches page storage), preferring the
 * same-site /api route on fatedaily.app and falling back to the
 * workers.dev origin, probed exactly as account.js and paid.js do.
 *
 * What the session carries: the member's handle and the profile the
 * account holds (date of birth, birth time, birthplace — the
 * member's OWN details only), plus the Sun sign computed from the
 * birthday by the app's own ephemeris. Pages use it to prefill the
 * member's own forms VISIBLY — labeled "from your account", every
 * field editable — and the reading page uses it to save a signed-in
 * buyer's reading to the account automatically. A guest (signed out,
 * or the account service unreachable) gets the plain guest path,
 * byte for byte: every touch in this file no-ops.
 *
 * Memory accumulates one way, safely: a "Myself" reading's birth
 * details may fill an UNSET profile (fillProfileFromReading below) —
 * the birthday is set-once, and the Worker refuses to change a set
 * one because the age bands run on it. A reading about another
 * person never writes to the profile. Nothing here reads or writes
 * the paid flow's per-order drafts or order snapshots: profile
 * prefill is a starting point the buyer sees in the form, never an
 * inheritance across orders.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(root);
  else root.FateSession = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var SERVICES_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  var SIGN_NAMES = {
    aries: "Aries", taurus: "Taurus", gemini: "Gemini", cancer: "Cancer",
    leo: "Leo", virgo: "Virgo", libra: "Libra", scorpio: "Scorpio",
    sagittarius: "Sagittarius", capricorn: "Capricorn",
    aquarius: "Aquarius", pisces: "Pisces"
  };

  /* ---------- pure helpers (unit-tested in session.test.js) ---------- */

  function parseDob(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y: y, m: mo, d: d };
  }

  /* The member's Sun sign, COMPUTED from the birthday by the app's
   * own ephemeris (the chart cast for noon UTC — a Sun sign is a
   * date fact at that precision), never a date-range table. Returns
   * the lowercase sign id the whole app uses, or null. */
  function sunSignId(dobIso, Astro) {
    var p = parseDob(dobIso);
    if (!p || !Astro || typeof Astro.natalChart !== "function") return null;
    try {
      var chart = Astro.natalChart(
        new Date(Date.UTC(p.y, p.m - 1, p.d, 12, 0)), 0, 0, false);
      var sun = null;
      (chart.planets || []).forEach(function (pl) {
        if (pl.name === "Sun") sun = pl;
      });
      if (!sun || !sun.sign) return null;
      var id = String(sun.sign).toLowerCase();
      return SIGN_NAMES[id] ? id : null;
    } catch (e) { return null; }
  }

  /* The profile as form values for the app's birth forms. The
   * birthplace is offered only when it names a place the app's own
   * table knows — free text is never dressed up as coordinates. */
  function profileFormValues(profile, Places, signId) {
    var out = { sign: "", birthDate: "", birthTime: "", placeName: "" };
    if (!profile) return out;
    if (profile.dob && parseDob(profile.dob)) out.birthDate = profile.dob;
    if (/^\d{2}:\d{2}$/.test(String(profile.birth_time || ""))) {
      out.birthTime = profile.birth_time;
    }
    if (profile.birth_place && Places &&
        typeof Places.indexOfName === "function" &&
        Places.indexOfName(profile.birth_place) >= 0) {
      out.placeName = profile.birth_place;
    }
    if (signId && SIGN_NAMES[signId]) out.sign = signId;
    return out;
  }

  /* The chart-prefill decision, in one place (Dot's correction,
   * Dec 31, 2026, 21:02 CST — Astra found it live): the old
   * prefill filled the member's birth time and birthplace into a
   * chart form that already carried SOMEONE ELSE'S birth date, and
   * it set the city select outright — replacing a city the visitor
   * had chosen — so one person's chart was cast with another
   * person's details. The rules now:
   *   - Nothing fills without the profile's own birthday to check
   *     against: no birthday on the account, no prefill.
   *   - A birth date already in the form that is NOT the member's
   *     birthday means the chart is someone else's: nothing fills.
   *   - A field fills only while it is still empty — a typed time
   *     is never overwritten, and a city the visitor chose (the
   *     select's change flag) is never replaced.
   * form: { dateValue, timeValue, cityTouched } — the form's state
   * at the moment the session answer lands. Returns the values to
   * fill ("" = leave the field alone). */
  function chartPrefillPlan(vals, form) {
    var none = { birthDate: "", birthTime: "", placeName: "" };
    if (!vals || !vals.birthDate) return none;
    var formDate = form && form.dateValue ? String(form.dateValue) : "";
    if (formDate && formDate !== vals.birthDate) return none;
    return {
      birthDate: formDate ? "" : vals.birthDate,
      birthTime: form && !form.timeValue ? (vals.birthTime || "") : "",
      placeName: form && !form.cityTouched ? (vals.placeName || "") : ""
    };
  }

  /* The write-back decision, in one place: a reading may fill the
   * profile ONLY when the profile's birthday is still unset (the
   * set-once lock), the reading is a "Myself" reading (focus
   * "self" — the member's own details), and it carries a usable
   * birth date. Anything else — a set birthday, a reading about
   * another person, a dateless reading — writes nothing. A reading
   * whose place is the form's "Custom place" label contributes no
   * birthplace: that label is not a place name. */
  function writeBackBody(profile, record) {
    if (!profile || profile.dob) return null;
    if (!record || record.focus !== "self") return null;
    if (!parseDob(record.birthDate)) return null;
    return {
      dob: record.birthDate,
      birth_time: /^\d{2}:\d{2}$/.test(String(record.birthTime || ""))
        ? record.birthTime : "",
      birth_place: record.placeName && record.placeName !== "Custom place"
        ? String(record.placeName).slice(0, 80) : ""
    };
  }

  /* The status endpoint's payload, normalized to the shape the app
   * consumes: { signedIn, member, email, profile, sign }. */
  function normalizeStatus(data, Astro) {
    if (!data || !data.signed_in || !data.member) return { signedIn: false };
    var profile = data.profile || null;
    var id = profile ? sunSignId(profile.dob, Astro) : null;
    return {
      signedIn: true,
      member: data.member,
      email: data.email || "",
      profile: profile,
      sign: id ? { id: id, name: SIGN_NAMES[id] } : null
    };
  }

  var api = {
    SERVICES_URL: SERVICES_URL, SIGN_NAMES: SIGN_NAMES,
    parseDob: parseDob, sunSignId: sunSignId,
    profileFormValues: profileFormValues,
    chartPrefillPlan: chartPrefillPlan,
    writeBackBody: writeBackBody, normalizeStatus: normalizeStatus
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.FateSession = api;

  /* ---------- browser session (skipped under Node tests) ---------- */
  if (typeof document === "undefined" || typeof fetch === "undefined") return api;

  function pageAstro() { return root && root.FateAstro ? root.FateAstro : null; }
  function pagePlaces() { return root && root.FatePlaces ? root.FatePlaces : null; }

  /* Which door to the services Worker — the same probe account.js
   * and paid.js run: on fatedaily.app the Worker also answers
   * same-site under /api, and that door is preferred because WebKit
   * blocks the cross-site workers.dev cookie on iPhones. A JSON
   * answer from the side-effect-free status check means the
   * first-party door is live; anything else falls back. Probed once
   * per page load. */
  var resolvedBase = null;
  function apiBase() {
    if (resolvedBase) return resolvedBase;
    resolvedBase = Promise.resolve(SERVICES_URL);
    try {
      if (typeof location !== "undefined" && /(^|\.)fatedaily\.app$/.test(location.hostname)) {
        resolvedBase = fetch("/api/account/auth/status", { method: "GET" })
          .then(function (r) {
            var ct = r.headers.get("content-type") || "";
            return (r.status !== 404 && ct.indexOf("application/json") >= 0)
              ? "/api" : SERVICES_URL;
          })
          .catch(function () { return SERVICES_URL; });
      }
    } catch (e) { resolvedBase = Promise.resolve(SERVICES_URL); }
    return resolvedBase;
  }

  function call(path, opts) {
    opts = opts || {};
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

  /* The session loads ONCE per page; every consumer shares the one
   * promise, and current() hands back the resolved value (or null
   * while it is still in flight) for render-time checks. */
  var cachedPromise = null;
  var currentSession = null;
  function load() {
    if (!cachedPromise) {
      cachedPromise = call("/account/auth/status").then(function (r) {
        currentSession = normalizeStatus(r.data, pageAstro());
        return currentSession;
      }).catch(function () {
        currentSession = { signedIn: false };
        return currentSession;
      });
    }
    return cachedPromise;
  }
  function current() { return currentSession; }
  function onReady(fn) {
    return load().then(function (s) {
      try { fn(s); } catch (e) { /* a consumer never breaks the session */ }
      return s;
    });
  }

  /* A "Myself" reading fills an unset profile (see writeBackBody
   * for the rules). Resolves { updated } — never throws. */
  function fillProfileFromReading(record) {
    return load().then(function (sess) {
      if (!sess || !sess.signedIn) return { updated: false, skipped: true };
      var body = writeBackBody(sess.profile, record);
      if (!body) return { updated: false, skipped: true };
      return call("/account/profile", { method: "POST", body: body })
        .then(function (r) {
          if (r.status === 200 && r.data && r.data.updated) {
            sess.profile = r.data.profile || sess.profile;
            var id = sess.profile ? sunSignId(sess.profile.dob, pageAstro()) : null;
            if (id) sess.sign = { id: id, name: SIGN_NAMES[id] };
            return { updated: true, profile: sess.profile };
          }
          return { updated: false, skipped: false };
        })
        .catch(function () { return { updated: false, skipped: false }; });
    });
  }

  api.load = load;
  api.current = current;
  api.onReady = onReady;
  api.call = call;
  api.fillProfileFromReading = fillProfileFromReading;

  /* ---------- the modest page touches ---------- */

  function applyToPage(sess) {
    if (!sess || !sess.signedIn) return;
    var handle = sess.member && sess.member.handle;
    /* The account door shows their handle — every "Account" entry
     * the shared menus build (the home More panel, the standalone
     * pages' More popup, the Empire card). */
    if (handle) {
      var doors = document.querySelectorAll('a[href="account.html"]');
      Array.prototype.forEach.call(doors, function (a) {
        var strong = a.querySelector
          ? (a.querySelector("strong") || a.querySelector("h3")) : null;
        if (strong && strong.textContent.trim() === "Account") {
          strong.textContent = "Account · " + handle;
        } else if (!strong && a.textContent.trim() === "Account") {
          a.textContent = "Account · " + handle;
        }
      });
    }
    /* Today knows you: the member's handle and their own sign,
     * derived from the profile birthday — a fact about the member,
     * stated plainly; the day's card stays the day's card. */
    var tm = document.getElementById("today-member");
    if (tm) {
      tm.textContent = (handle || "Signed in") +
        (sess.sign
          ? " · your sign is " + sess.sign.name + " — from your account."
          : " — signed in.");
      tm.hidden = false;
    }
    prefillChart(sess);
  }

  /* The chart form prefills from the profile, labeled — under the
   * boundaries chartPrefillPlan decides (see its note): the
   * member's own chart only, empty fields only, a chosen city
   * never replaced. The chart is always cast from what the form
   * says. */
  var chartFilled = null; /* { time, cityIdx } — what WE filled */
  function prefillChart(sess) {
    var form = document.getElementById("chart-form");
    if (!form || !sess.profile) return;
    var vals = profileFormValues(sess.profile, pagePlaces(),
      sess.sign ? sess.sign.id : "");
    var dateEl = document.getElementById("chart-date");
    var timeEl = document.getElementById("chart-time");
    var cityEl = document.getElementById("chart-city");
    if (!dateEl) return;
    var plan = chartPrefillPlan(vals, {
      dateValue: dateEl.value || "",
      timeValue: timeEl ? timeEl.value || "" : "",
      cityTouched: !!(cityEl && cityEl.getAttribute &&
        cityEl.getAttribute("data-touched") === "1")
    });
    var filled = [];
    if (plan.birthDate) {
      dateEl.value = plan.birthDate;
      filled.push("birth date");
    }
    chartFilled = { time: "", cityIdx: "" };
    if (plan.birthTime && timeEl) {
      timeEl.value = plan.birthTime;
      chartFilled.time = plan.birthTime;
      filled.push("birth time");
    }
    if (plan.placeName && cityEl && pagePlaces()) {
      var idx = pagePlaces().indexOfName(plan.placeName);
      if (idx >= 0) {
        cityEl.value = String(idx);
        chartFilled.cityIdx = String(idx);
        /* The change event matters: chart.js treats a fired change
         * as the visitor's own pick (it marks the select touched
         * and syncs the custom-place block), so the stored place
         * behaves exactly like a chosen one — never a silent
         * default the submit guard would wave through. */
        try {
          if (cityEl.dispatchEvent && typeof Event === "function") {
            cityEl.dispatchEvent(new Event("change"));
          }
        } catch (e) { /* the value is set either way */ }
        filled.push("birthplace");
      }
    }
    if (filled.length) {
      var note = document.getElementById("chart-profile-note");
      if (note) {
        note.textContent = "From your account: " + filled.join(", ") +
          " — change anything; the chart is cast from what the form says.";
        note.hidden = false;
      }
    }
    /* The mix can also arrive the other way round: the member's
     * own time and place are filled first, and THEN a different
     * birth date is typed — the chart is now someone else's, and
     * the account's details must not ride along. When the date
     * stops matching the profile birthday, take back exactly what
     * this prefill put in (fields the visitor has since edited
     * are theirs and stay). */
    if ((chartFilled.time || chartFilled.cityIdx) &&
        dateEl.getAttribute("data-acct-watch") !== "1") {
      dateEl.setAttribute("data-acct-watch", "1");
      dateEl.addEventListener("change", function () {
        if (!chartFilled) return;
        if (dateEl.value === vals.birthDate) return;
        var took = [];
        if (chartFilled.time && timeEl && timeEl.value === chartFilled.time) {
          timeEl.value = "";
          took.push("birth time");
        }
        if (chartFilled.cityIdx && cityEl &&
            cityEl.value === chartFilled.cityIdx) {
          cityEl.value = "0";
          try {
            if (cityEl.dispatchEvent && typeof Event === "function") {
              cityEl.dispatchEvent(new Event("change"));
            }
          } catch (e) { /* the value is reset either way */ }
          cityEl.removeAttribute("data-touched");
          took.push("birthplace");
        }
        chartFilled = { time: "", cityIdx: "" };
        if (took.length) {
          var n2 = document.getElementById("chart-profile-note");
          if (n2) {
            n2.textContent = "That date is not your account's birthday, so " +
              "your account's " + took.join(" and ") + " came back out — " +
              "add this person's own, if you know them.";
            n2.hidden = false;
          }
        }
      });
    }
  }

  load().then(function (sess) {
    try { applyToPage(sess); } catch (e) { /* the session never breaks a page */ }
  }).catch(function () {});
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      load().then(function (sess) {
        try { applyToPage(sess); } catch (e) {}
      }).catch(function () {});
    });
  }
  return api;
});
