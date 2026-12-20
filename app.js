// Fate Daily — MVP logic. Entertainment only; no payment processing in this build.
(function () {
  "use strict";

  var ZODIAC = [
    { name: "Capricorn", symbol: "♑", element: "Earth", from: [12, 22], to: [1, 19], trait: "Ambitious, patient, and quietly determined." },
    { name: "Aquarius", symbol: "♒", element: "Air", from: [1, 20], to: [2, 18], trait: "Original, independent, and ahead of the curve." },
    { name: "Pisces", symbol: "♓", element: "Water", from: [2, 19], to: [3, 20], trait: "Intuitive, compassionate, and dreamy." },
    { name: "Aries", symbol: "♈", element: "Fire", from: [3, 21], to: [4, 19], trait: "Bold, energetic, and first through the door." },
    { name: "Taurus", symbol: "♉", element: "Earth", from: [4, 20], to: [5, 20], trait: "Steady, loyal, and devoted to comfort." },
    { name: "Gemini", symbol: "♊", element: "Air", from: [5, 21], to: [6, 20], trait: "Curious, quick-witted, and endlessly adaptable." },
    { name: "Cancer", symbol: "♋", element: "Water", from: [6, 21], to: [7, 22], trait: "Protective, intuitive, and deeply loyal." },
    { name: "Leo", symbol: "♌", element: "Fire", from: [7, 23], to: [8, 22], trait: "Warm, expressive, and born to shine." },
    { name: "Virgo", symbol: "♍", element: "Earth", from: [8, 23], to: [9, 22], trait: "Precise, helpful, and quietly brilliant." },
    { name: "Libra", symbol: "♎", element: "Air", from: [9, 23], to: [10, 22], trait: "Diplomatic, aesthetic, and harmony-seeking." },
    { name: "Scorpio", symbol: "♏", element: "Water", from: [10, 23], to: [11, 21], trait: "Intense, perceptive, and transformative." },
    { name: "Sagittarius", symbol: "♐", element: "Fire", from: [11, 22], to: [12, 21], trait: "Adventurous, honest, and always exploring." }
  ];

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

  function parseDateInput(value) {
    // value is YYYY-MM-DD; parse manually to avoid timezone shifting the day.
    var parts = String(value || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return { year: parts[0], month: parts[1], day: parts[2] };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function randomCard() {
    var buf = new Uint32Array(2);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(buf);
    } else {
      buf[0] = Math.floor(Math.random() * 4294967296);
      buf[1] = Math.floor(Math.random() * 4294967296);
    }
    return {
      card: TAROT_DECK[buf[0] % TAROT_DECK.length],
      reversed: buf[1] % 2 === 1
    };
  }

  // Deterministic daily card: same for everyone on the same calendar day.
  function dailyCard(date) {
    var seed = date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
    var x = seed;
    x = (x * 1103515245 + 12345) % 2147483648;
    var idx = x % TAROT_DECK.length;
    x = (x * 1103515245 + 12345) % 2147483648;
    return { card: TAROT_DECK[idx], reversed: x % 2 === 1 };
  }

  function cardHtml(draw, heading) {
    var c = draw.card;
    var meaning = draw.reversed ? c.reversed : c.upright;
    return '<div class="reading-card">' +
      '<div class="tarot-face' + (draw.reversed ? " reversed" : "") + '" aria-hidden="true">' + c.symbol + "</div>" +
      "<div>" +
      (heading ? '<p class="orientation">' + escapeHtml(heading) + "</p>" : "") +
      "<h3>" + escapeHtml(c.name) + "</h3>" +
      '<p class="orientation">' + (draw.reversed ? "Reversed" : "Upright") + " · " + escapeHtml(c.arcana) + " Arcana</p>" +
      "<p>" + escapeHtml(meaning) + "</p>" +
      "</div></div>";
  }

  // Daily card
  var today = new Date();
  document.getElementById("daily-date").textContent =
    today.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  document.getElementById("daily-result").innerHTML = cardHtml(dailyCard(today), "Card of the day");

  // Free pull
  document.getElementById("pull-btn").addEventListener("click", function () {
    var btn = this;
    btn.disabled = true;
    btn.textContent = "Shuffling…";
    document.getElementById("pull-result").innerHTML = "";
    setTimeout(function () {
      document.getElementById("pull-result").innerHTML = cardHtml(randomCard(), "Your card");
      btn.disabled = false;
      btn.textContent = "Pull another card";
    }, 450);
  });

  // Zodiac calculator
  document.getElementById("zodiac-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var d = parseDateInput(document.getElementById("zodiac-date").value);
    var out = document.getElementById("zodiac-result");
    if (!d) { out.innerHTML = '<p class="notice">Please enter a valid birth date.</p>'; return; }
    var z = zodiacFor(d.month, d.day);
    out.innerHTML = '<div class="reading-card"><div class="tarot-face" aria-hidden="true">' + z.symbol + "</div>" +
      "<div><p class=\"orientation\">Your Sun sign</p><h3>" + z.name + " " + z.symbol + "</h3>" +
      "<p><strong>Element:</strong> " + z.element + "</p><p>" + z.trait + "</p></div></div>";
  });

  // 2027 year-ahead preview + paywall
  var FOCUS = {
    love: { label: "Love", icon: "💞", line: "your heart, relationships, and who you let close in 2027" },
    money: { label: "Money", icon: "💰", line: "your income, spending, and sense of security in 2027" },
    career: { label: "Career", icon: "💼", line: "your work, direction, and recognition in 2027" }
  };

  document.getElementById("year-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("year-name").value.trim();
    var d = parseDateInput(document.getElementById("year-date").value);
    var focusKey = document.querySelector('input[name="focus"]:checked').value;
    var focus = FOCUS[focusKey];
    var out = document.getElementById("year-result");
    if (!name || !d) { out.innerHTML = '<p class="notice">Please add your name and birth date.</p>'; return; }
    var z = zodiacFor(d.month, d.day);
    var draw = randomCard();
    out.innerHTML =
      "<p><strong>" + escapeHtml(name) + "</strong> · " + z.symbol + " " + z.name + " · " + focus.icon + " " + focus.label + "</p>" +
      "<p class=\"muted\">Your 2027 preview card for " + focus.line + ":</p>" +
      cardHtml(draw, "2027 theme card") +
      '<div class="locked"><p class="blur" aria-hidden="true">January opens with a decision you have been postponing, and by spring the pattern around ' +
      focus.label.toLowerCase() + " shifts in a way that surprises even you. The turning point arrives mid-year…</p>" +
      "<p>🔒 <strong>Your full 12-month 2027 " + focus.label + " reading is Premium</strong> — month-by-month cards, key dates, and your personal theme for the year.</p>" +
      '<a class="btn btn-gold" href="#pricing">Unlock my full 2027 reading</a></div>';
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  // Paywall placeholder — intentionally NO checkout and NO card collection.
  document.querySelectorAll("[data-plan]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var plan = btn.getAttribute("data-plan") === "annual" ? "Annual ($49.99/year)" : "Monthly ($9.99/month)";
      document.getElementById("paywall-note").innerHTML =
        '<p class="notice">✨ <strong>' + plan + " selected.</strong> Checkout is not live yet in this preview — " +
        "no payment was taken and no card details were asked for. When the owner connects Stripe Payment Links, this button will go to secure Stripe checkout.</p>";
    });
  });
})();
