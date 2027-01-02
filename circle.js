/* circle.js — the Inner Circle page: the join list (via the Worker's
 * /subscribe) and the members' commons forum (via the Worker's /forum
 * routes, FORUM-BUILD.md). Sign-in is by emailed code; members are
 * handles, never real names. The session rides in the Worker's
 * HttpOnly cookie ONLY — no token is ever stored in page storage or
 * sent as a header (the fetches below carry credentials, and the
 * cookie does the rest). Creating an account is one flow: the age
 * group alone first, then handle and date of birth (the server
 * derives the age status from the birthday), then the email for
 * the code. On fatedaily.app the calls prefer the same-site /api
 * door (see apiBase) — the cookie is first-party there, which is
 * what lets it survive in WebKit. Rooms are readable signed-out —
 * knowledge is open; posting takes a member.
 * Honesty rule (house standard): if the forum store is not configured
 * (501), this page says the forum is not open yet and fakes nothing —
 * no post, reaction, or message is ever shown that the Worker did not
 * confirm. */
(function (global) {
  "use strict";
  var WORKER_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  var REACTION_KINDS = ["like", "insightful", "thanks"];

  function validateHandle(handle) {
    var h = String(handle || "").trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(h)) return { ok: false, error: "Handles are 3–20 letters, numbers or underscores." };
    return { ok: true, handle: h };
  }
  function validateThread(title, body) {
    var t = String(title || "").trim();
    var b = String(body || "").trim();
    if (t.length < 3) return { ok: false, error: "Give the thread a title." };
    if (t.length > 120) return { ok: false, error: "Keep the title to 120 characters." };
    if (b.length < 2) return { ok: false, error: "Write a little more than that." };
    if (b.length > 4000) return { ok: false, error: "Keep the post to 4,000 characters." };
    return { ok: true, title: t, body: b };
  }
  function validateMessage(text) {
    var t = String(text || "").trim();
    if (t.length < 1) return { ok: false, error: "Write a message first." };
    if (t.length > 2000) return { ok: false, error: "Keep messages to 2,000 characters." };
    return { ok: true, text: t };
  }

  var api = {
    WORKER_URL: WORKER_URL, REACTION_KINDS: REACTION_KINDS,
    validateHandle: validateHandle, validateThread: validateThread, validateMessage: validateMessage
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FateCircle = api;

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
        resolvedBase = fetch("/api/forum/auth/status", { method: "GET" })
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

  function init() {
    var root = document.getElementById("forum-root");
    var joinForm = document.getElementById("circle-join");
    if (joinForm) joinForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var status = document.getElementById("circle-join-status");
      var email = document.getElementById("circle-email").value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = "Enter a valid email address."; return; }
      var ageSel = document.getElementById("circle-age");
      var band = ageSel ? ageSel.value : "";
      if (!band) { status.textContent = "Choose your age group first — the list is for readers 13 and older."; return; }
      if (band === "under13") { status.textContent = "The email list is for readers 13 and older. The rooms above stay open to read."; return; }
      apiBase().then(function (base) {
        return fetch(base + "/subscribe", { method: "POST", body: JSON.stringify({ email: email, sign: "", focus: "inner-circle", age_band: band }) });
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          status.textContent = data && data.stored
            ? "You're on the list. We will write when the Circle opens."
            : "The signup service could not store that just now — email fatedailyapp@gmail.com to join instead.";
        })
        .catch(function () { status.textContent = "The signup service could not be reached — email fatedailyapp@gmail.com to join instead."; });
    });
    if (!root) return;

    var me = null;
    var state = { view: "rooms", room: "todays-sky", threadId: null, pmThreadId: null, profile: null };

    function note(msg) { root.querySelectorAll(".forum-note").forEach(function (n) { n.textContent = msg || ""; }); }

    /* The birthplace field speaks back (Mosaic's live catch,
     * Dec 31, 2026: he typed "San Antonio, Tx" at sign-up and the
     * strict name lookup dropped it silently — text into a void).
     * The field offers the chart's own place list as suggestions,
     * names the real place the typed text resolves to, and says
     * plainly when it resolves to nothing: the text still saves as
     * a note on the profile, but the chart can't use it. A value
     * that resolves is submitted in the table's own spelling, so
     * what the member sees is what the chart selects. */
    function birthplaceValue(inputId) {
      var el = document.getElementById(inputId);
      var v = el ? String(el.value || "").trim() : "";
      if (!v) return "";
      var P = global.FatePlaces || null;
      var r = P && typeof P.resolveTypedPlace === "function" ? P.resolveTypedPlace(v)
        : (P && typeof P.resolveByName === "function" ? P.resolveByName(v) : null);
      return r ? r.name : v;
    }
    function wireBirthplace(inputId, noteId) {
      var input = document.getElementById(inputId);
      if (!input) return;
      var P = global.FatePlaces || null;
      var noteEl = document.getElementById(noteId);
      function update() {
        if (!noteEl) return;
        var v = String(input.value || "").trim();
        if (!v) { noteEl.textContent = ""; return; }
        var r = P && typeof P.resolveTypedPlace === "function" ? P.resolveTypedPlace(v) : null;
        noteEl.textContent = r
          ? "Chart place: " + r.name + " — the chart will use this place."
          : "Not a place the chart knows yet — pick from the list, or leave it " +
            "as a note on your profile. It stays on your profile either way, " +
            "but the chart can't use it until it matches a place on the list.";
      }
      /* Suggestions as the member types — the field is labeled
       * "City, region," and means it: the presets first, then the
       * gazetteer (every US place of 5,000+ people, world cities of
       * 15,000+, GeoNames data) once it has loaded. Choosing one
       * puts the resolved place in the field, not raw text. */
      var box = null;
      if (typeof document.createElement === "function") {
        box = document.createElement("div");
        box.className = "place-suggest";
        box.hidden = true;
        if (input.parentNode) input.parentNode.insertBefore(box, input.nextSibling);
      }
      var current = [];
      function hide() { if (box) box.hidden = true; }
      function render() {
        var v = String(input.value || "").trim();
        if (!v || !P || typeof P.searchPlaces !== "function") { hide(); return; }
        current = P.searchPlaces(v, 8);
        if (!current.length || !box) { hide(); return; }
        box.innerHTML = current.map(function (p, i) {
          return '<button type="button" data-place="' + i + '">' + esc(p.name) + "</button>";
        }).join("") + '<p class="tiny place-credit">Place data © GeoNames (CC BY 4.0)</p>';
        box.hidden = false;
        Array.prototype.forEach.call(box.querySelectorAll("[data-place]"), function (b) {
          b.addEventListener("mousedown", function (ev) {
            if (ev && ev.preventDefault) ev.preventDefault();
            var p = current[Number(b.getAttribute("data-place"))];
            if (p) { input.value = p.name; update(); }
            hide();
          });
        });
      }
      var timer = null;
      input.addEventListener("input", function () {
        update();
        if (timer) clearTimeout(timer);
        timer = setTimeout(render, 120);
      });
      input.addEventListener("focus", function () {
        if (P && typeof P.ensureGazetteer === "function") {
          P.ensureGazetteer().then(function () { update(); render(); });
        }
        render();
      });
      input.addEventListener("blur", function () { setTimeout(hide, 150); });
      update();
    }

    function renderNotOpen() {
      root.innerHTML = '<div class="forum-card"><p><b>The forum is not open yet.</b></p>' +
        "<p class=\"muted\">It is built and rehearsed, and it opens on this page the moment it is switched on. " +
        "Until then nothing can be posted — and this page will never fake a post, a reaction, or a message. " +
        "Join the list above and we will write when it opens.</p></div>";
    }
    function renderError() {
      root.innerHTML = '<div class="forum-card"><p class="muted">The forum could not be reached just now. Nothing was posted or changed.</p></div>';
    }

    /* Account creation is ONE flow, and the age step stands ALONE
     * at its head: the age group only → the Worker answers with a
     * short-lived age pass (an under-13 answer is refused and
     * nothing is kept) → handle + date of birth (required; birth
     * time/place optional) → the Worker derives eligibility from
     * the birthday and returns a creation grant → only then is an
     * email asked for, and the code creates the account from that
     * grant. Signing in (an existing account) is email + code, no
     * creation steps. The pass and the grant live in this closure's
     * memory only — never in page storage. */
    var signup = { grant: null, agePass: null, email: "" };

    function authCard(inner) {
      root.innerHTML = '<div class="forum-card">' + inner + '</div>' +
        '<div id="f-public"></div>';
      renderPublic(document.getElementById("f-public"));
    }

    function renderSignIn(step, email) {
      if (step === "code") {
        authCard('<h3>Enter your code</h3>' +
          '<form class="forum-form" id="f-verify">' +
          '<label>Six-digit code from your email<input id="f-code" inputmode="numeric" autocomplete="one-time-code" required></label>' +
          '<button type="submit">Sign in</button> <button type="button" id="f-back">Start over</button>' +
          '<p class="tiny forum-note" aria-live="polite"></p></form>');
        document.getElementById("f-back").addEventListener("click", function () { signup = { grant: null, agePass: null, email: "" }; renderSignIn("email"); });
        document.getElementById("f-verify").addEventListener("submit", function (ev) {
          ev.preventDefault();
          call("/forum/auth/verify", { method: "POST", body: {
            email: email, code: document.getElementById("f-code").value.trim()
          } }).then(function (r) {
            if (r.data && r.data.signed_in) { signup = { grant: null, agePass: null, email: "" }; boot(); }
            else note((r.data && r.data.error) || "That code did not work.");
          }).catch(function () { note("The sign-in service could not be reached."); });
        });
        return;
      }
      authCard('<h3>Sign in to the forum</h3>' +
        '<form class="forum-form" id="f-request">' +
        '<label>Email address<input type="email" id="f-email" autocomplete="email" placeholder="you@example.com" required></label>' +
        '<button type="submit">Email me a sign-in code</button>' +
        '<p class="tiny forum-note" aria-live="polite"></p></form>' +
        '<p class="muted">Handles only — your email is never shown to other members. ' +
        'New here? <a href="#" id="f-create-link">Create your account</a> — it starts with your age group, then a handle and your date of birth.</p>');
      document.getElementById("f-create-link").addEventListener("click", function (ev) { ev.preventDefault(); renderCreate(); });
      document.getElementById("f-request").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var em = document.getElementById("f-email").value.trim().toLowerCase();
        var body = { email: em };
        if (signup.grant) body.signup_grant = signup.grant;
        call("/forum/auth/request-code", { method: "POST", body: body }).then(function (r) {
          if (r.status === 501) { renderNotOpen(); return; }
          if (r.data && r.data.sent) { signup.email = em; renderSignIn("code", em); }
          else note((r.data && r.data.error) || "That email could not be sent a code.");
        }).catch(function () { note("The sign-in service could not be reached."); });
      });
    }

    /* Step one of creation stands alone: the age group, and
     * nothing else — no handle, no birthday, no email is asked
     * until it is answered. */
    function renderCreate() {
      authCard('<h3>Create your account</h3>' +
        '<p class="muted">One account for the forum and your saved readings. It starts with ' +
        'one question — your age group. Nothing else is asked until this is answered, and ' +
        'an under-13 answer is refused on the spot: nothing is kept from it.</p>' +
        '<form class="forum-form" id="f-age">' +
        '<label><input type="radio" name="f-ageband" value="under13"> Under 13</label>' +
        '<label><input type="radio" name="f-ageband" value="minor"> 13–17</label>' +
        '<label><input type="radio" name="f-ageband" value="adult"> 18 or older</label>' +
        '<button type="submit">Continue</button> <button type="button" id="f-have">I already have an account</button>' +
        '<p class="tiny forum-note" aria-live="polite"></p></form>');
      document.getElementById("f-have").addEventListener("click", function () { renderSignIn("email"); });
      document.getElementById("f-age").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var picked = document.querySelector('input[name="f-ageband"]:checked');
        if (!picked) { note("Choose your age group to continue."); return; }
        call("/forum/auth/age-step", { method: "POST", body: { age_band: picked.value } }).then(function (r) {
          if (r.status === 501) { renderNotOpen(); return; }
          if (r.data && r.data.ok && r.data.age_pass) {
            signup.agePass = r.data.age_pass;
            renderCreateProfile();
          } else note((r.data && r.data.error) || "That step could not be completed.");
        }).catch(function () { note("The sign-in service could not be reached."); });
      });
    }

    /* Step two: the profile — handle and birthday, with the
     * optional chart details. The birthday is labeled for what it
     * is: a declaration the account's age rules rely on. */
    function renderCreateProfile() {
      authCard('<h3>Create your account</h3>' +
        '<p class="muted">Now a handle and your date of birth. Your birthday sets the age ' +
        'rules on the account (accounts are 13+; private messages run inside age groups — ' +
        '13–17 with 13–17, 18+ with 18+, and never across) and never changes afterwards. ' +
        'It is a declaration we rely on to set those rules — we do not check it against ' +
        'ID — and it is never shown to other members and never used to profile or target ' +
        'you. Birth time and birthplace are optional — they power your chart features, ' +
        'and you can add or change them later.</p>' +
        '<form class="forum-form" id="f-create">' +
        '<label>Handle<input id="f-handle" maxlength="20" placeholder="e.g. north_reader" required></label>' +
        '<label>Date of birth<input type="date" id="f-dob" required></label>' +
        '<label>Birth time (optional)<input type="time" id="f-btime"></label>' +
        '<label>Birthplace (optional)<input type="text" id="f-bplace" maxlength="80" placeholder="City, region"></label>' +
        '<p class="tiny" id="f-bplace-note" aria-live="polite"></p>' +
        '<button type="submit">Continue to email</button> <button type="button" id="f-have">I already have an account</button>' +
        '<p class="tiny forum-note" aria-live="polite"></p></form>');
      wireBirthplace("f-bplace", "f-bplace-note");
      document.getElementById("f-have").addEventListener("click", function () { renderSignIn("email"); });
      document.getElementById("f-create").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var hv = validateHandle(document.getElementById("f-handle").value);
        if (!hv.ok) { note(hv.error); return; }
        var body = {
          age_pass: signup.agePass,
          handle: hv.handle,
          dob: document.getElementById("f-dob").value,
          birth_time: document.getElementById("f-btime").value || undefined,
          birth_place: birthplaceValue("f-bplace") || undefined
        };
        call("/forum/auth/signup-profile", { method: "POST", body: body }).then(function (r) {
          if (r.status === 501) { renderNotOpen(); return; }
          if (r.data && r.data.ok && r.data.grant) {
            signup.grant = r.data.grant;
            signup.agePass = null;
            renderSignIn("email");
            note("Now the email your sign-in code should go to.");
          } else if (r.data && /start with the age step|13 and older/.test(r.data.error || "")) {
            /* The age pass is spent (consumed by the server on an
               under-13 refusal, or expired) and the profile step
               cannot stand without a fresh one. The old page left
               the visitor on this form with the server saying
               "start with the age step" and no way back to it but
               a reload (Perplexity's phone test, Jan 1, 2027).
               Return to the age step in place and say why. */
            signup.agePass = null;
            renderCreate();
            note((r.data.error || "") + " The age step is open again — choose your age group, then re-enter your details.");
          } else note((r.data && r.data.error) || "That step could not be completed.");
        }).catch(function () { note("The sign-in service could not be reached."); });
      });
    }

    /* The public, signed-out view: the rooms are readable by anyone
     * (knowledge is open); the actions all live behind sign-in. */
    function renderPublic(host) {
      if (!host) return;
      call("/forum/rooms").then(function (r) {
        var rooms = (r.data && r.data.rooms) || [];
        if (!rooms.length) { host.innerHTML = ""; return; }
        host.innerHTML = '<div class="forum-tabs" role="group" aria-label="Rooms">' +
          rooms.map(function (room, i) {
            return '<button type="button" data-proom="' + esc(room.slug) + '"' +
              (i === 0 ? ' aria-pressed="true"' : "") + ">" + esc(room.name) + " (" + room.thread_count + ")</button>";
          }).join("") + '</div><div id="f-pubmain"></div>';
        host.querySelectorAll("[data-proom]").forEach(function (b) {
          b.addEventListener("click", function () {
            host.querySelectorAll("[data-proom]").forEach(function (x) { x.removeAttribute("aria-pressed"); });
            b.setAttribute("aria-pressed", "true");
            publicThreads(host, b.getAttribute("data-proom"));
          });
        });
        publicThreads(host, rooms[0].slug);
      }).catch(function () { host.innerHTML = ""; });
    }
    function publicThreads(host, slug) {
      var main = host.querySelector("#f-pubmain");
      if (!main) return;
      call("/forum/rooms/" + slug + "/threads").then(function (r) {
        var threads = (r.data && r.data.threads) || [];
        main.innerHTML = (threads.length ? threads.map(function (t) {
          return '<article class="forum-card"><h3><a href="#" data-pthread="' + t.id + '">' + esc(t.title) + "</a></h3>" +
            '<p class="muted">by @' + esc(t.author) + " · " + t.replies + " replies · " + t.likes + " likes" +
            (t.tag ? " · " + esc(t.tag) : "") + "</p></article>";
        }).join("") : '<p class="muted">No threads in this room yet.</p>') +
          '<p class="muted">Reading is open to everyone. To post, react, save, follow or message, sign in above.</p>';
        main.querySelectorAll("[data-pthread]").forEach(function (a) {
          a.addEventListener("click", function (ev) {
            ev.preventDefault();
            publicThread(host, Number(a.getAttribute("data-pthread")), slug);
          });
        });
      });
    }
    function publicThread(host, id, slug) {
      var main = host.querySelector("#f-pubmain");
      if (!main) return;
      call("/forum/threads/" + id).then(function (r) {
        if (r.status !== 200) { publicThreads(host, slug); return; }
        var t = r.data.thread;
        main.innerHTML = '<p><button type="button" id="f-pubback">← Back to the room</button></p>' +
          '<article class="forum-card"><h3>' + esc(t.title) + "</h3>" +
          '<p class="muted">in ' + esc(t.room_name) + " · by @" + esc(t.author) + "</p></article>" +
          r.data.posts.map(function (p) {
            return '<article class="forum-card"><p class="muted">@' + esc(p.author) + " · " +
              esc(new Date(p.created_at).toLocaleString()) + "</p><p>" + esc(p.body) + "</p></article>";
          }).join("") +
          '<p class="muted">Reading is open to everyone. To join in, sign in above.</p>';
        document.getElementById("f-pubback").addEventListener("click", function () { publicThreads(host, slug); });
      });
    }

    function reactionButtons(targetType, targetId, counts, mine) {
      return REACTION_KINDS.map(function (kind) {
        var n = counts && counts[kind] ? counts[kind] : 0;
        var active = mine && mine.indexOf(kind) >= 0;
        return '<button type="button" data-react="' + kind + '" data-tt="' + targetType + '" data-tid="' + targetId + '"' +
          (active ? ' class="active"' : "") + ">" + esc(kind) + (n ? " · " + n : "") + "</button>";
      }).join(" ");
    }

    function renderDaily() {
      call("/forum/daily-question").then(function (r) {
        var box = document.getElementById("f-daily");
        if (!box) return;
        if (!r.data || !r.data.question) { box.innerHTML = ""; return; }
        var q = r.data.question, counts = r.data.counts || {}, mine = r.data.mine;
        box.innerHTML = "<h3>Today's question</h3><p>" + esc(q.question) + "</p><p>" +
          q.choices.map(function (c) {
            return '<button type="button" class="dq-choice" data-choice="' + esc(c) + '"' +
              (mine === c ? ' aria-pressed="true"' : "") + ">" + esc(c) + " · " + (counts[c] || 0) + "</button>";
          }).join(" ") + "</p>";
        box.querySelectorAll("[data-choice]").forEach(function (b) {
          b.addEventListener("click", function () {
            call("/forum/daily-question/answer", { method: "POST", body: { choice: b.getAttribute("data-choice") } })
              .then(renderDaily);
          });
        });
      });
    }

    function renderThreads() {
      var main = document.getElementById("f-main");
      call("/forum/rooms/" + state.room + "/threads").then(function (r) {
        var threads = (r.data && r.data.threads) || [];
        main.innerHTML = (threads.length ? threads.map(function (t) {
          return '<article class="forum-card"><h3><a href="#" data-thread="' + t.id + '">' + esc(t.title) + "</a></h3>" +
            '<p class="muted">by <a href="#" data-profile="' + esc(t.author) + '">@' + esc(t.author) + "</a> · " +
            t.replies + " replies · " + t.likes + " likes" + (t.tag ? " · " + esc(t.tag) : "") + "</p></article>";
        }).join("") : '<p class="muted">No threads in this room yet. Start the first one below.</p>') +
          '<form class="forum-form" id="f-newthread"><h3>Start a thread</h3>' +
          '<label>Title<input id="f-title" maxlength="120" required></label>' +
          '<label>Your post<textarea id="f-body" rows="4" maxlength="4000" required></textarea></label>' +
          '<label>Tag <select id="f-tag"><option value="">none</option><option value="masters-methods">masters-methods</option></select></label>' +
          '<button type="submit">Post thread</button><p class="tiny forum-note" aria-live="polite"></p></form>';
        main.querySelectorAll("[data-thread]").forEach(function (a) {
          a.addEventListener("click", function (ev) { ev.preventDefault(); state.threadId = Number(a.getAttribute("data-thread")); renderThread(); });
        });
        bindProfiles(main);
        document.getElementById("f-newthread").addEventListener("submit", function (ev) {
          ev.preventDefault();
          var v = validateThread(document.getElementById("f-title").value, document.getElementById("f-body").value);
          if (!v.ok) { note(v.error); return; }
          call("/forum/threads", { method: "POST", body: { room: state.room, title: v.title, body: v.body, tag: document.getElementById("f-tag").value || undefined } })
            .then(function (r2) {
              if (r2.data && r2.data.created) { state.threadId = r2.data.id; renderThread(); }
              else note((r2.data && r2.data.error) || "That thread could not be posted.");
            });
        });
      });
    }

    function renderThread() {
      var main = document.getElementById("f-main");
      call("/forum/threads/" + state.threadId).then(function (r) {
        if (r.status !== 200) { state.threadId = null; renderThreads(); return; }
        var t = r.data.thread;
        main.innerHTML = '<p><button type="button" id="f-backroom">← Back to the room</button></p>' +
          '<article class="forum-card"><h3>' + esc(t.title) + "</h3>" +
          '<p class="muted">in ' + esc(t.room_name) + ' · by <a href="#" data-profile="' + esc(t.author) + '">@' + esc(t.author) + "</a></p>" +
          '<p class="forum-actions">' + reactionButtons("thread", t.id, t.reactions, t.mine) +
          ' <button type="button" data-save="thread" data-tid="' + t.id + '">save</button>' +
          ' <button type="button" data-report="thread" data-tid="' + t.id + '">report</button></p></article>' +
          r.data.posts.map(function (p) {
            return '<article class="forum-card"><p class="muted"><a href="#" data-profile="' + esc(p.author) + '">@' + esc(p.author) + "</a> · " +
              esc(new Date(p.created_at).toLocaleString()) + "</p><p>" + esc(p.body) + "</p>" +
              '<p class="forum-actions">' + reactionButtons("post", p.id, p.reactions, p.mine) +
              ' <button type="button" data-save="post" data-tid="' + p.id + '">save</button>' +
              ' <button type="button" data-report="post" data-tid="' + p.id + '">report</button>' +
              (p.author_id === me.id ? ' <button type="button" data-delpost="' + p.id + '">delete</button>' : "") + "</p></article>";
          }).join("") +
          '<form class="forum-form" id="f-reply"><label>Reply<textarea id="f-replybody" rows="3" maxlength="4000" required></textarea></label>' +
          '<button type="submit">Post reply</button><p class="tiny forum-note" aria-live="polite"></p></form>';
        document.getElementById("f-backroom").addEventListener("click", function () { state.threadId = null; renderThreads(); });
        bindProfiles(main); bindActions(main, renderThread);
        document.getElementById("f-reply").addEventListener("submit", function (ev) {
          ev.preventDefault();
          call("/forum/threads/" + state.threadId + "/replies", { method: "POST", body: { body: document.getElementById("f-replybody").value } })
            .then(function (r2) {
              if (r2.data && r2.data.posted) renderThread();
              else note((r2.data && r2.data.error) || "That reply could not be posted.");
            });
        });
      });
    }

    function bindProfiles(scope) {
      scope.querySelectorAll("[data-profile]").forEach(function (a) {
        a.addEventListener("click", function (ev) { ev.preventDefault(); renderProfile(a.getAttribute("data-profile")); });
      });
    }
    function bindActions(scope, rerender) {
      scope.querySelectorAll("[data-react]").forEach(function (b) {
        b.addEventListener("click", function () {
          call("/forum/react", { method: "POST", body: { target_type: b.getAttribute("data-tt"), target_id: Number(b.getAttribute("data-tid")), kind: b.getAttribute("data-react") } }).then(rerender);
        });
      });
      scope.querySelectorAll("[data-save]").forEach(function (b) {
        b.addEventListener("click", function () {
          call("/forum/save", { method: "POST", body: { target_type: b.getAttribute("data-save"), target_id: Number(b.getAttribute("data-tid")) } })
            .then(function (r) { b.textContent = r.data && r.data.saved ? "saved" : "save"; });
        });
      });
      scope.querySelectorAll("[data-report]").forEach(function (b) {
        b.addEventListener("click", function () {
          var reason = global.prompt("What should the moderators look at? (optional)") || "";
          call("/forum/report", { method: "POST", body: { target_type: b.getAttribute("data-report"), target_id: Number(b.getAttribute("data-tid")), reason: reason } })
            .then(function () { global.alert("Reported. The moderation queue has it."); });
        });
      });
      scope.querySelectorAll("[data-delpost]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!global.confirm("Delete this post? It leaves view at once.")) return;
          call("/forum/posts/" + b.getAttribute("data-delpost"), { method: "DELETE" }).then(rerender);
        });
      });
    }

    function renderProfile(handle) {
      var main = document.getElementById("f-main");
      call("/forum/members/" + encodeURIComponent(handle)).then(function (r) {
        if (r.status !== 200) { main.innerHTML = '<p class="muted">No such member.</p>'; return; }
        var m = r.data.member, c = r.data.counts;
        main.innerHTML = '<article class="forum-card"><h3>@' + esc(m.handle) + "</h3>" +
          '<p class="muted">member since ' + esc(String(m.created_at).slice(0, 10)) + " · " + c.threads + " threads · " +
          c.posts + " posts · " + c.followers + " followers · following " + c.following + "</p>" +
          (r.data.is_you ? '<p class="muted">This is you.</p>' :
            '<p class="forum-actions"><button type="button" id="f-follow">' + (r.data.you_follow ? "unfollow" : "follow") + "</button> " +
            '<button type="button" id="f-msg">message</button> ' +
            '<button type="button" id="f-block">block</button> ' +
            '<button type="button" id="f-reportmember">report</button></p>') +
          '<p><button type="button" id="f-backroom2">← Back</button></p></article>';
        document.getElementById("f-backroom2").addEventListener("click", function () { setView("rooms"); });
        if (r.data.is_you) return;
        document.getElementById("f-follow").addEventListener("click", function () {
          call("/forum/follow", { method: "POST", body: { handle: handle } }).then(function () { renderProfile(handle); });
        });
        document.getElementById("f-block").addEventListener("click", function () {
          call("/forum/block", { method: "POST", body: { handle: handle } })
            .then(function (r2) { global.alert(r2.data && r2.data.blocked ? "Blocked. Follows are severed and messages closed." : "Unblocked."); });
        });
        document.getElementById("f-reportmember").addEventListener("click", function () {
          var reason = global.prompt("What should the moderators look at? (optional)") || "";
          call("/forum/report", { method: "POST", body: { target_type: "member", target_id: m.id, reason: reason } })
            .then(function () { global.alert("Reported. The moderation queue has it."); });
        });
        document.getElementById("f-msg").addEventListener("click", function () {
          var msgNote = global.prompt("A short note with your message request (optional)") || "";
          call("/forum/pm/request", { method: "POST", body: { handle: handle, note: msgNote } }).then(function (r2) {
            if (r2.data && r2.data.requested) global.alert("Request sent. If they accept, a message thread opens under Messages.");
            else global.alert((r2.data && r2.data.error) || "That request could not be sent.");
          });
        });
      });
    }

    function renderSaves() {
      var main = document.getElementById("f-main");
      call("/forum/saves").then(function (r) {
        var saves = (r.data && r.data.saves) || [];
        main.innerHTML = "<h3>Your saves</h3><p class=\"muted\">Only you can see this list.</p>" +
          (saves.length ? saves.map(function (s) {
            return '<article class="forum-card"><p>' + esc(s.target_type) + " · " + esc(s.label || "") + "</p></article>";
          }).join("") : '<p class="muted">Nothing saved yet.</p>');
      });
    }

    function renderPeople() {
      var main = document.getElementById("f-main");
      call("/forum/follows").then(function (r) {
        var d = r.data || { following: [], followers: [] };
        function list(title, handles) {
          return "<h3>" + title + "</h3>" + (handles.length ? handles.map(function (h) {
            return '<p><a href="#" data-profile="' + esc(h) + '">@' + esc(h) + "</a></p>";
          }).join("") : '<p class="muted">Nobody yet.</p>');
        }
        main.innerHTML = list("You follow", d.following) + list("Your followers", d.followers);
        bindProfiles(main);
      });
    }

    function renderMessages() {
      var main = document.getElementById("f-main");
      if (!me.pm_enabled) {
        var band = me.profile ? me.profile.age_status : "unknown";
        var rules = 'Requests are opt-in, blocking and reporting are always available, ' +
          'and a moderator can read a message only when it has been reported.';
        if (band === "unknown") {
          main.innerHTML = '<div class="forum-card"><h3>Messages need your birthday</h3>' +
            '<p class="muted">Private messages run inside age groups — members 13–17 message ' +
            'each other, adults message adults, and no messages cross between the groups. Your ' +
            'account has no date of birth on it yet, so your group can\'t be verified. Set it ' +
            'once on <a href="account.html">your account page</a>. ' + rules + '</p>' +
            '<p class="muted">Messages themselves are not open yet: they open when the ' +
            'messages rollout passes its checks.</p></div>';
          return;
        }
        /* The messages ROLLOUT IS HELD (the standing hold on
           invitations and private messages until the rollout's
           checks pass — a real sign-in test on a phone among
           them). The old card offered an "Enable messages" button
           that really enabled them, while the page above said
           messages were not open yet (Perplexity's phone test,
           Jan 1, 2027). The button now enables nothing — it is
           shown disabled with the true state — and the server
           refuses the enable call itself while the hold stands
           (forum.js, PM_ROLLOUT_HELD), so no client can switch
           messages on early. */
        main.innerHTML = '<div class="forum-card"><h3>' +
          (band === "adult" ? "Messages — adults with adults" : "Messages — your age group") + '</h3>' +
          '<p class="muted">Private messages run inside age groups: members 13–17 message each ' +
          'other, adults (18+) message adults, and no messages cross between the groups. ' +
          'Your account\'s birthday puts you in the ' + (band === "adult" ? "adult" : "13–17") +
          ' group. ' + rules + '</p>' +
          '<p class="muted">Messages open when the rollout passes its checks — they are ' +
          'not open yet, so there is nothing to enable today.</p>' +
          '<button type="button" disabled aria-disabled="true">Messages — not open yet</button></div>';
        return;
      }
      Promise.all([call("/forum/pm/requests"), call("/forum/pm/threads")]).then(function (rs) {
        var reqs = rs[0].data || { incoming: [], outgoing: [] };
        var threads = (rs[1].data && rs[1].data.threads) || [];
        main.innerHTML = "<h3>Message requests</h3>" +
          (reqs.incoming.length ? reqs.incoming.map(function (q) {
            return '<article class="forum-card"><p><a href="#" data-profile="' + esc(q.from_handle) + '">@' + esc(q.from_handle) + "</a> would like to message you." +
              (q.note ? "<br>" + esc(q.note) : "") + '</p><p class="forum-actions">' +
              '<button type="button" data-accept="' + q.id + '">accept</button> <button type="button" data-decline="' + q.id + '">decline</button></p></article>';
          }).join("") : '<p class="muted">No waiting requests.</p>') +
          "<h3>Your messages</h3>" +
          (threads.length ? threads.map(function (t) {
            return '<article class="forum-card"><p><a href="#" data-pmthread="' + t.id + '">@' + esc(t.other_handle) + "</a></p>" +
              '<p class="muted">' + esc(t.last_body || "No messages yet") + "</p></article>";
          }).join("") : '<p class="muted">No message threads yet. Visit a member\u2019s profile and choose “message”.</p>');
        bindProfiles(main);
        main.querySelectorAll("[data-accept]").forEach(function (b) {
          b.addEventListener("click", function () {
            call("/forum/pm/requests/" + b.getAttribute("data-accept") + "/respond", { method: "POST", body: { accept: true } }).then(renderMessages);
          });
        });
        main.querySelectorAll("[data-decline]").forEach(function (b) {
          b.addEventListener("click", function () {
            call("/forum/pm/requests/" + b.getAttribute("data-decline") + "/respond", { method: "POST", body: { accept: false } }).then(renderMessages);
          });
        });
        main.querySelectorAll("[data-pmthread]").forEach(function (a) {
          a.addEventListener("click", function (ev) { ev.preventDefault(); renderConversation(Number(a.getAttribute("data-pmthread"))); });
        });
      });
    }

    function renderConversation(threadId) {
      var main = document.getElementById("f-main");
      call("/forum/pm/threads/" + threadId).then(function (r) {
        if (r.status !== 200) { renderMessages(); return; }
        main.innerHTML = '<p><button type="button" id="f-backmsg">← Back to messages</button></p>' +
          r.data.messages.map(function (m) {
            return '<article class="forum-card"><p class="muted">@' + esc(m.sender) + " · " + esc(new Date(m.created_at).toLocaleString()) + "</p>" +
              "<p>" + esc(m.body) + "</p>" +
              '<p class="forum-actions"><button type="button" data-reportmsg="' + m.id + '">report this message</button></p></article>';
          }).join("") +
          '<form class="forum-form" id="f-send"><label>Message<textarea id="f-sendbody" rows="3" maxlength="2000" required></textarea></label>' +
          '<button type="submit">Send</button><p class="tiny forum-note" aria-live="polite"></p></form>';
        document.getElementById("f-backmsg").addEventListener("click", renderMessages);
        main.querySelectorAll("[data-reportmsg]").forEach(function (b) {
          b.addEventListener("click", function () {
            var reason = global.prompt("What should the moderators look at? (optional)") || "";
            call("/forum/report", { method: "POST", body: { target_type: "pm_message", target_id: Number(b.getAttribute("data-reportmsg")), reason: reason } })
              .then(function () { global.alert("Reported. A moderator can now read that one message."); });
          });
        });
        document.getElementById("f-send").addEventListener("submit", function (ev) {
          ev.preventDefault();
          var v = validateMessage(document.getElementById("f-sendbody").value);
          if (!v.ok) { note(v.error); return; }
          call("/forum/pm/threads/" + threadId + "/messages", { method: "POST", body: { body: v.text } }).then(function (r2) {
            if (r2.data && r2.data.sent) renderConversation(threadId);
            else note((r2.data && r2.data.error) || "That message could not be sent.");
          });
        });
      });
    }

    function setView(view) {
      state.view = view; state.threadId = null;
      root.querySelectorAll("[data-view]").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-view") === view ? "true" : "false");
      });
      var tabs = document.getElementById("f-roomtabs");
      if (tabs) tabs.style.display = view === "rooms" ? "" : "none";
      if (view === "rooms") renderThreads();
      else if (view === "saves") renderSaves();
      else if (view === "people") renderPeople();
      else if (view === "messages") renderMessages();
    }

    function renderApp() {
      root.innerHTML =
        '<div class="forum-card"><p>Signed in as <b>@' + esc(me.handle) + '</b> · ' +
        '<button type="button" id="f-signout">sign out</button> ' +
        '<button type="button" id="f-delacct">delete my account</button></p></div>' +
        '<div class="forum-card" id="f-daily"></div>' +
        '<div class="forum-views" role="group" aria-label="Forum views">' +
        '<button type="button" data-view="rooms" aria-pressed="true">Rooms</button>' +
        '<button type="button" data-view="saves">Saves</button>' +
        '<button type="button" data-view="people">People</button>' +
        '<button type="button" data-view="messages">Messages</button></div>' +
        '<div class="forum-tabs" id="f-roomtabs" role="group" aria-label="Rooms"></div>' +
        '<div id="f-main"></div>';
      document.getElementById("f-signout").addEventListener("click", function () {
        call("/forum/auth/sign-out", { method: "POST", body: {} }).then(function () { me = null; boot(); });
      });
      document.getElementById("f-delacct").addEventListener("click", function () {
        if (!global.confirm("Delete your account? Your personal data — email, birthday, birth details and saved readings — is purged; your posts stay under an anonymized handle.")) return;
        call("/forum/me/delete", { method: "POST", body: { confirm: true } }).then(function () { me = null; boot(); });
      });
      root.querySelectorAll("[data-view]").forEach(function (b) {
        b.addEventListener("click", function () { setView(b.getAttribute("data-view")); });
      });
      call("/forum/rooms").then(function (r) {
        var tabs = document.getElementById("f-roomtabs");
        tabs.innerHTML = ((r.data && r.data.rooms) || []).map(function (room) {
          return '<button type="button" data-room="' + esc(room.slug) + '"' +
            (room.slug === state.room ? ' aria-pressed="true"' : "") + ">" + esc(room.name) + " (" + room.thread_count + ")</button>";
        }).join("");
        tabs.querySelectorAll("[data-room]").forEach(function (b) {
          b.addEventListener("click", function () {
            state.room = b.getAttribute("data-room");
            tabs.querySelectorAll("[data-room]").forEach(function (x) { x.removeAttribute("aria-pressed"); });
            b.setAttribute("aria-pressed", "true");
            state.threadId = null; renderThreads();
          });
        });
      });
      renderDaily();
      renderThreads();
    }

    function boot() {
      /* The boot check is a plain GET status call: it creates
       * nothing, sends nothing, and touches no rate limit — it only
       * asks whether the cookie session is live and whether the
       * forum store exists at all (501 → not open yet). */
      call("/forum/auth/status").then(function (r) {
        if (r.status === 501) { renderNotOpen(); return; }
        if (r.status === 200 && r.data.signed_in && r.data.member) {
          me = { id: r.data.member.id, handle: r.data.member.handle, pm_enabled: r.data.pm_enabled, profile: r.data.profile };
          renderApp();
        } else renderSignIn("email");
      }).catch(renderError);
    }
    boot();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
