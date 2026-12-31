/* circle.js — the Inner Circle page: the join list (via the Worker's
 * /subscribe) and the members' commons forum (via the Worker's /forum
 * routes, FORUM-BUILD.md). Sign-in is by emailed code; members are
 * handles, never real names. Session token rides in localStorage and
 * an Authorization header — the Worker sits on its own origin, so its
 * HttpOnly cookie cannot travel with page fetches; the token is the
 * page's key and signing out destroys it server-side.
 * Honesty rule (house standard): if the forum store is not configured
 * (501), this page says the forum is not open yet and fakes nothing —
 * no post, reaction, or message is ever shown that the Worker did not
 * confirm. */
(function (global) {
  "use strict";
  var WORKER_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  var TOKEN_KEY = "fate-daily:forum-token:v1";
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

  function init() {
    var root = document.getElementById("forum-root");
    var joinForm = document.getElementById("circle-join");
    if (joinForm) joinForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var status = document.getElementById("circle-join-status");
      var email = document.getElementById("circle-email").value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = "Enter a valid email address."; return; }
      fetch(WORKER_URL + "/subscribe", { method: "POST", body: JSON.stringify({ email: email, sign: "", focus: "inner-circle" }) })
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

    function renderNotOpen() {
      root.innerHTML = '<div class="forum-card"><p><b>The forum is not open yet.</b></p>' +
        "<p class=\"muted\">It is built and rehearsed, and it opens on this page the moment it is switched on. " +
        "Until then nothing can be posted — and this page will never fake a post, a reaction, or a message. " +
        "Join the list above and we will write when it opens.</p></div>";
    }
    function renderError() {
      root.innerHTML = '<div class="forum-card"><p class="muted">The forum could not be reached just now. Nothing was posted or changed.</p></div>';
    }

    function renderSignIn(step, email) {
      if (step === "code") {
        root.innerHTML = '<div class="forum-card"><h3>Enter your code</h3>' +
          '<form class="forum-form" id="f-verify">' +
          '<label>Six-digit code from your email<input id="f-code" inputmode="numeric" autocomplete="one-time-code" required></label>' +
          '<label>Handle (first sign-in only)<input id="f-handle" maxlength="20" placeholder="e.g. north_reader"></label>' +
          '<label><input type="checkbox" id="f-age"> I confirm I am 13 or older (required to create an account)</label>' +
          '<button type="submit">Sign in</button> <button type="button" id="f-back">Use a different email</button>' +
          '<p class="tiny forum-note" aria-live="polite"></p></form></div>';
        document.getElementById("f-back").addEventListener("click", function () { renderSignIn("email"); });
        document.getElementById("f-verify").addEventListener("submit", function (ev) {
          ev.preventDefault();
          call("/forum/auth/verify", { method: "POST", body: {
            email: email, code: document.getElementById("f-code").value.trim(),
            handle: document.getElementById("f-handle").value.trim(),
            thirteen_plus: document.getElementById("f-age").checked
          } }).then(function (r) {
            if (r.data && r.data.signed_in) { setToken(r.data.token); boot(); }
            else note((r.data && r.data.error) || "That code did not work.");
          }).catch(function () { note("The sign-in service could not be reached."); });
        });
        return;
      }
      root.innerHTML = '<div class="forum-card"><h3>Sign in to the forum</h3>' +
        '<form class="forum-form" id="f-request">' +
        '<label>Email address<input type="email" id="f-email" autocomplete="email" placeholder="you@example.com" required></label>' +
        '<button type="submit">Email me a sign-in code</button>' +
        '<p class="tiny forum-note" aria-live="polite"></p></form>' +
        '<p class="muted">Handles only — your email is never shown to other members.</p></div>';
      document.getElementById("f-request").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var em = document.getElementById("f-email").value.trim().toLowerCase();
        call("/forum/auth/request-code", { method: "POST", body: { email: em } }).then(function (r) {
          if (r.status === 501) { renderNotOpen(); return; }
          if (r.data && r.data.sent) renderSignIn("code", em);
          else note((r.data && r.data.error) || "That email could not be sent a code.");
        }).catch(function () { note("The sign-in service could not be reached."); });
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
      if (!me.pm_adult) {
        main.innerHTML = '<div class="forum-card"><h3>Messages are adults-only</h3>' +
          '<p class="muted">Private messages open to members 18 and older. Requests are opt-in, blocking and reporting always available, ' +
          'and a moderator can read a message only when it has been reported.</p>' +
          '<label><input type="checkbox" id="f-adult"> I confirm I am 18 or older</label> ' +
          '<button type="button" id="f-attest">Enable messages</button><p class="tiny forum-note" aria-live="polite"></p></div>';
        document.getElementById("f-attest").addEventListener("click", function () {
          if (!document.getElementById("f-adult").checked) { note("Confirm only if it is true of you."); return; }
          call("/forum/pm/attest", { method: "POST", body: { adult: true } }).then(function (r) {
            if (r.data && r.data.pm_enabled) { me.pm_adult = true; renderMessages(); }
            else note("Messages could not be enabled.");
          });
        });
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
        call("/forum/auth/sign-out", { method: "POST", body: {} }).then(function () { setToken(null); me = null; renderSignIn("email"); });
      });
      document.getElementById("f-delacct").addEventListener("click", function () {
        if (!global.confirm("Delete your account? Your personal data is purged; your posts stay under an anonymized handle.")) return;
        call("/forum/me/delete", { method: "POST", body: { confirm: true } }).then(function () { setToken(null); me = null; renderSignIn("email"); });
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
      if (!token()) { renderSignIn("email"); return; }
      call("/forum/me").then(function (r) {
        if (r.status === 501) { renderNotOpen(); return; }
        if (r.status === 200 && r.data.member) {
          me = { id: r.data.member.id, handle: r.data.member.handle, pm_adult: r.data.pm_adult };
          renderApp();
        } else { setToken(null); renderSignIn("email"); }
      }).catch(renderError);
    }
    /* A visitor with no token might still be pre-open: probe the forum
     * before showing sign-in, so the page never invites codes it
     * cannot send. */
    if (!token()) {
      call("/forum/auth/request-code", { method: "POST", body: { email: "probe@invalid" } }).then(function (r) {
        if (r.status === 501) renderNotOpen();
        else renderSignIn("email");
      }).catch(renderError);
    } else boot();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
