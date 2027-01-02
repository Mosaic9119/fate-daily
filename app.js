// Fate Daily — dynamic MVP logic. Entertainment only; paid checkout via the verify Worker (paid.js).
(function () {
  "use strict";

  var SITE_URL = "fatedaily.app";

  /* ---------- Data ---------- */
  var ZODIAC = [
    { name: "Capricorn", glyph: "♑︎", element: "Earth", from: [12, 22], to: [1, 19], trait: "Ambitious, patient, quietly determined.", blunt: "You call it patience. Sometimes it is fear with a planner." },
    { name: "Aquarius", glyph: "♒︎", element: "Air", from: [1, 20], to: [2, 18], trait: "Original, independent, ahead of the curve.", blunt: "Being different is not a personality. Finishing something is." },
    { name: "Pisces", glyph: "♓︎", element: "Water", from: [2, 19], to: [3, 20], trait: "Intuitive, compassionate, dreamy.", blunt: "Your intuition is loud. Your follow-through is on mute." },
    { name: "Aries", glyph: "♈︎", element: "Fire", from: [3, 21], to: [4, 19], trait: "Bold, energetic, first through the door.", blunt: "You start fires, then act surprised by smoke." },
    { name: "Taurus", glyph: "♉︎", element: "Earth", from: [4, 20], to: [5, 20], trait: "Steady, loyal, devoted to comfort.", blunt: "Comfort is costing you the life you keep describing." },
    { name: "Gemini", glyph: "♊︎", element: "Air", from: [5, 21], to: [6, 20], trait: "Curious, quick-witted, adaptable.", blunt: "Twelve tabs open. Zero decisions made." },
    { name: "Cancer", glyph: "♋︎", element: "Water", from: [6, 21], to: [7, 22], trait: "Protective, intuitive, deeply loyal.", blunt: "You remember everything. Forgive something." },
    { name: "Leo", glyph: "♌︎", element: "Fire", from: [7, 23], to: [8, 22], trait: "Warm, expressive, born to shine.", blunt: "Attention is not the same as being known." },
    { name: "Virgo", glyph: "♍︎", element: "Earth", from: [8, 23], to: [9, 22], trait: "Precise, helpful, quietly brilliant.", blunt: "Perfect is just procrastination in a blazer." },
    { name: "Libra", glyph: "♎︎", element: "Air", from: [9, 23], to: [10, 22], trait: "Diplomatic, aesthetic, harmony-seeking.", blunt: "Keeping the peace is starting a war inside you." },
    { name: "Scorpio", glyph: "♏︎", element: "Water", from: [10, 23], to: [11, 21], trait: "Intense, perceptive, transformative.", blunt: "You test people, then resent the exam." },
    { name: "Sagittarius", glyph: "♐︎", element: "Fire", from: [11, 22], to: [12, 21], trait: "Adventurous, honest, always exploring.", blunt: "Running toward something and running away look identical." }
  ];

  var DAILY_LINES = [
    "You are not behind. You are avoiding the first step.",
    "The text you are drafting does not need a fourth rewrite.",
    "Rest is not a reward for finishing. It is part of the work.",
    "You already know the answer. You want a cheaper one.",
    "Stop auditioning for people who are not hiring.",
    "Your future self is begging you to start ugly.",
    "Not every feeling needs a witness.",
    "You call it a sign. It is a pattern.",
    "The door is not locked. You are standing there politely.",
    "Say the thing plainly. Subtext is exhausting everyone.",
    "You do not need more time. You need fewer tabs.",
    "Somebody's opinion of you is not a prophecy.",
    "Drink water. Then decide. In that order.",
    "You are allowed to outgrow the room you begged to enter.",
    "The apology you owe is shorter than the guilt you carry.",
    "Momentum beats motivation. Move first.",
    "You keep calling it loyalty. Check if it is habit.",
    "Today, be boring on purpose. Watch what heals.",
    "The plan survives contact with reality or it was a fantasy.",
    "You do not have to earn being treated well.",
    "Close the loop or stop reopening it at midnight.",
    "Your energy is a budget. Stop funding drains.",
    "Ask for what you want. Hinting is not a strategy.",
    "It is not too late. It is just no longer early.",
    "Forgiveness is not an invitation back in.",
    "You are the common denominator. That is also the good news.",
    "Make the call. The dread is worse than the call.",
    "Silence is an answer. Believe it the first time.",
    "You cannot heal in the place that keeps billing you.",
    "Small and done beats grand and imagined.",
    "Tonight, leave tomorrow's problem to tomorrow."
  ];

  var MAJOR_BLUNT = {
    "The Fool": "Leap, but look once. Once is enough.",
    "The Magician": "You have the tools. The excuse expired.",
    "The High Priestess": "You know. Stop asking for confirmation.",
    "The Empress": "Receive something without earning it first.",
    "The Emperor": "Build the structure or live in the mess.",
    "The Hierophant": "Learn the rules before you break them.",
    "The Lovers": "Choose like you mean it. Halfway is a choice too.",
    "The Chariot": "Direction first. Speed second.",
    "Strength": "Gentle is not weak. You keep proving it.",
    "The Hermit": "Solitude is medicine. Isolation is the overdose.",
    "Wheel of Fortune": "The wheel turns. Hold on or get moved.",
    "Justice": "Receipts exist. Act accordingly.",
    "The Hanged Man": "Pausing is fine. Hanging forever is not.",
    "Death": "It is over. Let it be over.",
    "Temperance": "Less all-or-nothing. More Tuesday consistency.",
    "The Devil": "Name the chain before you call it comfort.",
    "The Tower": "What falls was already cracked.",
    "The Star": "Hope, but make it a practice.",
    "The Moon": "Not everything unclear is a threat.",
    "The Sun": "Let it be good without bracing.",
    "Judgement": "The old version of you is calling. Answer.",
    "The World": "Finish the thing. Then celebrate like it counts."
  };
  var SUIT_BLUNT = {
    "Wands": "Your fire is real. Aim it or it burns the furniture.",
    "Cups": "Feelings are data, not orders.",
    "Swords": "The truth is sharp. Use it cleanly.",
    "Pentacles": "Small money, steady hands. Build."
  };
  var SUIT_GLYPH = { "Wands": "♣︎", "Cups": "♥︎", "Swords": "♠︎", "Pentacles": "◆︎" };
  var ROMAN = ["0","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI"];

  /* ---------- Helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function parseDateInput(value) {
    var parts = String(value || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN) || !parts[0]) return null;
    return { year: parts[0], month: parts[1], day: parts[2] };
  }
  function zodiacFor(month, day) {
    for (var i = 0; i < ZODIAC.length; i++) {
      var z = ZODIAC[i];
      var afterFrom = month > z.from[0] || (month === z.from[0] && day >= z.from[1]);
      var beforeTo = month < z.to[0] || (month === z.to[0] && day <= z.to[1]);
      var wraps = z.from[0] > z.to[0];
      if (wraps ? (afterFrom || beforeTo) : (afterFrom && beforeTo)) return z;
    }
    return ZODIAC[0];
  }
  function randInt(max) {
    if (window.crypto && window.crypto.getRandomValues) {
      var buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return buf[0] % max;
    }
    return Math.floor(Math.random() * max);
  }
  function drawDistinct(n) {
    var picked = [], used = {};
    while (picked.length < n) {
      var idx = randInt(TAROT_DECK.length);
      if (used[idx]) continue;
      used[idx] = true;
      picked.push({ card: TAROT_DECK[idx], cardIndex: idx, reversed: randInt(2) === 1 });
    }
    return picked;
  }
  function dailyDraw(date) {
    var seed = date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
    var x = seed;
    x = (x * 1103515245 + 12345) % 2147483648;
    var idx = x % TAROT_DECK.length;
    x = (x * 1103515245 + 12345) % 2147483648;
    return { card: TAROT_DECK[idx], reversed: x % 2 === 1 };
  }
  function cardGlyph(card) {
    if (card.arcana === "Major") return ROMAN[card.id] || "✦";
    return SUIT_GLYPH[card.suit] || "✦";
  }
  function glyphClass(card) {
    return card.arcana === "Major" ? "glyph glyph-major" : "glyph glyph-suit";
  }
  /* Astra's illustrated face for a card, layered over the typeset glyph
     face: if the image fails to load it removes itself and the glyph
     face underneath remains (graceful fallback). */
  function cardArtImg(card, cls) {
    if (typeof FateCardArt === "undefined" || !FateCardArt.face) return "";
    var src = FateCardArt.face(card.id);
    if (!src) return "";
    return '<img class="' + cls + '" src="' + src + '" alt="" loading="lazy" onerror="this.remove()">';
  }
  function bluntLine(draw) {
    var base = draw.card.arcana === "Major"
      ? (MAJOR_BLUNT[draw.card.name] || "Pay attention. That is the whole reading.")
      : (SUIT_BLUNT[draw.card.suit] || "Pay attention. That is the whole reading.");
    return draw.reversed ? "Blocked, not broken. " + base : base;
  }
  function cardHtml(draw, heading) {
    var c = draw.card;
    var meaning = draw.reversed ? c.reversed : c.upright;
    return '<div class="reading-card">' +
      '<div class="tarot-face' + (draw.reversed ? " reversed" : "") + '" aria-hidden="true">' +
      cardArtImg(c, "card-art") +
      '<span class="' + glyphClass(c) + '">' + cardGlyph(c) + '</span><span class="face-name">' + escapeHtml(c.name) + "</span></div>" +
      "<div>" +
      (heading ? '<p class="orientation">' + escapeHtml(heading) + "</p>" : "") +
      "<h3>" + escapeHtml(c.name) + "</h3>" +
      '<p class="orientation">' + (draw.reversed ? "Reversed" : "Upright") + " &middot; " + escapeHtml(c.arcana) + " Arcana</p>" +
      '<p class="card-blunt">' + escapeHtml(bluntLine(draw)) + "</p>" +
      "<p>" + escapeHtml(meaning) + "</p>" +
      '<p class="source-line"><span>Doctrine</span> A short plain-words summary of this card ' +
      'drawn from the eight traditions\' doctrines — Etteilla, Lévi, Papus, Waite, Smith, ' +
      'Crowley &amp; Harris, Jodorowsky, Pollack. Each master\'s own reading of the same card, ' +
      'with its work cited, is compared in the Tarot section under “What the traditions say.” ' +
      'Not a quotation from any master.</p>' +
      "</div></div>";
  }

  /* ---------- What the traditions say (free draw, Majors first) ---------- */
  function traditionsHtml(draw) {
    if (typeof FateTraditions === "undefined" || !FateTraditions.linesFor) return "";
    var lines = FateTraditions.linesFor(draw.card, draw.reversed);
    if (!lines) return "";
    var items = lines.map(function (l) {
      return '<li><strong>' + escapeHtml(l.name) + '</strong> <span class="tradition-lens">' +
        escapeHtml(l.lens) + '</span>' +
        (l.work ? '<span class="tradition-work">Method source: ' + escapeHtml(l.work) + '</span>' : "") +
        '<br>' + escapeHtml(l.line) + "</li>";
    }).join("");
    return '<div class="traditions"><h4>What the traditions say</h4>' +
      '<p class="muted">One card, eight traditions — modern readings in each master\'s doctrine, not quotations. Where they agree, and where they split, is the reading.</p>' +
      '<ul class="traditions-list">' + items + "</ul></div>";
  }

  /* ---------- Starfield + parallax ---------- */
  (function starfield() {
    var canvas = $("stars"), ctx = canvas.getContext("2d");
    var stars = [], W = 0, H = 0, scrollY = 0, mouseX = 0, shooting = null;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function resize() {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
      var count = Math.min(220, Math.floor(W * H / 9000));
      stars = [];
      for (var i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * W, y: Math.random() * H,
          r: Math.random() * 1.6 + 0.4, depth: Math.random() * 0.7 + 0.15,
          phase: Math.random() * Math.PI * 2, speed: Math.random() * 0.9 + 0.3,
          gold: Math.random() < 0.18
        });
      }
    }
    function frame(t) {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var tw = 0.45 + 0.55 * Math.abs(Math.sin(s.phase + t * 0.0006 * s.speed));
        var y = ((s.y - scrollY * s.depth * 0.35) % H + H) % H;
        var x = s.x + mouseX * s.depth * 14;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.gold
          ? "rgba(245,196,81," + (0.85 * tw).toFixed(3) + ")"
          : "rgba(232,226,255," + (0.8 * tw).toFixed(3) + ")";
        ctx.fill();
      }
      if (!shooting && Math.random() < 0.0022) {
        shooting = { x: Math.random() * W * 0.7 + W * 0.2, y: Math.random() * H * 0.3, life: 0 };
      }
      if (shooting) {
        shooting.life += 1;
        shooting.x -= 9; shooting.y += 5;
        var grad = ctx.createLinearGradient(shooting.x, shooting.y, shooting.x + 110, shooting.y - 60);
        grad.addColorStop(0, "rgba(255,226,154,.9)");
        grad.addColorStop(1, "rgba(255,226,154,0)");
        ctx.strokeStyle = grad; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(shooting.x, shooting.y);
        ctx.lineTo(shooting.x + 110, shooting.y - 60);
        ctx.stroke();
        if (shooting.life > 55) shooting = null;
      }
      if (!reduced) requestAnimationFrame(frame);
    }
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", function () { scrollY = window.scrollY; }, { passive: true });
    window.addEventListener("pointermove", function (e) {
      mouseX = (e.clientX / Math.max(W, 1) - 0.5) * 2;
    }, { passive: true });
    requestAnimationFrame(frame);
  })();

  /* ---------- Scroll reveals ---------- */
  (function reveals() {
    var els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ---------- Daily card, blunt line, streak ---------- */
  var today = new Date();
  $("daily-date").textContent =
    today.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  var dayIndex = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
  $("daily-line").textContent = DAILY_LINES[((dayIndex % DAILY_LINES.length) + DAILY_LINES.length) % DAILY_LINES.length];
  $("daily-result").innerHTML = cardHtml(dailyDraw(today), "Card of the day");

  /* Ask tab preview: today's card as ONE SMALL ROW (exact-app spec,
     point 7) — a small face, the card's name, the date and the day's
     line; the whole row links to the Today tab, where the full daily
     (streak, tone, show-the-working) lives. */
  var askCard = $("ask-today-card");
  if (askCard) {
    var askDraw = dailyDraw(today), ac = askDraw.card;
    askCard.innerHTML =
      '<span class="tarot-face sm' + (askDraw.reversed ? " reversed" : "") + '" aria-hidden="true">' +
      cardArtImg(ac, "card-art") +
      '<span class="' + glyphClass(ac) + '">' + cardGlyph(ac) + '</span></span>' +
      '<span class="today-row-meta">' +
      '<span class="today-row-name">' + escapeHtml(ac.name) +
      (askDraw.reversed ? " · Reversed" : " · Upright") + "</span>" +
      '<span class="today-row-line">' + escapeHtml($("daily-line").textContent) + "</span>" +
      '<span class="today-row-date">' + escapeHtml($("daily-date").textContent) + "</span>" +
      "</span>";
  }

  /* The streak belongs to the signed-in member alone (streak.js):
     it counts the consecutive America/Chicago days THIS member has
     opened the app, from a record keyed to their handle. Guests see
     no streak and record nothing. The old device-wide counter —
     which showed a signed-out founder a "Day 5 streak" earned by no
     member — is removed on sight and never read: a device total is
     not a person's streak. Deferred to DOMContentLoaded because
     session.js loads after app.js on this page. */
  (function streak() {
    function init() {
      try { localStorage.removeItem("fateDailyStreak"); } catch (e) {}
      var el = $("streak");
      if (!el || typeof FateStreak === "undefined" || typeof FateSession === "undefined" || !FateSession.onReady) return;
      FateSession.onReady(function (sess) {
        try {
          if (!sess || !sess.signedIn || !sess.member) return;
          var key = FateStreak.keyFor(sess.member.handle);
          if (!key) return;
          var todayKey = FateStreak.dayKey(new Date());
          var yKey = FateStreak.previousDayKey(todayKey);
          var data = null;
          try { data = JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { data = null; }
          var next = FateStreak.advance(data, todayKey, yKey);
          try { localStorage.setItem(key, JSON.stringify(next)); } catch (e) {}
          el.textContent = FateStreak.labelFor(next.count);
          el.hidden = false;
        } catch (e) { /* the streak is optional; it never breaks Today */ }
      });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  })();

  /* ---------- Pick a pile + share card ---------- */
  var pileRow = $("pile-row"), pileStatus = $("pile-status"), shuffleBtn = $("shuffle-btn");
  var piles = [], pilesReady = false, pilePicked = false, lastDraw = null;
  var PILE_NAMES = ["Left pile", "Middle pile", "Right pile"];

  function renderPiles() {
    pileRow.innerHTML = "";
    piles.forEach(function (draw, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pile";
      btn.disabled = true;
      btn.setAttribute("aria-label", PILE_NAMES[i] + ", face down");
      btn.innerHTML =
        '<span class="pile-inner">' +
        '<span class="side back"><span class="pile-label">' + PILE_NAMES[i] + "</span></span>" +
        '<span class="side front' + (draw.reversed ? " is-reversed" : "") + '">' + cardArtImg(draw.card, "card-art") +
        '<span class="' + glyphClass(draw.card) + '">' + cardGlyph(draw.card) + "</span>" +
        '<span class="front-name">' + escapeHtml(draw.card.name) + "</span>" +
        '<span class="front-orient">' + (draw.reversed ? "Reversed" : "Upright") + "</span></span>" +
        "</span>";
      btn.addEventListener("click", function () { pickPile(i); });
      pileRow.appendChild(btn);
    });
  }
  function shufflePiles() {
    pilesReady = false; pilePicked = false; lastDraw = null;
    $("pull-result").innerHTML = "";
    $("share-wrap").hidden = true;
    piles = drawDistinct(3);
    renderPiles();
    shuffleBtn.disabled = true;
    shuffleBtn.textContent = "Shuffling…";
    pileStatus.textContent = "Shuffling the full 78-card deck…";
    var els = pileRow.querySelectorAll(".pile");
    els.forEach(function (el) { el.classList.add("shuffling"); });
    setTimeout(function () {
      els.forEach(function (el) {
        el.classList.remove("shuffling");
        el.classList.add("ready");
        el.disabled = false;
      });
      pilesReady = true;
      shuffleBtn.disabled = false;
      shuffleBtn.textContent = "Shuffle again";
      pileStatus.textContent = "Now tap the pile that pulls at you. First instinct wins.";
    }, 950);
  }
  function pickPile(i) {
    if (!pilesReady || pilePicked) return;
    pilePicked = true;
    lastDraw = piles[i];
    var els = pileRow.querySelectorAll(".pile");
    els.forEach(function (el, j) {
      el.disabled = true;
      el.classList.remove("ready");
      if (j === i) {
        el.classList.add("flipped", "chosen");
        el.setAttribute("aria-label", PILE_NAMES[j] + ": " + piles[j].card.name);
      } else {
        el.classList.add("dim");
        setTimeout(function () { el.classList.add("flipped"); }, 650 + j * 220);
      }
    });
    pileStatus.textContent = "You picked the " + PILE_NAMES[i].toLowerCase() + ". Here is what it says.";
    setTimeout(function () {
      $("pull-result").innerHTML = cardHtml(lastDraw, "Your card") + traditionsHtml(lastDraw);
      buildShareCard(lastDraw);
      $("share-wrap").hidden = false;
    }, 620);
  }
  shuffleBtn.addEventListener("click", shufflePiles);
  piles = drawDistinct(3);
  renderPiles();

  /* Share card canvas */
  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    var words = text.split(" "), line = "", yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, yy);
        line = words[i]; yy += lineHeight;
      } else { line = test; }
    }
    if (line) { ctx.fillText(line, x, yy); yy += lineHeight; }
    return yy;
  }
  function buildShareCard(draw) {
    var canvas = $("share-canvas"), ctx = canvas.getContext("2d");
    var W = canvas.width, H = canvas.height;
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#1d1444"); bg.addColorStop(0.55, "#0d0a1f"); bg.addColorStop(1, "#150f2e");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < 160; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * W, Math.random() * H, Math.random() * 2 + 0.5, 0, Math.PI * 2);
      ctx.fillStyle = Math.random() < 0.2 ? "rgba(245,196,81,.85)" : "rgba(235,230,255,.75)";
      ctx.fill();
    }
    var glow = ctx.createRadialGradient(W / 2, 430, 40, W / 2, 430, 420);
    glow.addColorStop(0, "rgba(245,196,81,.32)"); glow.addColorStop(1, "rgba(245,196,81,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(245,196,81,.85)"; ctx.lineWidth = 3;
    ctx.strokeRect(44, 44, W - 88, H - 88);
    ctx.strokeStyle = "rgba(245,196,81,.35)"; ctx.lineWidth = 1.5;
    ctx.strokeRect(62, 62, W - 124, H - 124);
    ctx.textAlign = "center";
    ctx.fillStyle = "#f5c451";
    ctx.font = "700 34px Georgia, serif";
    ctx.fillText("F A T E   D A I L Y", W / 2, 150);
    ctx.fillStyle = "#bdb2e2";
    ctx.font = "600 27px Helvetica, Arial, sans-serif";
    ctx.fillText(today.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase(), W / 2, 205);
    ctx.fillStyle = "#f5c451";
    ctx.font = "150px Georgia, serif";
    ctx.fillText(cardGlyph(draw.card), W / 2, 460);
    ctx.fillStyle = "#f4f0ff";
    ctx.font = "700 84px Georgia, serif";
    var y = wrapText(ctx, draw.card.name, W / 2, 590, W - 220, 96);
    ctx.fillStyle = "#f5c451";
    ctx.font = "800 30px Helvetica, Arial, sans-serif";
    ctx.fillText((draw.reversed ? "REVERSED" : "UPRIGHT") + "  ·  " + draw.card.arcana.toUpperCase() + " ARCANA", W / 2, y + 26);
    ctx.fillStyle = "#f4f0ff";
    ctx.font = "italic 52px Georgia, serif";
    wrapText(ctx, "“" + bluntLine(draw) + "”", W / 2, y + 150, W - 240, 68);
    ctx.fillStyle = "#bdb2e2";
    ctx.font = "600 30px Helvetica, Arial, sans-serif";
    ctx.fillText("Pull yours free — " + SITE_URL, W / 2, H - 130);
    ctx.font = "24px Helvetica, Arial, sans-serif";
    $("share-preview").src = canvas.toDataURL("image/png");
  }
  function shareFileName() {
    return "fate-daily-" + (lastDraw ? lastDraw.card.name.toLowerCase().replace(/[^a-z]+/g, "-") : "card") + ".png";
  }
  function downloadShare() {
    var a = document.createElement("a");
    a.href = $("share-canvas").toDataURL("image/png");
    a.download = shareFileName();
    document.body.appendChild(a); a.click(); a.remove();
  }
  $("download-btn").addEventListener("click", downloadShare);
  $("share-btn").addEventListener("click", function () {
    var canvas = $("share-canvas");
    var text = lastDraw
      ? "I pulled " + lastDraw.card.name + " on Fate Daily. " + bluntLine(lastDraw) + " Pull yours free: https://" + SITE_URL
      : "Fate Daily — pull a free card: https://" + SITE_URL;
    if (canvas.toBlob && navigator.share) {
      canvas.toBlob(function (blob) {
        var file = blob && window.File ? new File([blob], shareFileName(), { type: "image/png" }) : null;
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], text: text }).catch(function () {});
        } else {
          navigator.share({ title: "Fate Daily", text: text, url: "https://" + SITE_URL }).catch(function () { downloadShare(); });
        }
      }, "image/png");
    } else if (navigator.share) {
      navigator.share({ title: "Fate Daily", text: text, url: "https://" + SITE_URL }).catch(function () {});
    } else {
      downloadShare();
    }
  });

  /* ---------- Compatibility ---------- */
  var ELEMENT_PAIR = {
    "Fire|Fire": [86, "Two sparks. Great chemistry, terrible fire safety."],
    "Fire|Earth": [64, "One of you sprints, one of you budgets. Negotiate pace."],
    "Fire|Air": [92, "Air feeds fire. This one actually has oxygen."],
    "Fire|Water": [58, "Steam is exciting until somebody gets burned."],
    "Earth|Earth": [88, "Stable, loyal, and one shared calendar from unstoppable."],
    "Earth|Air": [62, "One builds the house, one redesigns it weekly."],
    "Earth|Water": [90, "Water softens earth, earth gives water shape. This works."],
    "Air|Air": [84, "Endless conversation. Somebody still has to do the dishes."],
    "Air|Water": [66, "One thinks it, one feels it. Translate, do not assume."],
    "Water|Water": [89, "Deep end, both of you. Beautiful, occasionally flooded."]
  };
  function compatFor(a, b) {
    var key = [a.element, b.element].sort().join("|");
    var base = ELEMENT_PAIR[key] || [70, "Workable, if both of you show up honestly."];
    var hash = 0, s = [a.name, b.name].sort().join("+");
    for (var i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) % 997;
    var score = Math.max(41, Math.min(98, base[0] + (hash % 11) - 5));
    if (a.name === b.name) score = Math.max(41, Math.min(98, score - 4));
    return { score: score, line: base[1] };
  }
  $("compat-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var da = parseDateInput($("compat-a").value);
    var db = parseDateInput($("compat-b").value);
    var out = $("compat-result");
    if (!da || !db) { out.innerHTML = '<p class="notice">Enter both birth dates.</p>'; return; }
    var za = zodiacFor(da.month, da.day), zb = zodiacFor(db.month, db.day);
    var result = compatFor(za, zb);
    out.innerHTML =
      '<div class="reading-card"><div style="flex:1">' +
      '<div class="compat-head"><p class="compat-signs">' + za.glyph + " " + za.name +
      ' <span class="muted">×</span> ' + zb.glyph + " " + zb.name + "</p>" +
      '<p class="compat-score"><span id="compat-num">0</span><small>/100</small></p></div>' +
      '<p class="orientation">' + za.element + " × " + zb.element + "</p>" +
      '<div class="score-track"><div class="score-fill" id="compat-fill"></div></div>' +
      '<p class="card-blunt">' + escapeHtml(result.line) + "</p>" +
      '<p>' + escapeHtml(za.blunt) + " " + escapeHtml(zb.blunt) + "</p>" +
      '<p class="source-line"><span>Doctrine</span> This pairing follows the classical harmony ' +
      'of the triplicities — which signs agree and which strain, as Ptolemy sets it out in ' +
      'Tetrabiblos, Book I, the doctrine he applies to couples in Book IV, On Marriage. ' +
      'The score is our plain sizing of that harmony, and the lines above are short summaries ' +
      'in that doctrine — not quotations. The full chart-by-chart comparison is in the ' +
      'Compare section below.</p>' +
      '<p class="tiny">Free preview. The full breakdown — communication, conflict style, and the year ahead for the two of you — is in the $4.99 one-off Council of Masters reading, personalized to you and generated instantly on this site after checkout. <button type="button" class="link-btn" data-checkout-interest="full-reading">Get it via Stripe checkout</button> — one payment, no subscription.</p>' +
      "</div></div>";
    requestAnimationFrame(function () {
      var fill = $("compat-fill"), num = $("compat-num"), start = null;
      if (fill) fill.style.width = result.score + "%";
      function tick(ts) {
        if (!start) start = ts;
        var p = Math.min(1, (ts - start) / 1000);
        if (num) num.textContent = Math.round(result.score * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  });

  /* ---------- Zodiac ---------- */
  $("zodiac-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var d = parseDateInput($("zodiac-date").value);
    var out = $("zodiac-result");
    if (!d) { out.innerHTML = '<p class="notice">Please enter a valid birth date.</p>'; return; }
    var z = zodiacFor(d.month, d.day);
    out.innerHTML = '<div class="reading-card"><div class="tarot-face" aria-hidden="true">' +
      '<span class="glyph">' + z.glyph + '</span><span class="face-name">' + z.name + "</span></div>" +
      "<div><p class=\"orientation\">Your Sun sign &middot; " + z.element + "</p><h3>" + z.name + "</h3>" +
      '<p class="card-blunt">' + escapeHtml(z.blunt) + "</p><p>" + z.trait + "</p>" +
      '<p class="source-line"><span>Doctrine</span> This sketch follows the sign\'s nature in ' +
      'the classical doctrine — its triplicity and quality, as Ptolemy sets out the natures ' +
      'of the signs in Tetrabiblos, Book I. The lines above are a short plain-words summary ' +
      'of that nature, not a quotation. The masters read real computed charts in the Chart ' +
      'and Council sections.</p></div></div>';
  });

  /* ---------- 2027 quiz funnel ---------- */
  var FOCUS = {
    love: { label: "Love", line: "your heart, relationships, and who you let close in 2027" },
    money: { label: "Money", line: "your income, spending, and sense of security in 2027" },
    career: { label: "Career", line: "your work, direction, and recognition in 2027" },
    self: { label: "Self", line: "your energy, habits, and who you are becoming in 2027" }
  };
  var quiz = { step: 0, answers: {} };
  var QUIZ_TOTAL = 6; // 5 questions + result

  function quizProgress() {
    var pct = Math.round((quiz.step / QUIZ_TOTAL) * 100);
    $("quiz-bar").style.width = pct + "%";
    $("quiz-step-label").textContent =
      quiz.step >= QUIZ_TOTAL ? "Your preview is ready" :
      "Question " + Math.min(quiz.step + 1, 5) + " of 5 — under 60 seconds, no account";
  }
  function quizOptions(options, onPick) {
    return '<div class="quiz-opts">' + options.map(function (o, i) {
      return '<button type="button" class="quiz-opt" data-i="' + i + '"><strong>' +
        escapeHtml(o.title) + "</strong>" + (o.sub ? "<span>" + escapeHtml(o.sub) + "</span>" : "") + "</button>";
    }).join("") + "</div>";
  }
  function bindQuizOptions(options, onPick) {
    $("quiz-body").querySelectorAll(".quiz-opt").forEach(function (btn) {
      btn.addEventListener("click", function () { onPick(options[Number(btn.getAttribute("data-i"))]); });
    });
  }
  function quizBack() {
    if (quiz.step === 0) return "";
    return '<div class="quiz-nav"><button type="button" class="link-btn" id="quiz-back">Back</button>' +
      '<span class="tiny">Free preview at the end</span></div>';
  }
  function bindBack() {
    var b = $("quiz-back");
    if (b) b.addEventListener("click", function () {
      quiz.step = quiz.step === 3 ? 1 : quiz.step - 1; // skip back over the reveal
      renderQuiz();
    });
  }

  function renderQuiz() {
    quizProgress();
    var body = $("quiz-body");
    $("year-result").innerHTML = "";
    if (quiz.step === 0) {
      var opts = [
        { value: "love", title: "Love", sub: "Who, and how close" },
        { value: "money", title: "Money", sub: "Income, security, breathing room" },
        { value: "career", title: "Career", sub: "Direction and recognition" },
        { value: "self", title: "Myself", sub: "Energy, habits, becoming" }
      ];
      body.innerHTML = '<p class="quiz-q">What do you actually want 2027 to answer?</p>' + quizOptions(opts);
      bindQuizOptions(opts, function (o) { quiz.answers.focus = o.value; quiz.step = 1; renderQuiz(); });
    } else if (quiz.step === 1) {
      body.innerHTML =
        '<p class="quiz-q">Your birth date. The chart needs it, we do not keep it.</p>' +
        '<label for="quiz-date">Birth date</label>' +
        '<input type="date" id="quiz-date" value="' + escapeHtml(quiz.answers.birth || "") + '">' +
        '<label for="quiz-name">First name (optional)</label>' +
        '<input type="text" id="quiz-name" maxlength="40" autocomplete="given-name" placeholder="e.g. Alex" value="' + escapeHtml(quiz.answers.name || "") + '">' +
        '<button type="button" class="btn btn-gold btn-wide" id="quiz-date-next">Reveal my sign</button>' +
        '<p class="notice" id="quiz-date-error" hidden>Enter a valid birth date to continue.</p>' + quizBack();
      bindBack();
      $("quiz-date-next").addEventListener("click", function () {
        var v = $("quiz-date").value;
        if (!parseDateInput(v)) { $("quiz-date-error").hidden = false; return; }
        quiz.answers.birth = v;
        quiz.answers.name = $("quiz-name").value.trim();
        quiz.step = 2;
        renderQuiz();
      });
    } else if (quiz.step === 2) {
      // Mid-quiz reveal: value before the ask.
      var d = parseDateInput(quiz.answers.birth);
      var z = zodiacFor(d.month, d.day);
      quiz.answers.sign = z;
      body.innerHTML =
        '<div class="quiz-reveal"><p class="eyebrow">There you are</p>' +
        '<div class="big-glyph" aria-hidden="true">' + z.glyph + "</div>" +
        "<h3>" + z.name + "</h3>" +
        '<p class="orientation">' + z.element + " sign</p>" +
        '<p class="blunt" style="text-align:left">' + escapeHtml(z.blunt) + "</p>" +
        "<p class=\"muted\">" + z.trait + " Three quick questions left — they shape your 2027 " +
        FOCUS[quiz.answers.focus].label.toLowerCase() + " preview.</p>" +
        '<button type="button" class="btn btn-gold btn-wide" id="quiz-reveal-next">Keep going</button></div>' + quizBack();
      bindBack();
      $("quiz-reveal-next").addEventListener("click", function () { quiz.step = 3; renderQuiz(); });
    } else if (quiz.step === 3) {
      var energy = [
        { value: "drained", title: "Running on fumes", sub: "2026 took more than it gave" },
        { value: "steady", title: "Steady, not sparkling", sub: "Fine. Suspiciously fine" },
        { value: "restless", title: "Restless", sub: "Something needs to change soon" },
        { value: "charged", title: "Charged up", sub: "Ready, just need the target" }
      ];
      body.innerHTML = '<p class="quiz-q">Honestly — your energy walking into 2027?</p>' + quizOptions(energy) + quizBack();
      bindBack();
      bindQuizOptions(energy, function (o) { quiz.answers.energy = o.value; quiz.step = 4; renderQuiz(); });
    } else if (quiz.step === 4) {
      var rel = [
        { value: "single", title: "Single", sub: "And either loving it or lying about it" },
        { value: "talking", title: "It is complicated", sub: "Talking, situationship, undefined" },
        { value: "partnered", title: "Partnered", sub: "Building something with someone" },
        { value: "private", title: "Keeping that mine", sub: "Fair. The cards respect it" }
      ];
      body.innerHTML = '<p class="quiz-q">Relationship status, no judgment?</p>' + quizOptions(rel) + quizBack();
      bindBack();
      bindQuizOptions(rel, function (o) { quiz.answers.relationship = o.value; quiz.step = 5; renderQuiz(); });
    } else if (quiz.step === 5) {
      var goals = [
        { value: "stability", title: "Stability", sub: "Calm nervous system, paid bills" },
        { value: "growth", title: "Growth", sub: "More money, more reach, more proof" },
        { value: "love-goal", title: "Real connection", sub: "Seen, chosen, not auditioning" },
        { value: "freedom", title: "Freedom", sub: "Options, exits, open road" }
      ];
      body.innerHTML = '<p class="quiz-q">If 2027 works, what does it give you?</p>' + quizOptions(goals) + quizBack();
      bindBack();
      bindQuizOptions(goals, function (o) { quiz.answers.goal = o.value; quiz.step = 6; renderQuiz(); });
    } else {
      renderQuizResult();
    }
  }

  var ENERGY_LINE = {
    drained: "You are entering the year depleted, so your reading leads with recovery, not hustle.",
    steady: "You are entering the year steady, which means 2027 rewards the one bold move, not ten small ones.",
    restless: "You are entering the year restless — the reading flags where that energy pays and where it just burns.",
    charged: "You are entering the year charged. The reading is about aim, because power is not your problem."
  };
  var GOAL_LINE = {
    stability: "Your stated goal is stability, so the reading is weighed against one question: does this make life calmer or louder? The full reading breaks the year down month by month against that.",
    growth: "Your stated goal is growth, so the reading tracks leverage — where effort multiplies instead of just adding.",
    "love-goal": "Your stated goal is real connection, so the reading watches for being chosen versus auditioning.",
    freedom: "Your stated goal is freedom, so the reading marks the exits and the doors worth keeping open."
  };

  function renderQuizResult() {
    quizProgress();
    var a = quiz.answers;
    var focus = FOCUS[a.focus] || FOCUS.self;
    var z = a.sign || zodiacFor(parseDateInput(a.birth).month, parseDateInput(a.birth).day);
    var draw = drawDistinct(1)[0];
    /* Persist the quiz answers + theme card NOW, while they exist:
       checkout later reads the saved record, and the result screen is
       about to replace the DOM the answers lived in. */
    if (window.FatePaid && window.FatePaid.save && window.FatePaid.quizReadingPayload) {
      window.FatePaid.save(window.FatePaid.quizReadingPayload(a, draw));
    }
    $("quiz-body").innerHTML =
      '<p class="quiz-q">' + (a.name ? escapeHtml(a.name) + ", here" : "Here") + " is your 2027 " +
      focus.label.toLowerCase() + " preview.</p>" +
      '<p class="muted">' + z.glyph + " " + z.name + " &middot; " + z.element + " sign &middot; focus: " +
      focus.label + ". " + ENERGY_LINE[a.energy] + "</p>";
    $("year-result").innerHTML =
      cardHtml(draw, "Your 2027 theme card") +
      '<p style="margin-top:16px">' + GOAL_LINE[a.goal] + " For " + focus.line +
      ", this card sets the tone of the year.</p>" +
      '<div class="locked">' +
      (window.FateFunnel && window.FateFunnel.archetypeFor
        ? '<p><strong>Your 2027 archetype: ' + escapeHtml(window.FateFunnel.archetypeFor(z.name.toLowerCase(), a.focus).label) + "</strong> — free, yours to claim and send.</p>"
        : "") +
      "<p><strong>Your full 2027 " + focus.label + " reading is available as the $4.99 one-off Council of Masters reading</strong> — all six astrologers and all eight tarot masters run on your sign, your theme card, and your question, compared side by side with the doctrine differences mapped, and it breaks your 2027 down month by month: twelve computed months from your own chart — each month's New Moon and the house it falls in, the Jupiter–Saturn backdrop, and the strongest transiting contact, weighed against your focus. Personalized and generated instantly on this site after checkout. One payment, no subscription or auto-renewal.</p>" +
      '<div class="sample-month"><p><strong>Sample month — January 2027, from a sample Scorpio-rising chart with a money focus</strong> (real output of the same forecast engine, on a stated sample chart — yours is computed from your chart):</p><p class="muted">New Moon in Capricorn in your 3rd house (messages and siblings) on 7 January: the month\'s seed is planted there. The Sun moves through your 3rd house (messages and siblings). Jupiter in Leo works your 10th house (career and public standing), retrograde. Saturn in Aries works your 6th house (health and daily work). Strongest contact: transiting Sun Sextile your natal Saturn (orb 0.3°), timed to mid-month. For your chosen focus — money and resources — no major factor lands in that house this month; the month\'s weight falls on messages and siblings instead.</p></div>' +
      '<button type="button" class="btn btn-gold" data-checkout-interest="full-reading">Get the Council of Masters — $4.99</button><p class="tiny" data-checkout-status aria-live="polite"></p></div>' +
      '<div class="quiz-nav"><button type="button" class="link-btn" id="quiz-restart">Retake the quiz</button>' +
      '<a class="link-btn" href="#free" style="text-decoration:none">Pull a free pile instead</a></div>';
    $("quiz-restart").addEventListener("click", function () {
      quiz = { step: 0, answers: {} };
      renderQuiz();
    });
    $("year-result").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  renderQuiz();

  /* Pricing checkout: paid.js creates the Stripe session via the verify
     Worker; reading.html verifies payment before generating. */
})();
