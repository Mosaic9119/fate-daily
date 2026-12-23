/* Fate Daily School — Peer Review community + learning loop.
   Honest localStorage demo: no server, no accounts, no fake users.
   Submissions/reviews live on this device only. Export/import JSON lets
   real peers exchange work by hand until a server community exists.
   Learning loop: peer scores + that's-me/not-me reactions feed a local
   doctrine profile (strengths/weaknesses) and next lesson/drill picks.
   Resonance is not accuracy; scores are peer judgement, not truth. */
(function () {
  "use strict";
  var PEER_KEY = "fate-daily:peer:v1";
  var LEARN_KEY = "fate-daily:learning:v1";

  var MASTERS = [
    { id: "ptolemy", name: "Ptolemy", art: "astrology", lesson: "s1", lessonTitle: "Ptolemy: nature, temperament, and cosmic cause",
      doctrine: "Temperament and cosmic cause: Ascendant, Moon, chart ruler, element mixture, topics in order.",
      checks: ["Starts from temperament/whole chart, not one placement", "Reasons by nature and quality, not omen lists", "No technique Ptolemy rejected smuggled in"] },
    { id: "valens", name: "Vettius Valens", art: "astrology", lesson: "s2", lessonTitle: "Vettius Valens: time-lords and the chapters of a life",
      doctrine: "Time-lords and life chapters: profections, distributions, lots, sect, worked examples.",
      checks: ["Names the time-lord/chapter in force", "Uses lots and sect correctly", "Timing claim tied to a technique, not vibes"] },
    { id: "dorotheus", name: "Dorotheus of Sidon", art: "astrology", lesson: "s3", lessonTitle: "Dorotheus of Sidon: the verse handbook and the lots",
      doctrine: "Handbook rules and lots: triplicity rulers, Lot of Fortune/Spirit, topic-by-topic judgement.",
      checks: ["Triplicity/lot rulers identified", "Rule applied as written, exceptions noted", "Topic judged from its place and ruler"] },
    { id: "manilius", name: "Manilius", art: "astrology", lesson: "s4", lessonTitle: "Manilius: the poem of fate and the first house doctrine",
      doctrine: "Fate and the places: house topics, sign natures, the chart as a ordered cosmos.",
      checks: ["House topic drives the reading", "Sign nature described, not Sun-sign cliche", "Fate language kept interpretive, not fatalistic promise"] },
    { id: "abu-mashar", name: "Abu Ma'shar", art: "astrology", lesson: "s5", lessonTitle: "Abu Ma'shar: the great systematiser of the medieval art",
      doctrine: "System and transmission: dignities, aspects, revolutions, mundane cycles systematised.",
      checks: ["Dignity/condition weighed before judgement", "Aspect doctrine applied consistently", "System shown, not cherry-picked rules"] },
    { id: "lilly", name: "William Lilly", art: "astrology", lesson: "s6", lessonTitle: "William Lilly: horary judgement, step by step",
      doctrine: "Horary judgement: significators, reception, perfection/denial, considerations before judgement.",
      checks: ["Significators chosen and justified", "Perfection or denial shown step by step", "Considerations/cautions checked first"] },
    { id: "etteilla", name: "Etteilla", art: "tarot", lesson: "m1", lessonTitle: "Etteilla: keywords, reversals, and the professional reading",
      doctrine: "Keywords and reversals: fixed meanings, upright/reversed, professional spread order.",
      checks: ["Keyword meanings used as Etteilla's system", "Reversals read, not ignored", "Spread position honoured"] },
    { id: "levi", name: "Eliphas Levi", art: "tarot", lesson: "m2", lessonTitle: "Eliphas Levi: the trumps as keys of initiation",
      doctrine: "Trumps as initiatory keys: Hebrew-letter and path correspondences, occult synthesis.",
      checks: ["Correspondence named and consistent", "Trump read as key/stage, not fortune cookie", "Synthesis labelled as Levi's, not ancient fact"] },
    { id: "papus", name: "Papus", art: "tarot", lesson: "m3", lessonTitle: "Papus: the system taught to everyone",
      doctrine: "Taught system: suits/elements, numbers, court roles, accessible method.",
      checks: ["Element/number logic shown", "Court read by role and suit", "Method teachable to a beginner"] },
    { id: "waite", name: "A. E. Waite", art: "tarot", lesson: "m4", lessonTitle: "A. E. Waite: veiled doctrine and the keyword tradition refined",
      doctrine: "Veiled doctrine: divinatory meanings refined, symbolism guarded, keywords with nuance.",
      checks: ["Waite meaning distinguished from Smith's scene", "Nuance kept, not flattened to one word", "No claim Waite said what he veiled"] },
    { id: "smith", name: "Pamela Colman Smith", art: "tarot", lesson: "m5", lessonTitle: "Pamela Colman Smith: reading the scene she painted",
      doctrine: "The painted scene: figures, gesture, landscape and story in the pip scenes.",
      checks: ["Reads what is actually pictured", "Figure/gesture/landscape evidence cited", "Story built from image, not memorised keyword only"] },
    { id: "crowley-harris", name: "Crowley & Harris", art: "tarot", lesson: "m6", lessonTitle: "Crowley and Harris: the Thoth system, specified",
      doctrine: "Thoth specified: titles, astrological attributions, elemental dignities, Harris's geometry.",
      checks: ["Thoth title/attribution correct", "Elemental dignity between cards weighed", "Not a Waite reading in Thoth clothing"] },
    { id: "jodorowsky", name: "Jodorowsky", art: "tarot", lesson: "m7", lessonTitle: "Jodorowsky: the Marseille eye and the healing reading",
      doctrine: "Marseille eye: gaze, posture, number, colour; meaning composed between cards.",
      checks: ["Gaze/posture/number observed in Marseille image", "Meaning composed between cards", "Healing frame, no medical promise"] },
    { id: "pollack", name: "Rachel Pollack", art: "tarot", lesson: "m8", lessonTitle: "Rachel Pollack: myth, feminism, and tarot as insight",
      doctrine: "Myth and insight: archetype, story, feminist re-reading, tarot for self-knowledge.",
      checks: ["Myth/archetype grounded in the card", "Insight offered, not prediction imposed", "Whose story is centred is made explicit"] }
  ];

  var RUBRIC = [
    { id: "doctrine", label: "Doctrine fidelity", help: "Reads as this master actually read; no borrowed method passed off as theirs.",
      drill: "Re-read the master lesson, list three rules they would never break, rewrite one paragraph obeying all three.", lesson: null },
    { id: "evidence", label: "Evidence", help: "Every claim points at a placement, house, aspect, card, image detail, or position.",
      drill: "Underline each claim; beside it write the exact placement/card detail that earns it. Cut unearned claims.", lesson: "p3" },
    { id: "method", label: "Method steps", help: "Steps in order, shown, so a peer can retrace the judgement.",
      drill: "Number your steps before interpreting. Judge only after the last step.", lesson: "p1" },
    { id: "comparison", label: "Comparison", help: "Names where another doctrine would read it differently, and why.",
      drill: "Add one sentence: another named master reads this differently because their method values X over Y.", lesson: "f4" },
    { id: "clarity", label: "Clarity", help: "A beginner could follow it; jargon defined; one clear takeaway.",
      drill: "Read aloud. Define every term a beginner would trip on; end with one plain sentence.", lesson: "f4" },
    { id: "ethics", label: "Ethics", help: "No guaranteed prediction, medical/financial claim, or cruelty. Interpretation, not verdict on a person.",
      drill: "Replace every will/always/never with reads as / tends to. Remove any health or money directive.", lesson: "f1" }
  ];

  var GUIDELINES = [
    "Check the doctrine, not the person. Name the rule, the evidence, and the fix.",
    "Score honestly: 5 is publishable, 3 is learning, 1 is doctrine missing. Kind and exact beats nice and vague.",
    "No guaranteed predictions, medical or financial directives, or readings about a third party who did not ask.",
    "Modern readings in each tradition, not quotations. Never invent a master's words.",
    "Comparisons, not winners: say where doctrines differ and why.",
    "That's-me / not-me is resonance data for learning, not proof a reading is true."
  ];

  function masterById(id) { for (var i = 0; i < MASTERS.length; i++) if (MASTERS[i].id === id) return MASTERS[i]; return null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function uid() { return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function avg(nums) { if (!nums.length) return null; var t = 0; nums.forEach(function (n) { t += n; }); return Math.round((t / nums.length) * 10) / 10; }

  function emptyStore() { return { submissions: [], reviews: [], reactions: [] }; }
  function load(key, fallback) {
    try { if (typeof localStorage === "undefined") return fallback;
      var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, val) { try { if (typeof localStorage !== "undefined") localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

  function validateSubmission(s) {
    var errs = [];
    if (!s || !masterById(s.master)) errs.push("Pick a master whose doctrine you are practising.");
    if (!s || ["chart", "card"].indexOf(s.kind) < 0) errs.push("Pick chart or card.");
    if (!s || !String(s.subject || "").trim()) errs.push("Name the placement or card(s) you read.");
    if (!s || String(s.interpretation || "").trim().length < 40) errs.push("Interpretation needs at least 40 characters of real reading.");
    return errs;
  }
  function validateReview(r) {
    var errs = [];
    if (!r || !r.submissionId) errs.push("Pick a submission to review.");
    RUBRIC.forEach(function (d) {
      var v = r && r.scores ? Number(r.scores[d.id]) : NaN;
      if (!(v >= 1 && v <= 5)) errs.push("Score " + d.label + " from 1 to 5.");
    });
    if (!r || String(r.fix || "").trim().length < 10) errs.push("Give one concrete fix (10+ characters).");
    return errs;
  }
  function reviewAverage(r) { return avg(RUBRIC.map(function (d) { return Number(r.scores[d.id]); })); }

  /* Learning loop: derive profile from reviews received on your submissions,
     reviews you gave (checking skill), and that's-me/not-me reactions. */
  function learningProfile(store, myName) {
    store = store || emptyStore();
    var mine = store.submissions.filter(function (s) { return !myName || s.author === myName; });
    var myIds = {}; mine.forEach(function (s) { myIds[s.id] = s; });
    var received = store.reviews.filter(function (r) { return myIds[r.submissionId]; });
    var given = store.reviews.filter(function (r) { return !myName || r.reviewer === myName; });
    var byMaster = {}, byDim = {};
    RUBRIC.forEach(function (d) { byDim[d.id] = []; });
    received.forEach(function (r) {
      var sub = myIds[r.submissionId];
      (byMaster[sub.master] = byMaster[sub.master] || []).push(reviewAverage(r));
      RUBRIC.forEach(function (d) { byDim[d.id].push(Number(r.scores[d.id])); });
    });
    var masters = MASTERS.map(function (m) {
      var scores = byMaster[m.id] || [];
      var reacts = store.reactions.filter(function (x) {
        var sub = store.submissions.filter(function (s) { return s.id === x.submissionId; })[0];
        return sub && sub.master === m.id;
      });
      var me = reacts.filter(function (x) { return x.value === "me"; }).length;
      var notMe = reacts.filter(function (x) { return x.value === "not-me"; }).length;
      return { master: m.id, name: m.name, lesson: m.lesson, lessonTitle: m.lessonTitle,
        reviews: scores.length, average: avg(scores), thatsMe: me, notMe: notMe,
        resonance: (me + notMe) ? Math.round((me / (me + notMe)) * 100) : null };
    });
    var dims = RUBRIC.map(function (d) {
      return { id: d.id, label: d.label, average: avg(byDim[d.id]), count: byDim[d.id].length, drill: d.drill, lesson: d.lesson };
    });
    var scoredMasters = masters.filter(function (m) { return m.average !== null; })
      .sort(function (a, b) { return a.average - b.average; });
    var scoredDims = dims.filter(function (d) { return d.average !== null; })
      .sort(function (a, b) { return a.average - b.average; });
    return {
      submissions: mine.length, reviewsReceived: received.length, reviewsGiven: given.length,
      reactions: store.reactions.length,
      overall: avg(received.map(reviewAverage)),
      masters: masters, dimensions: dims,
      strengths: scoredMasters.filter(function (m) { return m.average >= 4; }).map(function (m) { return m.name; }),
      weaknesses: scoredMasters.filter(function (m) { return m.average < 3.5; }).map(function (m) { return m.name; }),
      weakestMaster: scoredMasters[0] || null,
      strongestMaster: scoredMasters.length ? scoredMasters[scoredMasters.length - 1] : null,
      weakestDimension: scoredDims[0] || null,
      strongestDimension: scoredDims.length ? scoredDims[scoredDims.length - 1] : null
    };
  }

  function recommendNext(profile) {
    if (!profile || !profile.reviewsReceived) {
      return { lesson: "f4", lessonTitle: "How to compare interpretations without picking a winner",
        drill: "Submit one short interpretation below, then peer-check someone else's (or export yours to a peer). Your profile starts with the first review.",
        reason: "No peer reviews yet, so no strengths or weaknesses to personalise from. Honest blank slate." };
    }
    var wm = profile.weakestMaster, wd = profile.weakestDimension;
    if (wd && wd.average < 3.5) {
      var lessonMaster = wm;
      return { lesson: wd.lesson || (lessonMaster && lessonMaster.lesson) || "p3",
        lessonTitle: wd.lesson ? null : (lessonMaster && lessonMaster.lessonTitle),
        drill: wd.drill,
        reason: "Weakest rubric area is " + wd.label + " (" + wd.average + "/5 across " + wd.count + " reviews)." +
          (wm ? " Weakest doctrine so far: " + wm.name + " (" + wm.average + "/5)." : "") };
    }
    if (wm) {
      return { lesson: wm.lesson, lessonTitle: wm.lessonTitle,
        drill: "Re-read " + wm.name + ", then submit a fresh interpretation in that doctrine and ask a peer to check it against the rubric.",
        reason: wm.name + " is your lowest-scored doctrine (" + wm.average + "/5, " + wm.reviews + " reviews)." +
          (wm.resonance !== null ? " Resonance there: " + wm.resonance + "% that's-me (" + wm.thatsMe + " me / " + wm.notMe + " not-me) — resonance guides practice, it does not prove accuracy." : "") };
    }
    return { lesson: "p3", lessonTitle: "The comparison lab: your ongoing practice",
      drill: "Submit the same chart or card in two doctrines and peer-check the difference.",
      reason: "Scores are in; comparison is the next level." };
  }

  function mergeImport(store, incoming) {
    store = store || emptyStore(); incoming = incoming || emptyStore();
    ["submissions", "reviews", "reactions"].forEach(function (k) {
      var seen = {}; (store[k] || []).forEach(function (x) { seen[x.id] = 1; });
      (incoming[k] || []).forEach(function (x) { if (x && x.id && !seen[x.id]) { store[k].push(x); seen[x.id] = 1; } });
    });
    return store;
  }

  /* ---------- Browser UI ---------- */
  function render() {
    var root = document.getElementById("peer-app");
    if (!root) return;
    var store = load(PEER_KEY, emptyStore());
    var myName = load(LEARN_KEY, {}).name || "";
    var profile = learningProfile(store, myName || null);
    var rec = recommendNext(profile);
    var h = "";

    h += '<div class="compare"><p><b>Honest local demo.</b> No server, no accounts, no fake users. ' +
      'Submissions, reviews, and reactions are saved in this browser only (localStorage). ' +
      'Use Export / Import to exchange work with a real peer by hand. A shared community needs a server — until then, this is peer checking without pretending.</p></div>';

    h += '<h3>Community guidelines</h3><ul>' + GUIDELINES.map(function (g) { return "<li>" + esc(g) + "</li>"; }).join("") + "</ul>";

    /* Learning loop dashboard */
    h += '<section class="peer-card" aria-label="Your learning loop"><h3>Your learning loop</h3>' +
      '<p class="muted">Peer scores and that\'s-me / not-me reactions personalise what you practise next. Saved on this device only.</p>' +
      '<div class="peer-stats">' +
      "<span>Submissions <b>" + profile.submissions + "</b></span>" +
      "<span>Reviews received <b>" + profile.reviewsReceived + "</b></span>" +
      "<span>Reviews given <b>" + profile.reviewsGiven + "</b></span>" +
      "<span>Overall <b>" + (profile.overall === null ? "—" : profile.overall + "/5") + "</b></span></div>";
    if (profile.strengths.length) h += "<p><b>Doctrine strengths:</b> " + esc(profile.strengths.join(", ")) + "</p>";
    if (profile.weaknesses.length) h += "<p><b>Doctrine weaknesses:</b> " + esc(profile.weaknesses.join(", ")) + "</p>";
    h += '<div class="peer-grid">' + profile.dimensions.map(function (d) {
      return '<div class="peer-dim"><span>' + esc(d.label) + "</span><b>" +
        (d.average === null ? "no reviews yet" : d.average + "/5") + "</b></div>";
    }).join("") + "</div>";
    var practised = profile.masters.filter(function (m) { return m.reviews || m.thatsMe || m.notMe; });
    if (practised.length) h += "<ul>" + practised.map(function (m) {
      return "<li><b>" + esc(m.name) + "</b> — " + (m.average === null ? "unscored" : m.average + "/5") +
        " (" + m.reviews + " reviews)" +
        (m.resonance === null ? "" : "; resonance " + m.resonance + "% that's-me (" + m.thatsMe + " me / " + m.notMe + " not-me)") + "</li>";
    }).join("") + "</ul>";
    h += '<div class="exercise"><p><b>Next lesson:</b> ' + esc(rec.lessonTitle || ("Lesson " + rec.lesson)) +
      ' — <a href="school.html#modules">open School modules</a></p><p><b>Drill:</b> ' + esc(rec.drill) +
      "</p><p class=\"muted\">Why: " + esc(rec.reason) + "</p></div></section>";

    /* Submit */
    h += '<section class="peer-card"><h3>Submit an interpretation for peer checking</h3>' +
      '<form id="peer-submit">' +
      '<label>Your name (saved on this device)<input name="author" required maxlength="60" value="' + esc(myName) + '" autocomplete="name"></label>' +
      '<label>Kind<select name="kind"><option value="chart">Chart placement</option><option value="card">Card / spread</option></select></label>' +
      '<label>Doctrine you practised<select name="master">' +
      MASTERS.map(function (m) { return '<option value="' + m.id + '">' + esc(m.name) + " — " + esc(m.art) + "</option>"; }).join("") +
      "</select></label>" +
      '<label>Placement or card(s)<input name="subject" required maxlength="160" placeholder="e.g. Venus in Capricorn in the 7th, or The Moon + Two of Cups"></label>' +
      '<label>Question / context<input name="question" maxlength="200" placeholder="What was asked?"></label>' +
      '<label>Your interpretation<textarea name="interpretation" required rows="6" minlength="40" placeholder="Read it as that master would: evidence, steps, doctrine, comparison."></textarea></label>' +
      '<p class="tiny" id="peer-submit-err" role="alert"></p>' +
      '<button class="btn btn-gold" type="submit">Submit for peer review</button></form>' +
      '<div id="peer-rubric"></div></section>';

    /* Review others */
    h += '<section class="peer-card"><h3>Peer-check interpretations</h3>';
    if (!store.submissions.length) {
      h += '<p class="muted">Nothing here yet — and no fake users to fill it. Submit yours above, or import a peer\'s export below, then check it against the doctrine rubric.</p>';
    }
    store.submissions.slice().reverse().forEach(function (s) {
      var m = masterById(s.master) || { name: s.master, doctrine: "", checks: [] };
      var revs = store.reviews.filter(function (r) { return r.submissionId === s.id; });
      var reacts = store.reactions.filter(function (x) { return x.submissionId === s.id; });
      var me = reacts.filter(function (x) { return x.value === "me"; }).length;
      var notMe = reacts.filter(function (x) { return x.value === "not-me"; }).length;
      h += '<article class="peer-sub"><p class="tiny">' + esc(s.kind) + " · doctrine of " + esc(m.name) +
        " · by " + esc(s.author || "anonymous") + " · " + esc((s.createdAt || "").slice(0, 10)) + "</p>" +
        "<h4>" + esc(s.subject) + "</h4>" +
        (s.question ? '<p class="muted">' + esc(s.question) + "</p>" : "") +
        "<p>" + esc(s.interpretation) + "</p>" +
        '<p class="tiny">Doctrine: ' + esc(m.doctrine) + "</p><ul>" +
        m.checks.map(function (c) { return "<li>Check: " + esc(c) + "</li>"; }).join("") + "</ul>" +
        '<p class="tiny">' + revs.length + " peer review(s)" +
        (revs.length ? ", average " + avg(revs.map(reviewAverage)) + "/5" : "") +
        " · that's-me " + me + " · not-me " + notMe + "</p>" +
        '<p><button type="button" class="btn" data-react="me" data-id="' + s.id + '">That\'s me</button> ' +
        '<button type="button" class="btn" data-react="not-me" data-id="' + s.id + '">Not me</button> ' +
        '<button type="button" class="btn" data-delete="' + s.id + '">Delete</button></p>';
      revs.forEach(function (r) {
        h += '<div class="compare"><p><b>' + esc(r.reviewer || "Peer") + " — " + reviewAverage(r) + "/5</b> " +
          RUBRIC.map(function (d) { return esc(d.label) + " " + r.scores[d.id]; }).join(" · ") + "</p>" +
          (r.strength ? "<p>Strength: " + esc(r.strength) + "</p>" : "") +
          "<p>Fix: " + esc(r.fix) + "</p></div>";
      });
      h += '<form class="peer-review" data-id="' + s.id + '"><h4>Peer-check this reading</h4>' +
        '<label>Your name<input name="reviewer" maxlength="60" value="' + esc(myName) + '"></label>' +
        RUBRIC.map(function (d) {
          return '<label>' + esc(d.label) + ' <span class="muted">' + esc(d.help) + '</span>' +
            '<select name="score-' + d.id + '">' +
            [5, 4, 3, 2, 1].map(function (n) { return '<option value="' + n + '"' + (n === 3 ? " selected" : "") + ">" + n + "/5</option>"; }).join("") +
            "</select></label>";
        }).join("") +
        '<label>One real strength<textarea name="strength" rows="2"></textarea></label>' +
        '<label>One concrete fix<textarea name="fix" rows="2" required minlength="10" placeholder="Name the rule, the evidence, and the rewrite."></textarea></label>' +
        '<p class="tiny peer-err" role="alert"></p>' +
        '<button class="btn btn-gold" type="submit">Save peer review</button></form></article>';
    });
    h += "</section>";

    /* Export / import */
    h += '<section class="peer-card"><h3>Exchange with a real peer</h3>' +
      '<p class="muted">Export copies your local submissions/reviews as JSON to send a peer. Import merges theirs here (duplicates skipped). Nothing is uploaded anywhere by this page.</p>' +
      '<textarea id="peer-io" rows="5" placeholder="Export appears here; paste a peer export here to import."></textarea>' +
      '<p><button type="button" class="btn" id="peer-export">Export</button> ' +
      '<button type="button" class="btn" id="peer-import">Import</button></p>' +
      '<p class="tiny" id="peer-io-msg" role="status"></p></section>';

    root.innerHTML = h;
    wire(root);
  }

  function rubricHtml(masterId) {
    var m = masterById(masterId); if (!m) return "";
    return '<div class="compare"><p><b>' + esc(m.name) + " rubric.</b> " + esc(m.doctrine) + "</p><ul>" +
      m.checks.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul><ul>" +
      RUBRIC.map(function (d) { return "<li><b>" + esc(d.label) + ":</b> " + esc(d.help) + "</li>"; }).join("") +
      "</ul></div>";
  }

  function wire(root) {
    var form = document.getElementById("peer-submit");
    var masterSel = form.querySelector('[name="master"]');
    var rubricBox = document.getElementById("peer-rubric");
    rubricBox.innerHTML = rubricHtml(masterSel.value);
    masterSel.addEventListener("change", function () { rubricBox.innerHTML = rubricHtml(masterSel.value); });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var fd = new FormData(form);
      var sub = { id: uid(), author: String(fd.get("author") || "").trim(),
        kind: String(fd.get("kind") || ""), master: String(fd.get("master") || ""),
        subject: String(fd.get("subject") || "").trim(), question: String(fd.get("question") || "").trim(),
        interpretation: String(fd.get("interpretation") || "").trim(), createdAt: new Date().toISOString() };
      var errs = validateSubmission(sub);
      if (errs.length) { document.getElementById("peer-submit-err").textContent = errs.join(" "); return; }
      var store = load(PEER_KEY, emptyStore()); store.submissions.push(sub); save(PEER_KEY, store);
      save(LEARN_KEY, { name: sub.author }); render();
    });
    root.querySelectorAll(".peer-review").forEach(function (f) {
      f.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var fd = new FormData(f); var scores = {};
        RUBRIC.forEach(function (d) { scores[d.id] = Number(fd.get("score-" + d.id)); });
        var rev = { id: uid(), submissionId: f.getAttribute("data-id"),
          reviewer: String(fd.get("reviewer") || "").trim(), scores: scores,
          strength: String(fd.get("strength") || "").trim(), fix: String(fd.get("fix") || "").trim(),
          createdAt: new Date().toISOString() };
        var errs = validateReview(rev);
        if (errs.length) { f.querySelector(".peer-err").textContent = errs.join(" "); return; }
        var store = load(PEER_KEY, emptyStore()); store.reviews.push(rev); save(PEER_KEY, store);
        if (rev.reviewer) save(LEARN_KEY, { name: rev.reviewer });
        render();
      });
    });
    root.querySelectorAll("[data-react]").forEach(function (b) {
      b.addEventListener("click", function () {
        var store = load(PEER_KEY, emptyStore());
        store.reactions.push({ id: uid(), submissionId: b.getAttribute("data-id"),
          value: b.getAttribute("data-react"), createdAt: new Date().toISOString() });
        save(PEER_KEY, store); render();
      });
    });
    root.querySelectorAll("[data-delete]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-delete"); var store = load(PEER_KEY, emptyStore());
        store.submissions = store.submissions.filter(function (s) { return s.id !== id; });
        store.reviews = store.reviews.filter(function (r) { return r.submissionId !== id; });
        store.reactions = store.reactions.filter(function (x) { return x.submissionId !== id; });
        save(PEER_KEY, store); render();
      });
    });
    var io = document.getElementById("peer-io"), msg = document.getElementById("peer-io-msg");
    document.getElementById("peer-export").addEventListener("click", function () {
      io.value = JSON.stringify(load(PEER_KEY, emptyStore())); io.select();
      msg.textContent = "Export ready above. Copy it and send it to your peer yourself — this page uploads nothing.";
    });
    document.getElementById("peer-import").addEventListener("click", function () {
      try {
        var incoming = JSON.parse(io.value);
        var merged = mergeImport(load(PEER_KEY, emptyStore()), incoming);
        save(PEER_KEY, merged); render();
      } catch (e) { msg.textContent = "That import is not valid peer JSON. Nothing was changed."; }
    });
  }

  var api = { MASTERS: MASTERS, RUBRIC: RUBRIC, GUIDELINES: GUIDELINES,
    PEER_KEY: PEER_KEY, LEARN_KEY: LEARN_KEY, masterById: masterById,
    validateSubmission: validateSubmission, validateReview: validateReview,
    reviewAverage: reviewAverage, learningProfile: learningProfile,
    recommendNext: recommendNext, mergeImport: mergeImport, emptyStore: emptyStore };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
    else render();
  }
})();
