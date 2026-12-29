/* Fate Daily School — beginner curriculum.
   History is factual summary; interpretations are modern readings in each
   tradition, not quotations. No invented quotes.
   PAUSED (Dec 24, 2026, Dot review): Module 1 free. Paid modules are
   paused while access/entitlement is built properly — no checkout link
   is published and no payment is accepted for the school.
   OWNER UNLOCK: visiting school.html?owner=1 sets a localStorage flag
   (fate-daily:school-owner:v1) that unlocks every lesson on that device;
   ?owner=0 clears it. A discreet "Owner" link in school.html points there.
   Honest limitation: this is a static site, so gating is visual/UI-level
   until entitlement is verified server-side or via store billing; that is
   exactly why paid checkout is paused rather than sold on a visual lock. */
(function () {
  "use strict";
  var SCHOOL_PRICE = "paused";
  var SCHOOL_PAUSED = true;
  /* University entitlement STRUCTURE (built 2026-12-28; activation
   * untouched — SCHOOL_PAUSED stays true and no checkout exists).
   * When enrollment is approved and a checkout is created, the buyer
   * returns with a Stripe session id and this check asks the verify
   * Worker's /school-verify endpoint whether that session is a paid,
   * active University subscription. Until then it simply answers
   * "not entitled" for any input, which is the truth. */
  var SCHOOL_WORKER_URL = "https://fate-daily-verify.fatedailyapp.workers.dev";
  function checkUniversityEntitlement(sessionId, fetchImpl) {
    if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId || "")) return Promise.resolve({ entitled: false });
    var f = fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
    if (!f) return Promise.resolve({ entitled: false });
    return f(SCHOOL_WORKER_URL + "/school-verify?session_id=" + encodeURIComponent(sessionId))
      .then(function (res) { return res.ok ? res.json() : { entitled: false }; })
      .then(function (data) { return { entitled: !!(data && data.entitled === true) }; })
      .catch(function () { return { entitled: false }; });
  }
  var SCHOOL_CHECKOUT_URL = ""; /* paused: do not publish a checkout link */
  var OWNER_KEY = "fate-daily:school-owner:v1";

  function ownerFromSearch(search) {
    if (!search) return null;
    var m = /[?&]owner=([^&#]*)/.exec(String(search));
    if (!m) return null;
    var v = decodeURIComponent(m[1]).toLowerCase();
    if (v === "1" || v === "true" || v === "yes") return true;
    if (v === "0" || v === "false" || v === "no") return false;
    return null;
  }
  function resolveOwner(search, stored) {
    var fromUrl = ownerFromSearch(search);
    if (fromUrl !== null) return fromUrl;
    return stored === "1" || stored === "true";
  }
  function detectOwner() {
    if (typeof window === "undefined") return false;
    var stored = null;
    try { stored = localStorage.getItem(OWNER_KEY); } catch (e) {}
    var fromUrl = null;
    try { fromUrl = ownerFromSearch(window.location.search); } catch (e) {}
    if (fromUrl === true) {
      try { localStorage.setItem(OWNER_KEY, "1"); } catch (e) {}
    } else if (fromUrl === false) {
      try { localStorage.removeItem(OWNER_KEY); } catch (e) {}
    }
    return resolveOwner(
      typeof window !== "undefined" && window.location ? window.location.search : "",
      stored);
  }
  var OWNER_UNLOCKED = detectOwner();
  function isLocked(mod) { return !mod.free && !OWNER_UNLOCKED; }

  function L(id, title, mins, intro, steps, compare, exercise, quiz, refs) {
    return { id: id, title: title, mins: mins, intro: intro, steps: steps,
             compare: compare, exercise: exercise, quiz: quiz, refs: refs || [] };
  }
  function Q(q, options, answer, why) {
    return { q: q, options: options, answer: answer, why: why };
  }

  var MODULES = [
  { id: "foundations", title: "Module 1 — Foundations", free: true,
    blurb: "Free preview module. What these arts are, what they are not, and the two instruments you will learn to play: the chart and the deck.",
    lessons: [
    L("f1", "What astrology and tarot actually are", 6,
      ["Astrology is a symbolic language that reads the positions of the Sun, Moon, and planets against the zodiac and the horizon as a map of character, timing, and circumstance. Tarot is a symbolic language that reads a structured deck of images — 22 trumps, 16 court cards, 40 pip cards — as a map of a situation and the people in it.",
       "Neither art fell from the sky finished. Astrology was built over roughly two thousand years, from Babylonian sky-watching to the Hellenistic birth chart to medieval and early-modern practice. Tarot began as an Italian card game in the 1400s and only became an occult and then a psychological tool centuries later. Knowing that history is not decoration: it tells you which claims are ancient, which are modern inventions, and why two masters can read the same chart or card differently.",
       "Fate Daily teaches by comparison. You will never be told there is one true reading. You will learn each notable's doctrine — what they valued, what they ignored, how they reasoned — and then compare interpretations side by side. The difference in method is the lesson."],
      ["Name the instrument: chart (astrology) or deck (tarot).",
       "Name the doctrine: whose method is reading it?",
       "Separate observation from interpretation: positions and cards first, meanings second.",
       "Compare: where do two traditions agree, where do they diverge, and why?"],
      "Ancient doctrine reads fate and timing from cosmic order. Modern doctrine reads psychology and choice from symbol. Same chart, different question — that is why interpretations differ.",
      "Write one sentence: what do you want each art to do for you — timing, self-knowledge, decisions, or story? Keep it; you will test every master against it.",
      Q("Why do two masters read the same chart differently?",
        ["One of them is always wrong", "They use different doctrines: different methods, values, and questions", "The chart changes every hour"],
        1, "Doctrine — method plus what it values — is what makes interpretations diverge. Comparison is how you learn.")),
    L("f2", "The sky in plain language: signs, planets, houses, aspects", 8,
      ["The zodiac is a belt of twelve signs along the Sun's yearly path. A planet's sign describes its style: Mars in Aries acts directly, Mars in Cancer protects and broods. Signs have element (fire, earth, air, water), mode (cardinal, fixed, mutable), and a traditional ruler — Mars rules Aries and Scorpio in the old scheme, Venus Taurus and Libra, and so on through the seven visible planets.",
       "The seven classical planets are the Sun, Moon, Mercury, Venus, Mars, Jupiter, and Saturn — everything visible to the naked eye. Uranus, Neptune, and Pluto were added only after telescopes (1781, 1846, 1930), which is why no ancient master mentions them. Houses are twelve divisions of the local sky from the Ascendant, the degree rising on the eastern horizon at birth; they show where in life a planet acts. Aspects are angles between planets — conjunction, sextile, square, trine, opposition — read as harmony, friction, or emphasis depending on doctrine.",
       "Your Big Three are a beginner's shorthand: Sun sign (vitality and direction), Moon sign (needs and emotional habit), Rising sign (the Ascendant's sign: approach, body, first impression). The masters in this school would start further in — with rulers, dignity, sect, and timing — and Module 3 teaches you to read their way."],
      ["Find the Ascendant and its ruler: that planet is the chart's steering wheel in Hellenistic doctrine.",
       "For each planet ask three questions: what sign (style), what house (arena), what aspects (company).",
       "Check dignity: is the planet in a sign it rules or is exalted in, or in detriment or fall?",
       "Only then interpret. Position first, story second."],
      "Whole-sign houses (Hellenistic) give each sign one house from the Ascendant. Quadrant houses (later medieval and modern) split the sky by time and can put two signs in one house. Same birth moment, different house placements — a classic doctrine difference.",
      "Open your free Fate Daily birth chart. Write down Sun, Moon, Rising, and the ruler of your Rising sign. That ruler is your first thread to follow.",
      Q("Why do Ptolemy and Valens never mention Pluto?",
        ["They kept it secret", "Pluto was not discovered until 1930; the classical scheme uses seven visible planets", "Pluto has no sign"],
        1, "The seven-planet scheme is naked-eye astronomy. Outer planets are a modern layer, not an ancient one.")),
    L("f3", "The deck in plain language: trumps, courts, pips", 8,
      ["A tarot deck has 78 cards. The 22 trumps (Major Arcana in later occult language) run from the Fool and the Magician through Death, the Tower, and the World. The 56 suit cards divide into four suits — Wands, Cups, Swords, Pentacles in the Waite-Smith naming; Batons, Cups, Swords, Coins in older Italian and Marseille decks — each with Ace through Ten (the pips) and four courts: Page, Knight, Queen, King.",
       "Here is the transgressing detail beginners miss: for its first three centuries tarot was a game, called trionfi and later tarocchi, and the trump images were a ranked parade of medieval society and fortune — pope and emperor, love and the chariot, death and the devil, star, moon, sun, world. The occult meanings, Hebrew-letter attributions, and astrological correspondences were layered on from the late 1700s onward, mostly in France and then England. A Marseille reader and a Waite reader are therefore not reading the same book of symbols, even when the card has the same name.",
       "Pip cards divide the schools most sharply. In Marseille decks the pips are patterned suit symbols, read by number, suit, and visual rhythm. In the Waite-Smith deck (1909) Pamela Colman Smith painted a scene on every pip, so beginners can read story from image. Neither is the original way; each is a doctrine."],
      ["Sort the deck into trumps, courts, and pips; count 22 + 16 + 40 = 78.",
       "For any card ask: image, number, suit, position in spread, neighbours.",
       "Ask which school you are reading in before you assign a meaning.",
       "Read the spread as a sentence, not 78 separate dictionary entries."],
      "Marseille doctrine reads pattern, number, and gaze direction. Waite-Smith doctrine reads painted scene and inherited occult keyword. Crowley-Harris doctrine reads astrological and qabalistic correspondence. Same card, three methods.",
      "Lay out the 22 trumps in order. Tell the parade as a story in one minute, out loud. That story is older than every occult meaning in this school.",
      Q("When did tarot become an occult tool rather than a game?",
        ["In ancient Egypt", "From the late 1700s, in France, centuries after the game began in Italy", "It was always only occult"],
        1, "The Egyptian-origin claim comes from Court de Gebelin in 1781. The documented deck is Italian, 1400s, and it was a game first.")),
    L("f4", "How to compare interpretations without picking a winner", 5,
      ["Fate Daily's house rule, and this school's: comparisons, not debates. When Ptolemy and a modern astrologer disagree about your Saturn, neither is crowned. You lay the interpretations side by side, name the doctrine under each, and see what each method is built to notice. Ptolemy's method notices nature, temperament, and cosmic cause. The modern method notices pattern, wound, and choice. The divergence is information.",
       "The same rule governs tarot. Etteilla's keyword system, Levi's correspondences, Smith's scenes, and Pollack's feminist and mythic readings are different instruments. A good reader knows which instrument is in their hands and says so. A beginner who mixes all of them at once gets mush; a beginner who learns them one at a time gets range.",
       "Ethics belong in foundations, not at the end. No reading in this school is medical, financial, or professional advice, and no master here guarantees an outcome. The old astrologers were often more fatalistic than we teach; the moderns are often more therapeutic than the old texts allow. You will see both, labelled."],
      ["State the question in one sentence.",
       "Read it in one doctrine, fully, before touching another.",
       "Read it in a second doctrine, fully.",
       "Write the comparison: agreement, divergence, and the method reason for each."],
      "Debate framing asks which side wins. Comparison framing asks what each doctrine sees that the other is blind to. Only the second teaches you to read.",
      "Take one placement or one card. Write two three-line interpretations in two doctrines from the lessons ahead. Label each with its master's name and method.",
      Q("What makes a comparison useful?",
        ["Declaring a winner fast", "Naming each doctrine and why its method produces its interpretation", "Averaging all readings into one"],
        1, "Method first. When you can say why they differ, you can read in either doctrine on purpose."))
    ]},
  { id: "astro-history", title: "Module 2 — Astrology: From the Chaldeans to the Moderns", free: false,
    blurb: "Five lessons of history with the details most courses skip: omen tablets, the invention of the zodiac, the Hellenistic synthesis, the Arabic and medieval transmission, Lilly's horary England, and the psychological turn.",
    lessons: [
    L("a1", "Chaldeans and Babylonians: omens, watchers, and the first zodiac", 9,
      ["The story starts in Mesopotamia, in the cities of Babylon and the priestly sky-watchers Greek writers later called Chaldeans. For well over a thousand years Babylonian scholars kept systematic records of the Moon, planets, and eclipses — the astronomical diaries — because the sky was read as the writing of the gods, and its signs concerned the king and the state: war, harvest, flood, succession. The great omen series Enuma Anu Enlil collected celestial omens in the form: if this sign appears, then this outcome for the land. This was state astrology, not personal horoscopes.",
       "Two Babylonian inventions made everything later possible. First, mathematical astronomy: by the last centuries BCE Babylonian scholars could compute planetary positions with arithmetic schemes, predicting where a planet would be, not only recording where it had been. Second, the zodiac itself: by about the fifth century BCE the ecliptic was divided into twelve equal signs of thirty degrees, replacing the older uneven constellations for calculation. Personal horoscopes appear in the same late period — clay tablets from roughly the fifth to first centuries BCE record the positions of Sun, Moon, and planets at a child's birth. The birth chart begins here, in cuneiform, before it ever reaches Greece.",
       "Notice what is absent: no houses, no Ascendant doctrine, no aspects as the Greeks would define them. The Babylonian contribution is the zodiac, planetary computation, eclipse cycles, and the idea that the moment of birth carries a readable sky. Everything else is later synthesis."],
      ["Read a Babylonian omen as conditional logic: sign, then outcome, for king and land.",
       "Separate observation (diaries), computation (schemes), and interpretation (omens).",
       "Place the zodiac where it belongs: a Babylonian mathematical grid, about 2,500 years old.",
       "Ask of any later technique: is this Babylonian, or a Greek, Persian, Arabic, or modern addition?"],
      "Babylonian doctrine reads the sky as divine writing about the collective. Hellenistic doctrine will read the same sky as a personal fate map. The instrument is inherited; the question changes.",
      "Find one headline about an eclipse this year. Rewrite it as a Babylonian omen: if the Moon is eclipsed in this month, then... Notice who the omen is for.",
      Q("What did Babylonian astrology mainly serve?",
        ["Personal self-discovery", "The king and the state: war, harvest, succession", "Dating advice"],
        1, "Omen astrology was statecraft. Personal horoscopes are a late Babylonian development, and the full birth-chart system is Hellenistic.")),
    L("a2", "The Hellenistic synthesis: Egypt, Greece, and the birth chart", 9,
      ["After Alexander's conquests, Babylonian astronomy met Egyptian calendrical and decan lore and Greek philosophy and geometry, above all in Alexandria. Out of that meeting, roughly between the second century BCE and the second century CE, came horoscopic astrology: the Ascendant or horoskopos, the twelve places (houses), aspects defined by sign relationship, planetary sect (day and night teams), dignity schemes, lots (calculated points such as the Lot of Fortune), and timing techniques such as profections and time-lords.",
       "The founding figures are partly legendary. Nechepso and Petosiris were credited with early astrological writings in the second century BCE; whether a king and priest wrote them or their names lent authority, later astrologers cited them as sources. What is documented is a flourishing of Greek astrological literature in the Roman imperial period: Manilius writing Latin didactic poetry under Augustus and Tiberius, Dorotheus of Sidon writing a verse handbook in the first century CE, Vettius Valens compiling case histories in the second, and Claudius Ptolemy systematising the theory in the Tetrabiblos, also second century.",
       "The Hellenistic chart is read whole-sign: the Ascendant's sign is the first place, the next sign the second, and so on. Planets act through the places they occupy and rule. Fate in this world is real but not simple: Valens in particular reads a life as a sequence of timed chapters, each ruled by a planet whose condition in the birth chart decides how that chapter goes."],
      ["Cast the chart whole-sign from the Ascendant.",
       "Identify sect: day chart (Sun above horizon) or night chart; note which planets are in sect.",
       "Find each planet's ruler and dispositor chain back to a final dispositor if one exists.",
       "Read places by topic: first body and life, seventh partners, tenth career and reputation, and so on."],
      "Hellenistic doctrine is place-based and fate-and-timing centred. Modern doctrine is aspect-and-psychology centred. A Hellenistic reader asks what will happen and when; a modern reader asks what pattern is repeating and how to work with it.",
      "Take your chart. Mark the Ascendant sign, count whole-sign places to your Sun and Moon, and write what topics those places govern.",
      Q("What does horoskopos mean in the Hellenistic system?",
        ["The Sun sign", "The Ascendant: the degree and sign rising on the eastern horizon", "A daily newspaper column"],
        1, "The rising degree anchors the twelve places. Sun-sign columns are a twentieth-century newspaper invention.")),
    L("a3", "Persian, Arabic, and medieval transmission: the art is preserved and extended", 8,
      ["When the Roman world fractured, astrology's centre of gravity moved east. Sasanian Persian astrologers translated and developed Greek and Indian material; after the rise of Islam, scholars in Baghdad and beyond translated Greek, Persian, and Syriac works into Arabic and pushed the art forward — in astronomy, in chart technique, and in new branches such as interrogations (horary questions) and elections (choosing a moment to begin). Abu Ma'shar, working in ninth-century Baghdad, became the most influential astrologer of the medieval world in both Arabic and Latin translation.",
       "The return to Latin Europe came through translation, especially in twelfth-century Spain and Sicily, where Arabic works — including Ptolemy in Arabic dress and Abu Ma'shar's introductions — were rendered into Latin. Medieval European astrology then lived inside universities and medicine: physicians cast charts for illness and crisis days, and the doctrine of the four humours tied planetary temperament to the body. Guido Bonatti in the thirteenth century compiled the medieval art into a vast summa that later astrologers, including Lilly, mined.",
       "Two doctrinal shifts matter for beginners. First, quadrant house systems gain ground over whole-sign, so house cusps cut through signs. Second, aspect orbs, planetary hours, and horary rules are elaborated into detailed judgement procedures. When you meet a technique, ask which layer it belongs to: Babylonian grid, Hellenistic places, Arabic interrogation, medieval medicine, or modern psychology."],
      ["Trace one technique through the layers before you use it.",
       "Distinguish natal (birth), horary (question), electional (chosen moment), and mundane (world) astrology.",
       "Note the house system in use; it changes placements and therefore readings.",
       "Credit the transmission: Greek to Persian to Arabic to Latin is why the texts survive."],
      "Medieval doctrine reads the chart inside a humoral, medical, and providential cosmos. Hellenistic doctrine reads it inside fate and fortune. The techniques overlap; the worldview under them has moved.",
      "Pick one word you use — horary, election, aspect, dignity — and write which culture and century gave it to you.",
      Q("How did Greek astrology reach medieval Europe?",
        ["It never left", "Largely through Persian and Arabic translation and development, then Latin translation in Spain and Sicily", "Through newspaper columns"],
        1, "The Arabic centuries preserved and extended the art. Abu Ma'shar is the bridge figure you will meet in Module 3.")),
    L("a4", "William Lilly and the English horary flowering", 8,
      ["In seventeenth-century England astrology was a public, printed, political art, and William Lilly (1602-1681) was its most famous practitioner. His Christian Astrology (1647) is the great English textbook: it teaches chart calculation, natal judgement, and above all horary — answering a specific question from a chart cast for the moment the question is understood. Lilly practised through civil war, plague, and fire, published annual almanacs, and was consulted across society.",
       "Horary doctrine is strict, and that strictness is the teaching. The querent is the first house and its ruler; the quesited — the person or thing asked about — is assigned a house by topic. The Moon co-signifies the querent and shows the flow of events by the aspects it makes before leaving its sign. Perfection, prohibition, translation and collection of light, reception between rulers: these are judgement rules for whether the matter comes together, is blocked, or is brought about by a third party. Considerations before judgement warn when a chart may not be radical — fit to judge — at all.",
       "Lilly also shows the art under pressure: astrology attacked by the new science, defended as natural philosophy, and entangled with politics and prophecy. Within a century, elite European astrology collapsed, surviving in almanacs and popular practice until its nineteenth and twentieth-century revivals."],
      ["State the horary question in one sentence; assign querent and quesited houses.",
       "Identify the rulers of those houses and the Moon's next aspects.",
       "Judge perfection: applying aspect with reception, or prohibition and frustration.",
       "Answer the question asked, in the terms asked. Horary is not a birth-chart reading."],
      "Horary doctrine answers a bounded question with rules of perfection. Natal doctrine reads a whole life pattern. Modern psychological doctrine reads inner process. Using one where another belongs is the beginner's classic error.",
      "Write three questions. Sort them: natal, horary, electional. Notice how the sorting already changes the method.",
      Q("In horary, who does the Moon co-signify?",
        ["The astrologer", "The querent, and the flow of the matter by its applying aspects", "Nobody"],
        1, "The Moon's applying aspects narrate how the matter unfolds. That is core Lilly doctrine."),
      [{ label: "Lilly, Christian Astrology (1647) — read it entire in the Archives", href: "archives.html#christian-astrology" }]),
    L("a5", "Revival and the modern turn: theosophy, psychology, and the newspaper Sun sign", 8,
      ["Astrology's modern revival began in nineteenth-century England with figures such as Alan Leo, who popularised a theosophically coloured, character-centred astrology and helped spread the idea that the chart describes the soul's tendencies. In the twentieth century, psychological astrologers — Dane Rudhyar most influentially, then Liz Greene, Howard Sasportas, and many others — reframed the chart as a map of psyche and growth, drawing on Jungian language: complexes, individuation, the shadow. Prediction softened into pattern; fate softened into potential.",
       "Meanwhile the Sun-sign column, popularised in newspapers in the 1930s, taught the public that astrology meant twelve monthly forecasts. It is the youngest and thinnest layer of the art, and the one most beginners arrive with. The late twentieth and early twenty-first centuries then recovered the older layers: translations of Valens, Dorotheus, and other Hellenistic and medieval authors made whole-sign houses, sect, lots, and profections available again, and traditional and modern astrologers now argue — or, in this school, compare — with the sources open.",
       "Your job as a beginner is not to pick a century. It is to know which century you are reading in at any moment, and to say so. That honesty is the difference between doctrine and mush."],
      ["Label every technique with its layer: Babylonian, Hellenistic, medieval, Lilly, modern psychological, Sun-sign popular.",
       "Read one placement twice: once for fate and timing, once for psychology and choice.",
       "Notice what each layer cannot say. That boundary is part of the doctrine.",
       "Keep the comparison written. Memory blends; paper separates."],
      "Modern doctrine asks what the chart means for growth. Traditional doctrine asks what the chart portends and when. Fate Daily compares both, labelled, on the same person.",
      "Write your Sun-sign column for this week in two lines. Then write what a Hellenistic reader would need before saying anything at all.",
      Q("How old is the newspaper Sun-sign column?",
        ["Two thousand years", "Roughly a century: popularised in the 1930s", "Babylonian"],
        1, "It is the youngest layer. The chart tradition behind it is far older and far richer."))
    ]},
  { id: "astrologers", title: "Module 3 — The Six Astrologers: How Each One Reads", free: false,
    blurb: "One lesson per notable: Ptolemy, Vettius Valens, Dorotheus of Sidon, Manilius, Abu Ma'shar, and William Lilly — biography, doctrine, and a step-by-step reading method you can practise.",
    lessons: [
    L("s1", "Ptolemy: nature, temperament, and cosmic cause", 9,
      ["Claudius Ptolemy worked in second-century Alexandria, the same city and century as Valens, but with opposite intent. Where Valens collected cases, Ptolemy built theory. His Tetrabiblos — four books — grounds astrology in natural philosophy: the planets act through their qualities of hot, cold, wet, and dry; signs, aspects, and dignities follow from that physics. It became the most authoritative astrological text in the Greek, Arabic, and Latin worlds for well over a thousand years.",
       "Ptolemaic reading starts from temperament and the quality of the whole chart: the Ascendant and its ruler, the Moon, the ruler of the chart, the mixture of elements and qualities, then topics in order — parents, siblings, length of life, body, character, fortune, career, marriage, children, travel, death. He is notably restrained about some popular techniques and sceptical of others; his astrology aims to be a science of celestial influence, not a bag of omens. His bounds (terms) scheme and his aspect doctrine shaped everyone after him, even those who disagreed.",
       "Read like Ptolemy and you slow down. Before any prediction you ask: what is this person's nature, what mixture made them, and what causes are acting? Character and constitution first; events as the unfolding of nature in time."],
      ["Determine temperament from Ascendant, Moon, Ascendant ruler, and season/quality mixture.",
       "Identify the chart ruler and the dominant planets by dignity and angularity.",
       "Work topics in order, judging each from its significators and their condition.",
       "Explain by quality and cause: hot, cold, wet, dry; benefic and malefic natures."],
      "Ptolemy reads cause and nature; Valens reads timed chapters and fortune. Ptolemy systematises, Valens testifies from cases. Compare them on the same chart and you feel theory versus practice.",
      "Write a Ptolemaic paragraph on your chart: temperament first, one dominant planet, no events predicted. Notice the discipline.",
      Q("What grounds Ptolemy's astrology?",
        ["Dream interpretation", "Natural philosophy: planetary qualities of hot, cold, wet, and dry acting as causes", "Tarot correspondences"],
        1, "The Tetrabiblos is a physics of influence. That is why it ruled textbooks for a millennium."),
      [{ label: "Ptolemy, Tetrabiblos, Book I — read it entire in the Archives", href: "archives.html#tetrabiblos@BOOK THE FIRST" }]),
    L("s2", "Vettius Valens: time-lords and the chapters of a life", 9,
      ["Vettius Valens, a practising astrologer of the second century CE who travelled and collected charts, left the Anthologies — nine books of technique and worked examples, including well over a hundred example nativities. He is the closest thing antiquity gives us to a working professional's notebook: lots, profections, zodiacal releasing, eminence, illness, marriage, and the fortunes of specific lives, with honest admissions where techniques failed him.",
       "His signature method is timing by time-lords. In annual profections the Ascendant advances one sign per year of life, and the ruler of the profected sign becomes lord of the year, activated along with its natal condition. In zodiacal releasing, periods are handed from sign to sign from the Lot of Fortune or Spirit, with sub-periods inside them; the quality of each period follows the condition of its sign's ruler in the birth chart. A life, for Valens, is a book of chapters, and the natal chart tells you how each chapter's ruler is placed to deliver.",
       "Read like Valens and you ask two questions in order: what is promised in the birth chart, and when is it activated? A strong planet in a quiet period does little; a damaged ruler in its own period dominates the year."],
      ["Judge the natal promise: sect, dignity, place, and lots of Fortune and Spirit.",
       "Profect the Ascendant one sign per year; name the lord of the year.",
       "Check that ruler's natal condition: place, dignity, aspects, sect.",
       "Read the year as that planet's chapter. Then compare with transits only secondarily."],
      "Valens reads timing from inside the birth chart. Modern transit reading watches today's sky hitting the chart from outside. Both time events; the direction of the mechanism is reversed.",
      "Profect your Ascendant to your current age. Name your lord of the year and write how that planet sits in your chart. Does the year feel like its chapter?",
      Q("In annual profections, what advances one sign per year?",
        ["The Sun", "The Ascendant, making the profected sign's ruler lord of the year", "The Moon"],
        1, "One sign per year from the Ascendant. The ruler of that sign runs the year, for better or worse by its natal condition.")),
    L("s3", "Dorotheus of Sidon: the verse handbook and the lots", 8,
      ["Dorotheus of Sidon wrote in the first century CE a didactic poem on astrology in five books, surviving most completely in an Arabic translation of a Persian version — a transmission history that itself teaches how this art travelled. Book by book it covers nativities, marriage, children, illness, travel, and interrogations, and it is one of our earliest full sources for the lots, the calculated points that distribute topics across the chart.",
       "Dorothean reading is topical and lot-driven. For each area of life there are significators and a lot: Fortune for body and livelihood, Spirit for action and intention, and lots for marriage, children, and more, each computed from Ascendant, Sun, Moon, or planets by day-night formula. The lot's sign, its ruler, and planets aspecting it judge the topic. He is also a key source for triplicity rulers — the elemental rulers by day and night that share governance of signs and of life periods.",
       "Read like Dorotheus and you become systematic about topics. No vague whole-chart impression: name the topic, find its significators and its lot, judge their condition, then speak."],
      ["Name the topic precisely: marriage, children, livelihood, illness, travel.",
       "Find the topic's house, significators, and lot; note day or night formula.",
       "Judge the lot's ruler: dignity, place, aspects, sect, triplicity support.",
       "Synthesise significators before concluding. One testimony is a hint, not a judgement."],
      "Dorotheus distributes life into topics with lots. Ptolemy unifies life under temperament and cause. Topic-first versus nature-first is a real doctrine difference you can practise.",
      "Compute your Lot of Fortune (Ascendant + Moon - Sun by day; reversed by night, in zodiacal longitude). Note its sign and ruler. What topic does that ruler govern in your chart?",
      Q("What is a lot in Hellenistic astrology?",
        ["A lottery number", "A calculated point, from Ascendant and planets by formula, that signifies a topic", "A house cusp"],
        1, "Lots are computed points. Fortune and Spirit are the most used; Dorotheus gives lots for many topics.")),
    L("s4", "Manilius: the poem of fate and the first house doctrine", 8,
      ["Marcus Manilius wrote the Astronomica, a Latin poem in five books, under Augustus and Tiberius at the turn of the era — the earliest surviving comprehensive astrological text in Latin, and one of the earliest anywhere to describe the twelve places in detail. He writes as a poet-philosopher: the universe is ordered, fate governs, and astrology is the knowledge of that order. His famous stance, in paraphrase, is that fate rules the world and all things stand by fixed law.",
       "Manilian reading is place-centred and fate-forward. The twelve places (templa) each govern a domain, planets in them act by their natures, and the chart is a map of a destined life more than a menu of choices. He also preserves early material on decans — the ten-degree faces of the signs inherited through Egyptian lore — and on the lots, sometimes in forms that differ from later standard doctrine, which makes him precious evidence for the art still in formation.",
       "Read like Manilius and you feel the oldest surviving voice of the system: reverent, deterministic, architectural. Then compare him with a modern psychological reading of the same chart and you have the full arc of the tradition in two paragraphs."],
      ["Lay out the twelve places whole-sign from the Ascendant.",
       "Read each occupied place by its planets' natures: benefic, malefic, sect, dignity.",
       "Note decan rulers for Ascendant, Sun, and Moon as a secondary testimony.",
       "State the fate reading plainly, then write the modern choice reading beside it."],
      "Manilius reads a destined architecture. Modern doctrine reads a developing psyche. Fate Daily does not make you choose; it makes you able to do both and label each.",
      "Write one Manilian sentence about your tenth place and one modern sentence about the same placement. Keep both. That pair is the school in miniature.",
      Q("Why does Manilius matter to historians of astrology?",
        ["He invented the telescope", "His Astronomica is the earliest surviving comprehensive Latin astrology, with early house and decan doctrine", "He wrote Sun-sign columns"],
        1, "Turn of the era, Latin, poetic, deterministic — and a primary source for the places while doctrine was still forming.")),
    L("s5", "Abu Ma'shar: the great systematiser of the medieval art", 8,
      ["Abu Ma'shar al-Balkhi (787-886), working in Baghdad, was the most celebrated astrologer of the medieval world. His Great Introduction to Astrology systematised the art's principles — natures, dignities, houses, lots, aspects, and the philosophical defence of astrology — and in Latin translation it taught Europe for centuries. He also wrote on historical astrology: the great conjunctions of Jupiter and Saturn and their cycles as markers of dynasties and religions, an idea that shaped mundane astrology ever since.",
       "His reading method is encyclopaedic and principled. Every judgement rests on first principles stated openly: the natures of planets and signs, the hierarchy of dignities, the division of topics among houses and lots, and timing by profection, direction, and revolution of the year. Where Valens testifies from cases, Abu Ma'shar builds the complete system in which cases make sense. Medieval and Renaissance astrologers learned the art substantially through him, whether they knew his name or only his Latin shadow.",
       "Read like Abu Ma'shar and you check your principles before your conclusions. If a judgement cannot be traced back to nature, dignity, place, and timing, it is not yet a judgement."],
      ["State the principle before the judgement: nature, dignity, place, lot, timing.",
       "Use the full dignity scheme: domicile, exaltation, triplicity, bound, face.",
       "Time by profection and annual revolution together, not by transits alone.",
       "For world questions, check the great-conjunction cycle you are inside."],
      "Abu Ma'shar systematises and defends; Valens exemplifies and confesses. System versus casebook is the medieval-versus-Hellenistic feel, and both are needed.",
      "Take one judgement you have made about your chart. Rewrite it as Abu Ma'shar would require: principle, dignity, place, timing, then conclusion.",
      Q("What is Abu Ma'shar especially famous for besides the Great Introduction?",
        ["Inventing tarot", "Historical astrology of Jupiter-Saturn great conjunctions", "The first newspaper column"],
        1, "Great-conjunction cycles as historical markers are his signature legacy in mundane astrology.")),
    L("s6", "William Lilly: horary judgement, step by step", 9,
      ["William Lilly's Christian Astrology (1647) teaches the complete art as practised in seventeenth-century England, and its second book — horary — is still the foundation text for question astrology in English. Lilly is practical, procedural, and unembarrassed about rules. A horary chart is cast for the moment the astrologer understands the question; the chart is then judged like a court case, with significators for the parties and rules for whether the matter perfects.",
       "The method: assign the querent the first house and its ruler, with the Moon as co-significator. Assign the quesited its house by topic — seventh for a partner or opponent, tenth for a job or authority, second for money, fourth for property and endings, and so on, with turned houses for other people's topics. Then judge the applying aspects between the significators: conjunction, sextile, or trine with reception perfects the matter; square or opposition perfects with difficulty or not at all; prohibition by a third planet, frustration, refranation, and void-of-course Moon each have precise meanings. Essential dignity shows power to act; accidental dignity — angularity, speed, freedom from combustion — shows opportunity.",
       "Read like Lilly and your questions get sharper, because horary punishes vagueness. One question, one chart, one judgement, answered in the terms asked."],
      ["Write the question in one sentence. If you cannot, it is not yet a horary question.",
       "Assign houses: querent first, quesited by topic, turned houses where needed.",
       "List significators, their dignity, and the Moon's applying aspects in order.",
       "Judge perfection, prohibition, or frustration. Answer plainly, with timing from aspect degrees."],
      "Lilly judges a bounded matter by rules of perfection. A modern reader explores feelings around the matter. Both have value; only Lilly's method answers will it happen, and when.",
      "Take a real question in your life. Assign its houses on paper before casting anything. Notice how much of horary is correct assignment.",
      Q("What perfects a horary matter?",
        ["A pretty chart", "An applying aspect between querent and quesited significators, ideally with reception", "The astrologer's intuition alone"],
        1, "Perfection by aspect and reception is the engine of Lilly's judgement. Everything else modifies it."))
    ]},
  { id: "chart-mechanics", title: "Module 4 — Chart Mechanics: Houses, Nodes, Aspects, Dignities", free: false,
    blurb: "The working parts beginners ask about most: all twelve houses and their rulers, whole-sign versus quadrant houses, the North and South Nodes (Rahu and Ketu), aspects and orbs, and essential and accidental dignity — each read in ancient and modern doctrine, side by side.",
    lessons: [
    L("h1", "The twelve houses: what each place governs", 10,
      ["Houses, called places in Hellenistic astrology, are the twelve divisions of the local sky counted from the Ascendant. A planet's sign describes its style; its house describes the arena of life where it acts. Mars in Aries is direct by nature; Mars in Aries in the tenth house spends that directness on career and reputation, while the same Mars in the fourth spends it at home and on family ground. Sign without house is character without a stage.",
       "The twelve topics, in order: 1st, body, life, appearance, and approach; 2nd, money, possessions, livelihood, and what sustains you; 3rd, siblings, neighbours, short journeys, messages, and everyday learning; 4th, home, parents and roots, land, endings, and what is hidden below; 5th, children, pleasure, romance, games, and creative making; 6th, work routine, service, health habits, employees, and small animals; 7th, partners, marriage, contracts, open opponents, and the other person across the table; 8th, shared money, debts, inheritance, sex and merging, crisis, and death; 9th, long journeys, higher learning, philosophy, religion, law, and divination; 10th, career, reputation, authority, public action, and the mother or father depending on tradition; 11th, friends, groups, allies, hopes, and gains through others; 12th, isolation, hospitals and confinement, hidden enemies, undoing, and what works behind the scenes.",
       "Ancient doctrine weights the houses by their relationship to the Ascendant. Angular houses — 1st, 4th, 7th, 10th — are strongest and most visible. Succedent houses — 2nd, 5th, 8th, 11th — follow the angles and hold resources. Cadent houses — 3rd, 6th, 9th, 12th — fall away from the angles; planets there act more quietly or indirectly, and the 6th, 8th, and 12th were traditionally called difficult places because they do not aspect the Ascendant by a major aspect. Modern doctrine keeps the topics, softens the difficulty language, and reads the 6th as health and routine, the 8th as intimacy and transformation, and the 12th as the unconscious and retreat. Same twelve rooms, different lighting."],
      ["Count whole-sign places from the Ascendant sign: that sign is the 1st, the next sign the 2nd, and so on around.",
       "For each planet, write sign (style), house (arena), and ruler of that house (who manages the arena).",
       "Mark angular, succedent, and cadent placements; angular planets speak loudest.",
       "Read an empty house by its ruler: where the ruler sits is where that topic is handled. Empty never means absent."],
      "Hellenistic doctrine reads houses as places of fortune and topic, weighted by angularity and aspect to the Ascendant. Modern doctrine reads them as psychological arenas of experience. The topic list is shared; the judgement of difficult houses is where they part.",
      "Write your twelve house signs in order. Beside each, note any planets there and the house ruler's sign and house. Circle the angular houses. That page is your chart's floor plan.",
      Q("A house with no planets in it means what?",
        ["That area of life does not exist for you", "Read it by its ruler: the ruler's sign and house show where the topic is handled", "It is always a bad house"],
        1, "Empty houses are read through their rulers. Every chart has all twelve topics; planets only show where the emphasis falls.")),
    L("h2", "Whole-sign versus quadrant houses, and house rulers", 9,
      ["Two families of house division dominate practice, and beginners must know which one a chart is using before reading a single placement. Whole-sign houses, the Hellenistic standard recovered by the traditional revival, give each sign exactly one house: the Ascendant's sign is the whole 1st house, the next sign the whole 2nd, regardless of the Ascendant degree. Quadrant houses — Placidus, Koch, Regiomontanus, Campanus, and their kin, developed through medieval and early-modern practice — divide the sky by time or space between the Ascendant and Midheaven, so cusps fall inside signs, houses vary in size, and a sign can be intercepted, contained whole inside one house with no cusp of its own.",
       "The practical difference is placement. A planet at 2 degrees of the Ascendant's sign is in the 1st house whole-sign, but may fall in the 12th house in a quadrant chart if the Ascendant degree is later in the sign. Neither is a misprint; they are different doctrines answering slightly different questions. Whole-sign reading keeps sign, house, and ruler in clean alignment and matches how Valens and Dorotheus actually judged. Quadrant reading ties houses to the angles by degree, which horary and later natal practice — Lilly included, with Regiomontanus houses — built its rules upon. Equal-house systems sit between: cusps every thirty degrees from the Ascendant degree.",
       "Whichever system you use, the ruler method is the same. Each house is managed by the traditional ruler of its sign — or, in quadrant charts, of the sign on its cusp. Follow that ruler to its own sign and house: a 7th-house ruler in the 10th ties partnership to career and public life; a 2nd-house ruler in the 8th ties income to shared money and other people's resources. Chains of rulers, and planets ruling two houses at once in the traditional scheme, are how a chart's topics braid together. Modern rulers add Uranus for Aquarius, Neptune for Pisces, and Pluto for Scorpio; traditional doctrine keeps Saturn, Jupiter, and Mars. State which rulership scheme you are using, every time."],
      ["Check the house system printed on the chart before interpreting any placement.",
       "List each house, its sign or cusp sign, and its traditional ruler.",
       "Follow each ruler to its house; write the braid in one line, such as 7th ruler in 10th: partner and career linked.",
       "If a placement changes house between whole-sign and quadrant, read both and label the doctrine. Do not average them."],
      "Whole-sign doctrine aligns sign, place, and ruler for topical judgement in the Hellenistic manner. Quadrant doctrine aligns houses to the angles by degree for horary and later natal judgement. The same planet can change arena between systems — that is a method difference to name, not an error to hide.",
      "Cast your chart both ways, whole-sign and Placidus. List every planet that changes house. For one of them, write both readings, labelled by system.",
      Q("In whole-sign houses, what is the 1st house?",
        ["Thirty degrees from the Ascendant degree", "The entire sign of the Ascendant, whatever degree rises", "The house containing the Sun"],
        1, "Whole-sign: Ascendant sign is the 1st place, next sign the 2nd. Quadrant systems cut cusps by degree instead.")),
    L("n1", "The Nodes: North and South, Rahu and Ketu, ancient and modern", 10,
      ["The lunar nodes are not planets and not bodies. They are the two points where the Moon's orbit crosses the ecliptic, the Sun's apparent path. The North Node is where the Moon crosses northward; the South Node, exactly opposite, where it crosses southward. Eclipses happen near the nodes, which is why every tradition that tracked eclipses — Babylonian, Hellenistic, Indian — marked them. The nodes move backward through the zodiac, completing a circuit in about 18.6 years, so a whole generation shares a nodal sign axis while the house axis remains personal.",
       "Ancient doctrine is more restrained than modern node talk. Hellenistic and medieval astrologers called the North Node the Head of the Dragon and the South Node the Tail of the Dragon. The Head was generally treated as increasing and benefic-leaning, the Tail as decreasing and malefic-leaning: a planet with the North Node gains, with the South Node diminishes, and eclipses near a natal point were read as significant disturbances or turning points. The nodes themselves were not usually read as a life-purpose axis. In Indian astrology the nodes are full grahas, shadow planets: Rahu, the North Node, signifies appetite, ambition, foreignness, and worldly hunger that is never quite satisfied; Ketu, the South Node, signifies detachment, spirituality, loss, and liberation. Rahu and Ketu are read by sign, house, ruler, and aspect with the same seriousness as planets.",
       "Modern Western doctrine, especially evolutionary astrology, reads the axis as a soul story: South Node as past pattern, comfort zone, and skills carried in; North Node as growth direction, the unfamiliar territory the life is meant to develop. That reading is powerful for many people and it is modern — a twentieth-century psychological and reincarnational layer, not a Hellenistic one. Read the nodes well by keeping the layers separate: astronomy first, then Head-and-Tail increase and decrease, then Rahu and Ketu appetite and detachment, then the modern growth axis. In every layer, judge the nodes by their rulers and the planets conjunct them; a node alone, without its ruler's condition, says very little."],
      ["Find the nodal axis: signs opposite each other, houses opposite each other. Read it as one axis, never two separate points.",
       "Name the rulers of both nodal signs and judge their sign, house, dignity, and aspects. The rulers carry the story.",
       "Note any planet within a few degrees of either node; that planet is emphasised, eclipsed, hungry, or released depending on doctrine.",
       "Read the axis in two labelled layers: ancient Head and Tail, increase and decrease; modern South comfort and North growth. Compare, do not blend."],
      "Ancient doctrine: Head increases, Tail decreases, eclipses disturb, Rahu hungers, Ketu detaches. Modern doctrine: South Node is the past pattern, North Node the growth direction. Same axis, different question — fate and appetite versus development and choice.",
      "Write your nodal axis by sign and house. Find both rulers. Write one ancient sentence and one modern sentence about the axis, labelled. Notice which one you actually believe, and why.",
      Q("What are the lunar nodes, astronomically?",
        ["Two small planets beyond Saturn", "The points where the Moon's orbit crosses the ecliptic, near which eclipses occur", "The Moon's highest and lowest points each month"],
        1, "Nodes are crossing points, not bodies. Their eclipse connection is why ancient traditions marked them.")),
    L("a6", "Aspects: angles, orbs, applying and separating", 9,
      ["Aspects are the recognised angles between planets. The five major aspects of the classical scheme are conjunction (same place, 0 degrees), sextile (60), square (90), trine (120), and opposition (180). Trines and sextiles were read as harmonious — planets in signs of compatible element seeing each other kindly. Squares and oppositions were read as friction and confrontation. Conjunction blends natures for better or worse by the planets involved. The quincunx (150) and semi-sextile (30) are minor in classical doctrine — signs that do not see each other by a major aspect — though modern practice often reads the quincunx as an adjustment aspect in its own right.",
       "Two technical ideas turn aspect lists into judgement. Orb is how far from exact an aspect can be and still count; traditional practice often used orbs by planet — the Sun and Moon wider, Mercury narrower — or judged by whole sign, so any two planets in trine signs aspect each other regardless of degree, with exactness showing strength. Modern practice commonly uses fixed degree orbs, wider for conjunctions and oppositions, narrower for sextiles. Applying and separating describe direction: a faster planet moving toward exact aspect is applying, and the matter is building; moving away, it is separating, and the matter is past or dissolving. Horary judgement, Lilly's art, runs almost entirely on applying aspects of the Moon and significators.",
       "Aspects also carry reception: if a planet aspects another from a sign that other planet rules or is exalted in, it receives it, and the aspect works with hospitality instead of hostility. A square with reception can accomplish what a trine without it only promises. That single refinement — aspect plus reception plus dignity — is the difference between beginner keyword reading and traditional judgement."],
      ["List aspects by type first, then mark each applying or separating by which planet is faster.",
       "Note orb: exact aspects dominate a chart; wide ones whisper. State your orb scheme.",
       "Check reception on every important aspect: is either planet in the other's domicile or exaltation?",
       "Read the aspect by the planets' natures and houses, not by angle alone. A trine between malefics is not simply good."],
      "Classical doctrine aspects by sign and judges by nature, dignity, and reception. Modern doctrine aspects by degree and orb and judges by psychological dynamic. Exactness matters in both; what an aspect is for differs.",
      "Take your closest aspect by degree. Write it three ways: angle only, then with houses, then with dignity and reception. Watch the reading sharpen each time.",
      Q("An applying aspect means what?",
        ["The planets are moving apart", "The faster planet is moving toward exact aspect; the matter is building", "The aspect is out of orb"],
        1, "Applying builds, separating dissolves. Horary judgement depends on that direction.")),
    L("d1", "Dignities: essential strength, accidental strength, and condition", 9,
      ["Dignity is the traditional measure of a planet's condition — how well placed it is to do its job. Essential dignity is strength by sign: domicile, the sign it rules, strongest; exaltation, the sign where it is honoured; triplicity, rulership of its element by day or night; bound or term, a subdivision of the sign; and face or decan, the ten-degree third. A planet in its domicile is a householder at home; exalted, an honoured guest; in triplicity, bound, or face, progressively smaller shares of authority. Opposite domicile is detriment, opposite exaltation is fall: the planet is in foreign or hostile territory and must work through its dispositor, the ruler of the sign it occupies.",
       "Accidental dignity is strength by circumstance: angular house placement, direct and swift motion, rising before the Sun or free of its beams, and good aspects increase a planet's power to act; cadent placement, retrograde motion, combustion — within about eight degrees of the Sun — and hard aspects from malefics decrease it. Sect belongs here too: a day planet in a day chart, in a sign of its own team, acts more cleanly than the same planet out of sect. A planet with no essential dignity at all is peregrine, a wanderer dependent on its dispositor and its aspects for direction.",
       "Medieval astrologers scored dignities in points and summed them. Use scores, if at all, as a sorting aid, never as the judgement. The real skill is qualitative: this Mars in Scorpio in the tenth, in sect, applying to Jupiter with reception, can deliver; that Mars in Cancer in the twelfth, combust and square Saturn, struggles and hides. Same planet, opposite condition, opposite reading. Dignity is how traditional doctrine avoids one-size-fits-all planet meanings, and it is the first thing modern keyword reading usually drops."],
      ["For each planet, check domicile, exaltation, triplicity, bound, and face; note detriment or fall.",
       "Add accidental condition: angular or cadent, direct or retrograde, combust or free, in sect or out.",
       "Follow the dispositor of any weak planet; its ruler shows who must help it act.",
       "Judge the planet's ability to deliver its house topics from condition, not from its name alone."],
      "Traditional doctrine judges condition before meaning: a dignified malefic can help, a debilitated benefic can fail to. Modern doctrine often reads planet and sign as fixed psychology. Dignity is the doctrine difference that changes verdicts most.",
      "Score your chart ruler and your Moon for essential and accidental dignity in words, not numbers. Write what each planet can and cannot easily do.",
      Q("A planet in detriment is in what condition?",
        ["The sign it rules", "The sign opposite its domicile, weakened and dependent on its dispositor", "Retrograde"],
        1, "Detriment is opposite domicile, fall opposite exaltation. Condition, not character, is what dignity measures."))
    ]},
  { id: "tarot-history", title: "Module 5 — Tarot: From Mamluk Cards to the Modern Deck", free: false,
    blurb: "Six lessons: Mamluk origins, Visconti-Sforza trionfi, Marseille pattern, the occult turn, the Golden Dawn, and the twentieth-century explosion.",
    lessons: [
    L("t1", "Mamluk cards: the suit system arrives in Europe", 7,
      ["Playing cards reached Europe from the Mamluk world of Egypt in the late 1300s. Surviving Mamluk cards and fragments show a suit system of Cups, Coins, Swords, and Polo-sticks, with court figures and pip cards bearing calligraphic mottoes. European makers adapted polo-sticks, unfamiliar in Italy, into batons or staves — the ancestor of Wands. The four-suit, court-and-pip structure of tarot is therefore older than tarot itself and travelled through trade and contact, not through temples.",
       "This matters because the most repeated tarot origin story — ancient Egypt, the Book of Thoth, Roma caravans carrying secret wisdom — is an eighteenth-century invention with no documentary support. The documented story is more interesting: Islamic card craft, Italian court workshops, French pattern-makers, Parisian occultists, a London magical order, and two women artists, Pamela Colman Smith and Lady Frieda Harris, who painted the two most influential modern decks.",
       "Hold both truths as a reader: the symbols have gathered real layers of meaning over six centuries, and the layers have dates. A meaning from 1781 or 1909 is not a meaning from 1450, and honest reading knows which layer it is using."],
      ["Name the four suits in Mamluk, Italian, Marseille, and Waite-Smith forms.",
       "Date every claim: game layer, occult layer, psychological layer.",
       "Treat origin myths as history of the occult revival, not history of the cards.",
       "Read pips knowing they began as suit cards in a trick-taking game."],
      "Game doctrine reads cards by rank, suit, and trick value. Occult doctrine reads them by correspondence and symbol. The deck carries both histories at once.",
      "Write the four suits in all four namings from memory. That small fluency marks you as a reader who knows the deck's travels.",
      Q("Where did Europe's suit system come from?",
        ["Ancient Egyptian temples", "Mamluk Egypt, adapted by European makers in the late 1300s", "Atlantis"],
        1, "Cups, Coins, Swords, and Polo-sticks became Cups, Coins/Pentacles, Swords, and Batons/Wands.")),
    L("t2", "Visconti-Sforza and the trionfi: tarot is invented as a game", 8,
      ["Tarot proper was invented in northern Italy in the early-to-mid 1400s, when a fifth suit of picture trumps — trionfi, triumphs — and a Fool were added to the ordinary pack for a trick-taking game. The most famous survivors are the hand-painted, gold-ground decks made for the Visconti and Sforza dukes of Milan around the 1450s. They are luxury objects: court art you could play with. No complete Visconti-Sforza deck survives; the Devil and Tower cards, among others, are missing from the best-known set and were supplied in modern reconstructions.",
       "The trump sequence is a ranked parade of the medieval world and its fortunes: Magician, Popess, Empress, Emperor, Pope, Lovers, Chariot, Justice, Hermit, Wheel of Fortune, Strength, Hanged Man, Death, Temperance, Devil, Tower, Star, Moon, Sun, Judgement, World — with local variations in order that scholars still map city by city. Read as a hierarchy, it climbs from human estates through virtues and fortune to the heavens and last things. That parade structure is the oldest interpretive key the deck itself offers, older than any keyword list.",
       "For three centuries the game, later called tarocchi in Italy and tarock in much of Europe, was played widely and is still played today in parts of France, Austria, and Italy. Divination with ordinary cards existed, but tarot-specific occultism does not appear in the record until the late 1700s."],
      ["Lay the trumps in order and read the parade: estates, virtues, fortune, heavens, judgement.",
       "Note order variations as evidence of regional game traditions, not secret doctrines.",
       "Remember the missing cards: reconstructions are modern editorial choices.",
       "Use the parade as a spread in itself: where in the climb is the querent standing?"],
      "Game doctrine ranks trumps to win tricks. Occult doctrine ranks them as a spiritual path. The Fool's Journey is a modern story told over a game structure — powerful, and datable.",
      "Tell the trump parade as a one-minute story without using any occult keywords. Then tell it again as a spiritual journey. Label each telling with its century.",
      Q("What were the trumps originally for?",
        ["Meditation only", "A fifth, permanent trump suit in a trick-taking game", "Fortune-telling in temples"],
        1, "Trionfi were added to the pack for play. The occult reading of the parade comes more than three centuries later.")),
    L("t3", "The Marseille pattern: woodcut, stencil, and the reading of pattern", 8,
      ["As printing spread, the tarot pattern that conquered France was the one modern readers call Tarot de Marseille — not from one maker or only from Marseille, but a family of woodcut, stencil-coloured decks produced in French cardmaking centres through the 1600s and 1700s. Jean Noblet in Paris around 1650 and Nicolas Conver in Marseille in 1760 are the names collectors cite. The Popess and Pope remain in the trumps, the pips are patterned suit arrangements, and the courts stare out with the famous Marseille directness.",
       "Marseille reading, revived in the twentieth century above all by Alejandro Jodorowsky and collaborators, treats the deck as a visual language: number, suit, colour, gaze direction, posture, and the rhythm of repeated shapes across a spread. A pip card is read by its geometry — the interlaced swords of the Eight, the single coin centred in the Ace — not by a memorised scene. Cards look at each other or away; courts face toward or against the action. Meaning is composed in the layout, not retrieved from a list.",
       "This is the oldest continuous tarot image tradition most readers can buy, and it predates every occult correspondence. Learning to read it teaches the eye before the memory."],
      ["Read pips by number and suit first: what does four do to Swords, to Cups?",
       "Follow gazes and posture across the spread; who looks at whom, who turns away?",
       "Count colour and shape repetition before assigning keywords.",
       "Let the layout compose the sentence; do not read cards in isolation."],
      "Marseille doctrine composes meaning visually in the spread. Waite-Smith doctrine retrieves meaning from painted scenes and keywords. Eye-first versus memory-first is the great tarot divide.",
      "Lay three Marseille pip cards. Describe only shapes, numbers, and directions for two minutes before interpreting anything.",
      Q("How are Marseille pip cards read?",
        ["By memorised scenic keywords", "By number, suit, pattern, colour, and gaze across the spread", "They are never read"],
        1, "The pips are patterned, not scenic. Composition in the layout is the Marseille method.")),
    L("t4", "The occult turn: Court de Gebelin and Etteilla invent esoteric tarot", 8,
      ["In 1781 Antoine Court de Gebelin published, in his Monde primitif, the claim that tarot was an ancient Egyptian book of wisdom — the Book of Thoth — preserved in pictures. He offered no evidence, misread the name tarot through invented Egyptian etymology, and changed tarot history forever. In the same volume the Comte de Mellet linked the 22 trumps to the 22 Hebrew letters, the correspondence on which nearly all later occult tarot is built.",
       "Jean-Baptiste Alliette, writing as Etteilla, took the next step: the first professional tarot reader known to history, author of the first book devoted to tarot divination (1785), designer of the first deck made expressly for divination, and founder of a school of interpreters. Etteilla assigned upright and reversed keywords to every card, tied the deck to astrology and the four elements, and systematised spreads. Much of what beginners now assume is simply tarot — reversed meanings, keyword lists, the reader as professional — enters history here, in revolutionary Paris.",
       "Neither man's history was true, and both men's influence was enormous. That pairing is the honest lesson: tarot occultism is a real tradition with real methods, founded on a false origin story. You can practise the methods while knowing the dates."],
      ["Separate the 1781 origin claim from the documented Italian game history.",
       "Use Etteilla's system as a system: keywords, reversals, elemental and astrological ties.",
       "Credit the professional reader role to Etteilla, not to antiquity.",
       "Ask of any correspondence: who assigned it, and when?"],
      "Etteilla reads by assigned keyword and reversal. Marseille reads by composed pattern. Keyword retrieval versus visual composition begins here as rival doctrines.",
      "Take one card. Write its Etteilla-style upright and reversed keywords, then a Marseille pattern reading. Compare what each method notices.",
      Q("Who was the first professional tarot reader and first to design a deck for divination?",
        ["Pamela Colman Smith", "Etteilla (Jean-Baptiste Alliette), in 1780s Paris", "A Visconti court painter"],
        1, "Etteilla founded professional tarot reading, keyword-and-reversal method, and the purpose-made divination deck.")),
    L("t5", "Levi, Papus, and the French occult school: correspondences become a system", 8,
      ["Eliphas Levi, the pen name of Alphonse Louis Constant, fused tarot with Kabbalah, ceremonial magic, and the doctrine of correspondences in the 1850s. For Levi the 22 trumps are keys: to Hebrew letters, to paths, to a universal symbolic alphabet in which tarot, astrology, and magic interlock. He did not publish a deck, but he gave occult tarot its intellectual architecture — the claim that the cards encode a complete initiatory system.",
       "Gerard Encausse, writing as Papus, popularised and systematised that architecture for a wider audience in the 1880s and 1890s, in works such as The Tarot of the Bohemians. The French school that followed — including Oswald Wirth's redesigned trumps — treated the Marseille images as corrupted copies of an initiatory original to be restored by correspondence. That assumption, that the old pattern hides a perfect system, drives deck redesign from Wirth to Waite to Crowley.",
       "Read in the French doctrine and every card is a node in a web: letter, number, element, planet, path. The strength is coherence; the risk is that the web, not the card in front of you, does all the talking."],
      ["Map one trump through the web: letter, number, element or planet, path.",
       "Distinguish Levi's architecture from Papus's popularisation.",
       "Notice when correspondence is illuminating the image and when it is replacing it.",
       "Keep the Marseille image in view while you apply the French system to it."],
      "French occult doctrine reads tarot as an initiatory alphabet of correspondences. Marseille doctrine reads it as a visual language. System-web versus composed image is the doctrine difference.",
      "Choose the Magician. Write its correspondences in the French scheme, then describe only what the Marseille image shows. Compare the two paragraphs.",
      Q("What did Levi contribute to tarot?",
        ["The first printed deck", "The correspondence architecture: trumps as keys to Hebrew letters, Kabbalah, and magic", "The scenic pip cards"],
        1, "Levi built the intellectual system. Scenic pips arrive later, with Smith painting for Waite.")),
    L("t6", "Golden Dawn to today: Waite-Smith, Thoth, and the modern explosion", 9,
      ["The Hermetic Order of the Golden Dawn, founded in London in 1888, absorbed the French correspondence system, revised some attributions, and trained the two figures who remade the deck. Arthur Edward Waite, with artist Pamela Colman Smith, published their deck in 1909: Smith painted scenes on all 56 suit cards, drawing in part on the fifteenth-century Sola Busca deck for pip imagery, and created the visual language most of the world now means by tarot. Waite's accompanying book is deliberately evasive; Smith's images do the teaching, which is why the deck is rightly called Waite-Smith or Rider-Waite-Smith after its publisher.",
       "Aleister Crowley, a Golden Dawn initiate turned rival, worked with artist Lady Frieda Harris from 1938 to 1943 on the Thoth deck, published only in 1969 after both their deaths. Crowley renamed several trumps, rebuilt the court and pip attributions on astrological and qabalistic lines, and wrote The Book of Thoth as its companion. Where Waite veils, Crowley specifies; where Smith narrates, Harris geometrises.",
       "From the 1970s the deck multiplied beyond counting: feminist, mythic, psychological, and themed decks, and writers such as Rachel Pollack reframed tarot as a tool of insight, story, and self-knowledge. The modern reader inherits all layers at once — game, pattern, occult system, scene, psychology — and this school's job is to let you use each layer knowingly."],
      ["Identify your deck's lineage before reading: Marseille, Waite-Smith, Thoth, or a descendant.",
       "Read Smith's scenes as narrative; read Harris's geometry as correspondence made visible.",
       "Credit the artists: Smith and Harris are authors of the modern deck, not illustrators of it.",
       "Choose the layer on purpose for each reading, and say which you chose."],
      "Waite-Smith reads story from scene. Thoth reads system from correspondence and geometry. Marseille reads pattern from layout. Three modern doctrines, three different skills.",
      "Read the same three-card spread in two lineages if you own them, or from images online in a library copy. Write where the readings diverge and why.",
      Q("Who painted the scenic pip cards that define the modern deck?",
        ["Arthur Edward Waite", "Pamela Colman Smith, for the 1909 Waite-Smith deck", "Eliphas Levi"],
        1, "Smith's scenes taught the world to read tarot by story. Naming her is part of reading honestly."))
    ]},
  { id: "tarot-masters", title: "Module 6 — The Eight Tarot Masters: How Each One Reads", free: false,
    blurb: "Etteilla, Eliphas Levi, Papus, A. E. Waite, Pamela Colman Smith, Crowley and Harris, Jodorowsky, and Rachel Pollack — method by method, step by step.",
    lessons: [
    L("m1", "Etteilla: keywords, reversals, and the professional reading", 7,
      ["Etteilla's method is the ancestor of every keyword list. Each card carries assigned meanings upright and reversed, woven with astrological and elemental attributions, and the reader applies them in a structured spread to the querent's question. His deck renamed and reordered cards to fit his system, because for Etteilla the system — Egyptian in his telling, Parisian in fact — outranked the inherited pattern.",
       "Practise it cleanly and it teaches decisiveness. A keyword reading forces a sentence: this card, this position, this meaning, therefore this counsel. Its weakness is the same as its strength: the list can speak louder than the layout, and reversed meanings can degenerate into simply flipping good to bad. Etteilla himself was more systematic than that; reversals in his scheme are distinct assigned meanings, not mere negations."],
      ["Lay a structured spread with named positions before drawing.",
       "Apply upright or reversed keyword exactly as assigned; do not improvise yet.",
       "Build one sentence per position, then one paragraph for the whole.",
       "Only after the keyword reading, look at the images and note what the list missed."],
      "Etteilla retrieves meaning from a table. Marseille composes it from the layout. Table-first gives speed and consistency; layout-first gives specificity.",
      "Do a three-card keyword reading with reversals allowed. Write it in three sentences. Then write what the images added.",
      Q("In Etteilla's scheme, a reversed card means what?",
        ["Always the opposite of upright", "Its own assigned reversed meaning in his system", "Ignore the card"],
        1, "Reversals begin as distinct assigned meanings, not automatic negations. That precision is Etteilla's legacy.")),
    L("m2", "Eliphas Levi: the trumps as keys of initiation", 7,
      ["Levi reads the 22 trumps as an initiatory alphabet: each a key joining a Hebrew letter, a number, and a doctrine, so that the sequence itself teaches a path. He was a theorist, not a fortune-teller; the reading he models is contemplative and structural. To read like Levi is to meditate the correspondences until the card becomes a door between systems — tarot to Kabbalah, Kabbalah to magic, magic to the will.",
       "The beginner's discipline here is restraint. Levi's web is seductive; everything connects to everything, and a reading can vanish into correspondence. Use one correspondence at a time, chosen for the question, and return to the image. The key should open the card, not replace it."],
      ["Choose one trump. State its letter, number, and one doctrine in Levi's scheme.",
       "Meditate the image for two minutes before applying any correspondence.",
       "Apply the single correspondence that speaks to the question.",
       "Close by describing the image again. The key serves the card."],
      "Levi reads upward into system and initiation. Pollack will read inward into story and self. Vertical versus interior is a doctrine difference you can feel in one card.",
      "Take the Hermit. Write a Levi paragraph (key, letter, doctrine) and an image-only paragraph. Compare what each knows.",
      Q("For Levi, the 22 trumps are primarily what?",
        ["Game ranks only", "Keys joining Hebrew letters, numbers, and initiatory doctrine", "Newspaper forecasts"],
        1, "Levi built tarot into a correspondence system. Reading him is reading architecture, not fortune.")),
    L("m3", "Papus: the system taught to everyone", 7,
      ["Papus — Gerard Encausse — was the great populariser of French occultism, and his tarot writing aims to make the correspondence system learnable: the deck as a complete symbolic book, suits to elements and classes of society, trumps to letters and paths, reading as the application of a coherent symbolic grammar. Where Levi initiates, Papus instructs.",
       "Read like Papus and you become a teacher-reader: every interpretation can be explained from the grammar, step by step, to the querent. That explicability is a virtue beginners should steal. If you cannot show your working — suit, number, correspondence, position — you are guessing in costume. Papus's limit is his era's certainty: the grammar is presented as ancient fact where we now know it is nineteenth-century construction. Use the grammar; date the claims."],
      ["State the grammar before the reading: suits, elements, trump letters.",
       "Interpret each card by showing its derivation from the grammar.",
       "Explain the reading to an imaginary beginner in plain sentences.",
       "Flag which claims are system and which are history."],
      "Papus teaches a grammar to be applied. Jodorowsky teaches an eye to be trained. Grammar-first versus eye-first produces different readers from the same deck.",
      "Explain one card's meaning entirely from suit, number, and correspondence, as if teaching a friend. No intuition allowed for one paragraph.",
      Q("What is Papus's distinctive contribution?",
        ["Painting scenic pips", "Popularising and systematising the French correspondence grammar for learners", "Inventing the game"],
        1, "Papus made the system teachable. Explicability is his gift to beginners.")),
    L("m4", "A. E. Waite: veiled doctrine and the keyword tradition refined", 7,
      ["Waite directed the 1909 deck's symbolism and wrote its companion, The Pictorial Key to the Tarot, in a style that reveals and withholds at once. His trump attributions follow Golden Dawn doctrine with his own adjustments — most famously exchanging the numbering of Strength and Justice to fit astrological correspondence — and his divinatory meanings refine the Etteilla keyword tradition into the lists most modern books still echo.",
       "Read like Waite and you work two levels: the exoteric keyword for the question asked, and the esoteric correspondence behind it, which you may or may not speak aloud. The beginner's lesson is that Waite's meanings are a layer, not the deck's soul. When a modern book gives a meaning without attribution, it is very often Waite, at one or more removes. Knowing that lets you use him precisely instead of unconsciously."],
      ["Read the card by Waite's divinatory meaning for its position.",
       "Name the Golden Dawn correspondence behind it: element, planet, or sign.",
       "Decide what is spoken counsel and what stays as background doctrine.",
       "Check one meaning against Marseille pattern reading. Note the divergence."],
      "Waite veils: meaning for the public, system for the initiate. Crowley specifies: system printed on the card itself. Two Golden Dawn heirs, opposite rhetorics.",
      "Take Strength and Justice. Write why their numbers differ between Marseille and Waite-Smith, and what doctrine the swap serves.",
      Q("Why are Strength and Justice numbered differently in Waite-Smith than in Marseille?",
        ["A printing error", "Golden Dawn astrological correspondence required the exchange in Waite's scheme", "Smith preferred it"],
        1, "The swap is doctrine, not accident: Leo and Libra attributions in the Golden Dawn system.")),
    L("m5", "Pamela Colman Smith: reading the scene she painted", 8,
      ["Pamela Colman Smith — artist, writer, and theatre designer — painted all 78 cards of the 1909 deck in a matter of months, and her scenic pips changed tarot permanently. A beginner can read her Three of Swords without any book: a heart, pierced, in rain. Her courts have character and weather; her landscapes carry mood; small details — a figure's turned back, a distant boat, a hand from a cloud — reward slow looking. She drew on the Sola Busca deck's scenic pips and on her own stage sense, and she signed her work with the small signature readers still hunt for.",
       "Read like Smith and you narrate. Who is in the scene, what just happened, what happens next, where is the eye led, what is the weather of the card? Story first, keyword second, correspondence last. Her method is the most accessible in this school and, used attentively, one of the deepest: the scene is a frozen moment, and interpretation is honest storytelling about that moment in the querent's terms."],
      ["Describe the scene literally for one full minute: figures, action, weather, gaze.",
       "Tell the moment before and the moment after the frozen image.",
       "Map the story onto the question in the querent's own nouns.",
       "Only then check keyword and correspondence. Let the scene lead."],
      "Smith reads narrative from image. Marseille reads pattern from layout. Both are visual; one is story, the other is geometry.",
      "Choose a pip card you think you know. Describe it for a minute without using its keyword. Write what the description taught you.",
      Q("What did Smith change forever?",
        ["She invented the trumps", "She painted scenes on all 56 suit cards, making story-based reading possible for beginners", "She abolished reversals"],
        1, "Scenic pips are Smith's revolution. The modern deck's readability is her authorship.")),
    L("m6", "Crowley and Harris: the Thoth system, specified", 8,
      ["Aleister Crowley and Lady Frieda Harris built the Thoth deck as a complete symbolic engine. Harris, a painter with a gift for sacred geometry, rendered Crowley's specifications in luminous, crystalline images; Crowley renamed courts (Knight, Queen, Prince, Princess) and several trumps (Magus, Adjustment, Lust, Art, the Aeon, the Universe), printed astrological glyphs and Hebrew letters on the cards, and gave the pips titles — Ruin, Sorrow, Science, Gain — that state their doctrine outright.",
       "Read Thoth and nothing is veiled. Each pip is a decan of the zodiac with a planetary ruler; each trump a letter, path, and astrological attribution; the courts carry elemental sub-elements. The method rewards study and punishes vagueness: the system is either learned or the cards are merely beautiful. Beginners should approach Thoth as a second language after one deck is fluent, and should credit Harris as co-author of every reading it gives."],
      ["Read the printed glyphs first: letter, sign or planet, decan where shown.",
       "Use the pip title as doctrine, then test it against Harris's geometry.",
       "Interpret courts by elemental combination: Princess of Cups as earth of water, and so on.",
       "Compare one trump across Thoth and Waite-Smith, naming each doctrine."],
      "Crowley-Harris specify the system on the card. Waite veils it behind the scene. Specification versus veiling is the Golden Dawn inheritance split in two.",
      "Take one Thoth pip title. Write what the title claims, then what the image shows. Where do they agree, where does the image exceed the title?",
      Q("What is printed on Thoth cards that Waite-Smith leaves off?",
        ["Prices", "Hebrew letters and astrological glyphs stating the correspondence system", "The artist's phone number"],
        1, "Thoth specifies. The system is on the face of the card, by design.")),
    L("m7", "Jodorowsky: the Marseille eye and the healing reading", 7,
      ["Alejandro Jodorowsky — filmmaker, writer, and tarot reader — championed the Marseille pattern against the occult redesigns, working with Philippe Camoin on a restored Marseille deck and teaching a reading method based on the visual language of the old pattern: number, colour, gaze, posture, and the interaction of cards in the layout. His readings, documented in his writing on tarot, aim at insight and what he calls healing: the spread as a mirror in which the querent recognises and reframes their story.",
       "Read like Jodorowsky and you slow the eye down. Cards that look at each other converse; cards that turn away refuse. A court facing a pip acts on it; a trump's posture is its verb. Number is destiny in miniature: ones begin, twos choose, threes grow, fours stabilise, and the sequence to ten completes and exhausts. Meaning is composed between cards, never merely retrieved."],
      ["Lay the spread and follow every gaze before interpreting any card.",
       "Read number as stage: beginning, choice, growth, stability, crisis, and onward.",
       "Let adjacent cards modify each other; no card speaks alone.",
       "Close with the querent's recognition: what story can now be told differently?"],
      "Jodorowsky composes meaning between Marseille images. Etteilla retrieves it from a table. Composition versus retrieval, eye versus list — choose knowingly.",
      "Lay two courts and one pip. Write only gazes, postures, and number stages for five lines. Then interpret.",
      Q("In Jodorowsky's Marseille method, meaning comes primarily from what?",
        ["Memorised keywords", "Visual composition: gaze, posture, number, colour, and card interaction", "Astrological glyphs printed on cards"],
        1, "The eye composes. That is the Marseille revival's core discipline.")),
    L("m8", "Rachel Pollack: myth, feminism, and tarot as insight", 8,
      ["Rachel Pollack, author of Seventy-Eight Degrees of Wisdom (1980-83) and many later works, reframed tarot for the modern reader: the cards as a wisdom book of archetypes, myth, and lived experience, read for insight rather than fortune. Her writing restored the feminine figures of the deck to full stature, read the trumps as a journey of consciousness, and treated the reader's own response as data. Generations of readers learned tarot from her pages, often without knowing her name.",
       "Read like Pollack and you ask what the card illuminates rather than what it predicts. Mythic parallels, the querent's associations, the story the spread tells about a life — these are the instruments. Her method pairs naturally with journaling and with the comparison habit of this school: Pollack's insight reading beside Etteilla's keyword reading beside a Marseille composition shows three centuries of doctrine on one spread."],
      ["Ask the insight question: what does this spread illuminate about the pattern?",
       "Gather the querent's own associations before offering book meanings.",
       "Read the trumps present as stages of a journey, not isolated omens.",
       "Journal the reading and revisit it. Insight compounds over time."],
      "Pollack reads inward for insight and story. Lilly, in astrology, judges outward for outcome. Tarot's modern turn mirrors astrology's psychological turn — compare the two histories.",
      "Journal one card for seven days: image, association, event, revised association. That notebook is Pollack's method in practice.",
      Q("Pollack's tarot is primarily a tool for what?",
        ["Guaranteed prediction", "Insight: archetype, myth, story, and self-knowledge", "Card-game strategy"],
        1, "Seventy-Eight Degrees of Wisdom taught the modern world to read tarot for insight. Prediction is not her doctrine."))
    ]},
  { id: "practice", title: "Module 7 — Advanced Practice: Reading Whole, Comparing Doctrines, Capstone", free: false,
    blurb: "Put it together: a full chart workflow, a full spread workflow, the comparison lab, two worked case studies, and the capstone final assessment.",
    lessons: [
    L("p1", "Reading a birth chart whole, in order", 9,
      ["A whole-chart reading has an order, and order is what separates reading from riffing. Begin with the chart's frame: Ascendant and its ruler, sect, the Moon's phase and place, the dominant planets by dignity and angularity. Then temperament in Ptolemy's manner. Then topics in Dorotheus's manner: livelihood, partnership, children, illness, travel, each from its places, significators, and lots. Then timing in Valens's manner: profection and lord of the year, zodiacal releasing chapters. Then, and only then, the modern psychological layer: pattern, wound, choice, growth.",
       "Speak in labelled layers. Say: in Hellenistic doctrine this Saturn in the seventh, in sect and dignified, promises a durable partnership formed late; in modern doctrine the same Saturn describes a fear of intimacy that maturity converts to loyalty. The querent hears two instruments, not a contradiction, and can use both. That labelling is professional honesty and, not incidentally, Fate Daily's entire design."],
      ["Frame first: Ascendant ruler, sect, Moon, dominants.",
       "Temperament, then topics, then timing, then psychology.",
       "Label every layer with its doctrine as you speak it.",
       "End with comparison: agreement, divergence, and what each layer is for."],
      "Order is doctrine made visible. Fate-and-timing layers and psychology layers answer different questions; sequence keeps them from cancelling each other.",
      "Read your own chart in the full order, one paragraph per layer, labelled. Time yourself. Fluency is order remembered by the hands.",
      Q("What comes first in a whole-chart reading?",
        ["Transits", "The frame: Ascendant ruler, sect, Moon, dominant planets", "The Sun-sign column"],
        1, "Frame before detail, natal promise before timing, timing before psychology. Order is method.")),
    L("p2", "Reading a spread whole, in order", 9,
      ["A whole-spread reading also has an order. First the question, stated in one sentence, and the spread chosen to match it — three cards for a situation, a cross for a dilemma, a larger layout only when the question earns it. Then the visual pass: gazes, postures, colours, repeated numbers and suits, trumps present and their stages. Then the doctrinal pass in one chosen school: Etteilla keywords, Marseille composition, Smith narrative, Thoth correspondence, or Pollack insight. Then the comparison pass in a second school. Then counsel: what the querent can do, stated plainly, without guaranteed outcomes.",
       "Watch the deck's demographics. Many trumps: the matter is large and fated-feeling. Many courts: people dominate. One suit flooding the spread: that element's arena is where the story lives. Absent suits speak too. These whole-spread observations, made before card-by-card meaning, are what separate a reading from a list."],
      ["State the question; choose the smallest spread that fits it.",
       "Visual pass first: gaze, colour, number, suit counts, trump stages.",
       "Doctrinal pass in one school, fully. Then comparison pass in a second.",
       "Close with counsel and limits: no guarantees, no professional advice."],
      "Whole-spread observation before card meanings is the tarot equivalent of chart frame before topics. Structure first, detail second, in both arts.",
      "Read one three-card spread twice, in two schools, in writing. End with the comparison paragraph. That document is your graduation piece.",
      Q("Before interpreting individual cards, a reader should first do what?",
        ["Shuffle again", "The visual and demographic pass: gazes, suits, numbers, trumps present", "Check the querent's Sun sign"],
        1, "Whole before parts. The spread's composition is the first interpretation.")),
    L("p3", "The comparison lab: your ongoing practice", 7,
      ["You now own the map: Babylonian grid, Hellenistic places, medieval transmission, Lilly's horary court, modern psychology; Mamluk suits, Italian trionfi, Marseille pattern, Parisian occultism, Golden Dawn decks, insight tarot. The lab is where the map becomes skill. Each week, take one chart placement and one card. Read each in two doctrines. Write the comparison. File it. In a year you will have fifty comparisons and a reader's judgment no keyword list can give.",
       "Use Fate Daily as the lab bench. The daily six astrologers and eight tarot masters are the same exercise at speed: one day, one question, many doctrines, differences highlighted. When a master's interpretation surprises you, return to their lesson here and find the method under the sentence. That loop — reading, method, comparison, practice — is the school, and it does not end at graduation."],
      ["Weekly: one placement, two doctrines, written comparison.",
       "Weekly: one card or spread, two schools, written comparison.",
       "Monthly: revisit an old reading. Score method, not outcome.",
       "Always label the doctrine. Unlabelled reading is mush."],
      "Comparison is not indecision. It is the discipline of knowing which instrument you hold and what it cannot hear.",
      "Write your first lab entry today: your Rising ruler in Ptolemy and in modern doctrine; one card in Marseille and in Smith. Keep both pages.",
      Q("What is the school's core discipline?",
        ["Picking one true doctrine forever", "Reading in labelled doctrines and comparing interpretations, differences highlighted", "Memorising keywords only"],
        1, "Comparisons of interpretations, doctrine differences highlighted. That is Fate Daily, and now it is your practice too.")),
    L("p4", "Case study I: one chart, three centuries of method", 12,
      ["The case (a teaching chart, stated in full so you can follow every step): Scorpio rises. Mercury, ruler of the eighth and eleventh, stands in Sagittarius in the second, in detriment, opposing Jupiter in Gemini in the eighth, also in detriment — the two in mutual reception by domicile, each in the other's sign. The Sun, ruler of the tenth, stands in Capricorn in the third, in Saturn's domicile; Saturn itself stands in Aries in the sixth, in its fall. The Moon in Virgo in the eleventh applies to Mars in Virgo. The question brought to the chart: a career matter — will the native's work be recognised?",
       "Read it in Ptolemy's manner first: natures and dignities before events. Mercury and Jupiter, the two planets of mind and judgement, are both weakened by place yet rescue each other by reception — an exchange of dignities Ptolemy would weigh heavily: the native's judgement and their fortunes are entangled, each carried by the other. Read it in Valens's manner next: the tenth is Leo, its ruler the Sun in Saturn's house-sign — advancement runs through Saturnine channels: slowness, hierarchy, endurance; and Saturn in the sixth in fall says the daily labour itself is where the cost is paid. Read it in the modern manner last: an opposition across the money axis (second–eighth) between two detrimented planets in reception describes earning through other people's resources while one's own judgement feels discounted — a pattern to work with, not a fate to suffer.",
       "Notice what the case teaches: the three readings do not compete. Ptolemy grades the instruments, Valens assigns the topic and its terms, the modern layer names the lived pattern. A reading that mixes the layers without labels produces mush; a reading that sequences and labels them produces judgement."],
      ["State the chart's facts first: rulers, places, dignities, receptions, applications.",
       "Ptolemy's pass: natures, dignities, reception — what the instruments can do.",
       "Valens's pass: topic houses and their rulers — where the matter lives and on what terms.",
       "Modern pass: the pattern as lived, in psychological language, labelled as modern.",
       "Close by comparing: where the layers agree, where they divide the labour."],
      "Mutual reception by domicile between two detrimented planets is the case's hinge: Hellenistic doctrine treats reception as real mitigation — each planet is received into the other's house — while a purely dignity-counting modern shorthand ('both in detriment = bad') misses the exchange entirely. Doctrine is in the details.",
      "Re-read the case chart changing ONE fact: put Jupiter in Sagittarius (domicile) instead of Gemini. Write three sentences on what changes in each layer. Precision about what a single placement carries is the whole craft.",
      Q("In the case chart, why is the Mercury–Jupiter opposition not read as simple mutual damage?",
        ["Because oppositions do not matter in Hellenistic astrology", "Because the two are in mutual reception by domicile — each in the other's sign — which traditional doctrine counts as mitigation and exchange", "Because Mercury is never harmed"],
        1, "Reception changes the judgement: detriment describes each planet's local condition; reception describes their working relationship. Both facts, kept separate, make the reading."),
      [{ label: "Valens, Anthology — the catalogue entry and sourcing note in the Archives", href: "archives.html#anthology" },
       { label: "Ptolemy, Tetrabiblos — dignities and natures, in the Archives", href: "archives.html#tetrabiblos@BOOK THE FIRST" }]),
    L("p5", "Case study II: one spread, three schools of tarot", 11,
      ["The case: the question is whether to accept a demanding new role. A three-card spread — situation, obstacle, counsel — is drawn from the deck this school uses: The Moon, the Eight of Swords, the Star. Before any school speaks, do the whole-spread pass: two trumps of three — the matter is large; no courts — no single person dominates it; one pip, a sword — the obstacle is stated in the suit of mind and conflict; the trump sequence runs Moon (XVIII) to Star (XVII) — backwards in number, a deliberate descent before renewal, which the Marseille eye notices before any keyword is consulted.",
       "Etteilla's school reads by keyword and position: the Moon — deception, hidden enemies, flux; the Eight of Swords — criticism, illness of circumstance, a passing crisis; the Star — hope, but in Etteilla's sterner register, loss and nakedness before fortune. His counsel: the role conceals more than it shows; proceed only with the terms exposed. Smith's school reads the scenes: a woman blindfolded and bound among planted swords, water at her feet and a castle behind her — she is not caged by the swords; the bonds are loose, the ground is wet but walkable. Counsel: the obstacle is a story of helplessness the picture itself contradicts. Pollack's school reads for insight: the Moon is the unconscious at work — dreams and unease are data here, not noise; the Star after it is the self restored by honesty about the dark. Counsel: name what the Moon is showing before deciding.",
       "Three schools, one spread, three different counsels — and each is traceable to its method: keyword-and-position, picture-reading, archetypal insight. The comparative reader's job is not to average them but to show the querent which instrument produced which note, and let the question decide which instrument fits."],
      ["Whole-spread pass first: trump count, suits, courts, number sequence.",
       "Read the spread entire in one school, without borrowing from another.",
       "Repeat in a second and third school, each on its own terms.",
       "Compare explicitly: same card, different method, different counsel — and why.",
       "Close with the querent's question, not the schools' contest: which reading serves it?"],
      "The schools differ at the root: Etteilla reads a received keyword system tied to position and reversal; the Smith tradition reads the pictured scene as narrative evidence; Pollack reads the card as a mirror for the querent's inner state. Same deck, three epistemologies. Knowing which one you are using is the difference between reading and improvising.",
      "Take the same three cards and write the reading a fourth way: Jodorowsky's Marseille composition reading — gaze, direction, and what the figures face. Four paragraphs, four schools, one spread. File it with the case.",
      Q("What does the comparative method require when schools disagree?",
        ["Average the meanings into one blended answer", "Show which method produced which reading, labelled, and let the question decide the instrument", "Always prefer the oldest school"],
        1, "Comparison is not blending. Labelled methods, honestly contrasted, are the school's signature from Module 1 to the capstone.")),
    L("p6", "The capstone: final assessment", 15,
      ["The capstone is a complete, written, comparative reading — the school's final assessment and the piece of work this whole course exists to produce. Choose ONE: (a) a natal chart you can compute in full (birth date, time, and place known), read whole in the order of lesson p1, with at least two doctrinal layers labelled and compared, one timing technique applied and named, and every factual claim about the chart checkable from the placements you print at the head of the reading; or (b) a tarot spread of at least five cards, read whole in the order of lesson p2, in two schools, compared, with the whole-spread pass (trumps, suits, courts, sequence) done before any card meaning.",
       "Assessment criteria — the same standards Fate Daily publishes by: (1) Calculation before interpretation: placements and draws stated, correct, and sourced to the method that produced them. (2) Doctrine labelled: every interpretive claim carries its school; no blended mush. (3) Comparison present: where the layers agree, where they differ, and what each is for. (4) Counsel honest: what the querent can do, with limits stated — no guaranteed outcomes, no medical, legal, or financial advice. (5) Sources cited: at least two primary sources named by work, book, and chapter, of the kind the Archives carries. A capstone that fails (1) fails outright, however beautiful the prose: in this school, the sky is computed first.",
       "Submit your capstone to the Peer Review lab on this site (it lives on the school page, on-device): score two other readers' work against the five criteria before you finalise your own — assessing others against a rubric is the fastest way to internalise it. When your capstone meets all five criteria, mark this lesson done. That is graduation: not a certificate the site sells you, but a standard you can demonstrate. The comparison lab (p3) remains your ongoing practice."],
      ["Choose the chart or the spread; state every placement or draw up front.",
       "Write the reading in labelled doctrinal layers, in the taught order.",
       "Add the comparison section: agreement, divergence, purpose of each layer.",
       "Cite two primary sources by work, book, and chapter.",
       "Score two peer pieces in the Peer Review lab against the five criteria; then finalise and mark done."],
      "The capstone's doctrine is the school's doctrine: interpretations are compared, never crowned. The assessment rewards the reader who can hold Ptolemy and Pollack in one document without confusing them — and who computes before they interpret.",
      "Begin the capstone today with step one only: print the placements (or the draw) and check every one against its source method. The reading you write next week stands on that page.",
      Q("A capstone with beautiful prose but wrong placements…",
        ["Passes — interpretation is what matters", "Fails outright: calculation comes before interpretation in this school", "Passes if the counsel is kind"],
        1, "Calculate first, sources second, interpret third. That order is the school's founding rule and its final standard."),
      [{ label: "The Archives — primary sources for your citations", href: "archives.html" },
       { label: "Lilly, Christian Astrology — a model of cited method, in the Archives", href: "archives.html#christian-astrology" }])
    ]}
  ];

  var TIMELINE = [
    ["c. 1000-500 BCE", "Babylonian sky-watchers compile omen series and astronomical diaries; celestial signs read for king and state."],
    ["c. 5th century BCE", "Babylonian scholars divide the ecliptic into twelve equal zodiac signs; personal horoscopes appear on clay tablets."],
    ["c. 2nd century BCE - 2nd century CE", "Hellenistic synthesis in Egypt and the Greek world: Ascendant, twelve places, sect, lots, profections. Manilius, Dorotheus, Valens, Ptolemy write."],
    ["9th century CE", "Abu Ma'shar in Baghdad systematises astrology; Arabic scholarship preserves and extends Greek, Persian, and Indian material."],
    ["12th century", "Latin translations in Spain and Sicily return astrology to Europe; medieval medicine and universities adopt it."],
    ["Late 1300s", "Mamluk playing cards reach Europe; suits of Cups, Coins, Swords, and Polo-sticks become the European suit system."],
    ["Early-mid 1400s", "Northern Italy adds trionfi trumps and the Fool: tarot is invented as a trick-taking game. Visconti-Sforza decks painted."],
    ["1600s-1700s", "Marseille-pattern decks produced by French cardmakers; the game spreads as tarocchi and tarock."],
    ["1647", "William Lilly publishes Christian Astrology; English horary reaches its classic form."],
    ["1781-1785", "Court de Gebelin claims Egyptian origins for tarot; Etteilla becomes the first professional tarot reader and deck designer for divination."],
    ["1850s-1890s", "Eliphas Levi builds the correspondence architecture; Papus popularises the French occult system."],
    ["1888-1909", "Golden Dawn founded in London; Waite and Pamela Colman Smith publish their deck in 1909."],
    ["1930s-1969", "Sun-sign columns popularised; Crowley and Lady Frieda Harris create the Thoth deck (published 1969)."],
    ["1970s-today", "Psychological astrology and insight tarot flourish; Pollack, Jodorowsky, and the traditional revival recover older doctrines. Fate Daily compares them all."]
  ];

  var GLOSSARY = [
    ["Ascendant / Rising", "The degree and sign rising on the eastern horizon at birth; anchors the twelve houses."],
    ["Aspect", "A recognised angle between planets: conjunction, sextile, square, trine, opposition."],
    ["Benefic / Malefic", "Traditional natures: Venus and Jupiter benefic; Mars and Saturn malefic; others by condition."],
    ["Bounds / Terms", "Unequal subdivisions of each sign ruled by planets; a dignity scheme with Egyptian and Ptolemaic variants."],
    ["Decan / Face", "A ten-degree third of a sign, with its own ruler; Egyptian in origin, used by Manilius onward."],
    ["Detriment / Fall", "Signs where a planet is weakened: opposite its domicile (detriment) or opposite its exaltation (fall)."],
    ["Dignity", "A planet's strength by sign placement: domicile, exaltation, triplicity, bound, face."],
    ["Dispositor", "The ruler of the sign a planet occupies; chains of dispositors show where power flows."],
    ["Domicile", "The sign or signs a planet rules in the traditional scheme, as Mars rules Aries and Scorpio."],
    ["Electional astrology", "Choosing a moment to begin an undertaking so its chart favours the purpose."],
    ["Exaltation", "The sign where a planet is honoured and strengthened, as the Sun in Aries, Moon in Taurus."],
    ["Horary astrology", "Answering a specific question from a chart cast for the moment the question is understood; Lilly's art."],
    ["House / Place", "One of twelve divisions of the local sky from the Ascendant, each governing life topics."],
    ["Lot", "A calculated point from Ascendant and planets by formula, signifying a topic; Fortune and Spirit chief among them."],
    ["Mundane astrology", "Charts for nations, cities, and world events, including great-conjunction cycles."],
    ["Natal astrology", "Reading the birth chart: character, fortune, topics, and timing across a life."],
    ["Perfection", "In horary, the applying aspect between significators that brings the matter together."],
    ["Profection", "Timing by advancing the Ascendant one sign per year; the profected sign's ruler is lord of the year."],
    ["Reception", "One planet in another's dignity, receiving it; strengthens aspect judgement, above all in horary."],
    ["Sect", "Day and night teams: Sun, Jupiter, Saturn by day; Moon, Venus, Mars by night; Mercury by condition."],
    ["Significator", "The planet or point assigned to represent a person or topic in a judgement."],
    ["Triplicity", "The four elemental sign groups and their day and night rulers; also life-period rulers."],
    ["Void of course", "The Moon making no further major aspect before leaving its sign; in horary, the matter drifts."],
    ["Whole-sign houses", "Hellenistic places: Ascendant sign is the first place, each following sign the next."],
    ["Zodiacal releasing", "Valens's timing from Lot of Fortune or Spirit, handing periods sign to sign with sub-periods."],
    ["North Node / Rahu", "Where the Moon crosses the ecliptic northward; Head of the Dragon, increasing in ancient doctrine, appetite in Indian doctrine, growth direction in modern doctrine."],
    ["South Node / Ketu", "Opposite the North Node; Tail of the Dragon, decreasing in ancient doctrine, detachment in Indian doctrine, past pattern in modern doctrine."],
    ["Angular / Succedent / Cadent", "House strength by position: angular 1st, 4th, 7th, 10th strongest; succedent next; cadent falling away and quieter."],
    ["Quadrant houses", "House systems dividing the sky by degree between Ascendant and Midheaven, such as Placidus and Regiomontanus; cusps cut through signs."],
    ["Applying / Separating", "A faster planet moving toward exact aspect is applying and building; moving away is separating and dissolving."],
    ["Orb", "How far from exact an aspect may be and still count; schemes differ by planet, aspect, or whole sign."],
    ["Peregrine", "A planet with no essential dignity in its sign, dependent on its dispositor and aspects."],
    ["Court cards", "Page, Knight, Queen, King of each suit; people, roles, or modes of approach."],
    ["Pip cards", "Ace through Ten of each suit; patterned in Marseille, scenic in Waite-Smith."],
    ["Reversal", "A card drawn upside down, with assigned reversed meaning from Etteilla onward; schools differ on use."],
    ["Spread", "A layout of positions, each with a defined role, into which cards are dealt and read together."],
    ["Suit", "Wands/Batons, Cups, Swords, Pentacles/Coins; elements fire, water, air, earth in occult doctrine."],
    ["Trumps / Major Arcana", "The 22 picture cards from Fool to World; game trumps first, initiatory keys later."],
    ["Correspondence", "An assigned link between card and letter, element, planet, or path; the French and Golden Dawn system."]
  ];

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  var done = {};
  try { done = JSON.parse(localStorage.getItem("fate-daily:school-done:v1") || "{}"); } catch (e) { done = {}; }
  function saveDone() {
    try { localStorage.setItem("fate-daily:school-done:v1", JSON.stringify(done)); } catch (e) {}
  }
  function totalLessons() {
    return MODULES.reduce(function (n, m) { return n + m.lessons.length; }, 0);
  }
  function freeLessons() {
    return MODULES.filter(function (m) { return m.free; })
      .reduce(function (n, m) { return n + m.lessons.length; }, 0);
  }

  function paywallHTML() {
    if (OWNER_UNLOCKED) {
      return '<section class="paywall" id="school-paywall">' +
        '<p class="eyebrow">Owner access</p>' +
        '<p>Every module is unlocked on this device. Paid modules are paused for the public ' +
        'while access is being built properly; visit <a href="school.html?owner=0">school.html?owner=0</a> to lock this device again.</p>' +
        '</section>';
    }
    return '<section class="paywall" id="school-paywall">' +
      '<p class="eyebrow">Full school</p>' +
      '<p class="price">Paid modules paused</p>' +
      '<p>Module 1 is free and stays free. Modules 2-7 — the full history of both arts, chart mechanics ' +
      '(houses, nodes, aspects, and dignities), a method lesson for every notable, exercises, quizzes, ' +
      'and the comparison lab, ' + totalLessons() + ' lessons in all — are paused while access is being ' +
      'built properly. We will not take payment for lessons this static site cannot yet verify access to. ' +
      'When paid access opens, the price and terms will be printed here first.</p>' +
      '<p class="tiny">No checkout, no charge, nothing to cancel. Questions: ' +
      '<a href="mailto:fatedailyapp@gmail.com">fatedailyapp@gmail.com</a>.</p>' +
      '</section>';
  }

  function lessonHTML(mod, lesson, idx) {
    var locked = isLocked(mod);
    var h = '<article class="lesson' + (locked ? " locked" : "") + '" id="lesson-' + lesson.id + '">';
    h += '<button type="button" class="lesson-toggle" data-lesson="' + lesson.id + '" aria-expanded="false">' +
      '<span class="num">' + (idx + 1) + '</span><span class="t">' + esc(lesson.title) +
      (done[lesson.id] ? " — done" : "") + '</span>' +
      '<span class="mins">' + lesson.mins + ' min' +
      (locked ? " · locked" : (mod.free ? " · free" : " · owner")) + '</span></button>';
    if (locked) {
      h += '<div class="body"><p>' + esc(lesson.intro[0].split(". ")[0]) + '.</p>' +
        '<p class="muted">Full lesson — method step by step, doctrine comparison, exercise, and quiz. Paid modules are paused while access is being built properly; Module 1 is free now.</p>' +
        '<p><a href="#school-paywall">Why paid modules are paused</a></p></div>';
    } else {
      h += '<div class="body">';
      lesson.intro.forEach(function (p) { h += "<p>" + esc(p) + "</p>"; });
      h += "<h3>How to read it, step by step</h3><ol>";
      lesson.steps.forEach(function (s) { h += "<li>" + esc(s) + "</li>"; });
      h += "</ol>";
      if (lesson.refs && lesson.refs.length) {
        h += '<div class="refs"><h3>Primary sources — read them in the Archives</h3><ul>' +
          lesson.refs.map(function (r) {
            return '<li><a href="' + esc(r.href) + '">' + esc(r.label) + "</a></li>";
          }).join("") + "</ul></div>";
      }
      h += '<div class="compare"><h3>Doctrine comparison</h3><p>' + esc(lesson.compare) + "</p></div>";
      h += '<div class="exercise"><h3>Exercise</h3><p>' + esc(lesson.exercise) + "</p></div>";
      h += '<div class="quiz" data-quiz="' + lesson.id + '"><h3>Check yourself</h3>' +
        '<p class="q">' + esc(lesson.quiz.q) + "</p>";
      lesson.quiz.options.forEach(function (opt, i) {
        h += '<button type="button" class="opt" data-opt="' + i + '">' + esc(opt) + "</button>";
      });
      h += '<p class="why" hidden></p></div>';
      h += '<button type="button" class="btn btn-ghost done-btn" data-done="' + lesson.id + '">' +
        (done[lesson.id] ? "Done — tap to undo" : "Mark lesson done") + "</button>";
      h += "</div>";
    }
    return h + "</article>";
  }

  function render() {
    var host = document.getElementById("school-app");
    if (!host) return;
    var h = "";
    MODULES.forEach(function (mod, mi) {
      h += '<section class="panel module" id="module-' + mod.id + '">' +
        '<div class="module-head"><h2>' + esc(mod.title) + "</h2>" +
        '<span class="badge' + (mod.free || OWNER_UNLOCKED ? " free" : "") + '">' +
        (mod.free ? "Free preview"
          : (OWNER_UNLOCKED ? "Owner unlocked" : "Paused")) + "</span></div>" +
        '<p class="muted">' + esc(mod.blurb) + "</p>";
      mod.lessons.forEach(function (lesson, i) { h += lessonHTML(mod, lesson, i); });
      h += "</section>";
      if (mi === 0) h += paywallHTML();
    });
    h += paywallHTML();
    host.innerHTML = h;

    var tl = document.getElementById("school-timeline");
    if (tl) tl.innerHTML = TIMELINE.map(function (t) {
      return "<li><b>" + esc(t[0]) + "</b> — " + esc(t[1]) + "</li>";
    }).join("");
    var gl = document.getElementById("school-glossary");
    if (gl) gl.innerHTML = GLOSSARY.map(function (g) {
      return "<div><dt>" + esc(g[0]) + "</dt><dd>" + esc(g[1]) + "</dd></div>";
    }).join("");

    if (host.dataset.bound) { updateProgress(); return; }
    host.dataset.bound = "1";
    host.addEventListener("click", function (ev) {
      var t = ev.target;
      var toggle = t.closest ? t.closest(".lesson-toggle") : null;
      if (toggle) {
        var art = toggle.parentNode;
        if (!art.classList.contains("locked")) {
          var open = art.classList.toggle("open");
          toggle.setAttribute("aria-expanded", open ? "true" : "false");
        }
        return;
      }
      var opt = t.closest ? t.closest(".quiz .opt") : null;
      if (opt) {
        var quizEl = opt.parentNode;
        var id = quizEl.getAttribute("data-quiz");
        var lesson = null;
        MODULES.forEach(function (m) { m.lessons.forEach(function (l) { if (l.id === id) lesson = l; }); });
        if (!lesson) return;
        var chosen = Number(opt.getAttribute("data-opt"));
        quizEl.querySelectorAll(".opt").forEach(function (b, i) {
          b.classList.toggle("right", i === lesson.quiz.answer);
          b.classList.toggle("wrong", i === chosen && chosen !== lesson.quiz.answer);
        });
        var why = quizEl.querySelector(".why");
        why.hidden = false;
        why.textContent = (chosen === lesson.quiz.answer ? "Correct. " : "Not quite. ") + lesson.quiz.why;
        return;
      }
      var doneBtn = t.closest ? t.closest("[data-done]") : null;
      if (doneBtn) {
        var did = doneBtn.getAttribute("data-done");
        if (done[did]) delete done[did]; else done[did] = true;
        saveDone(); render(); updateProgress();
        var art2 = document.getElementById("lesson-" + did);
        if (art2) art2.classList.add("open");
      }
    });
    updateProgress();
  }
  function updateProgress() {
    var total = OWNER_UNLOCKED ? totalLessons() : freeLessons();
    var scope = OWNER_UNLOCKED ? "lessons" : "free lessons";
    var n = Object.keys(done).length;
    var label = document.getElementById("school-progress-label");
    var fill = document.getElementById("school-progress-fill");
    if (label) label.textContent = n + " of " + total + " " + scope + " done" +
      (OWNER_UNLOCKED ? " — owner access unlocked on this device." : ". Progress saved on this device only.");
    if (fill) fill.style.width = (total ? Math.round(100 * n / total) : 0) + "%";
    var detail = document.getElementById("school-progress-detail");
    if (detail) {
      var h = "<p class=\"muted\">" + n + " of " + total + " " + scope + " done, " +
        totalLessons() + " lessons in the full school. Saved on this device only.</p>";
      MODULES.forEach(function (mod) {
        var d = mod.lessons.filter(function (l) { return done[l.id]; }).length;
        h += '<div class="progress-row"><span>' + esc(mod.title) + "</span><b>" +
          (!isLocked(mod) ? d + " / " + mod.lessons.length + " done" : "Paused") + "</b></div>";
      });
      h += OWNER_UNLOCKED
        ? '<p class="tiny">Owner access is on for this device. <a href="school.html?owner=0">Lock it again</a>.</p>'
        : '<p class="tiny">Paid modules are paused while access is being built properly. Module 1 is free; no checkout and no charge.</p>';
      detail.innerHTML = h;
    }
  }
  var TABS = ["modules", "timeline", "glossary", "progress", "peer"];
  function tabFromHash(hash) {
    var name = String(hash || "").replace(/^#/, "").split(/[?/]/)[0].toLowerCase();
    if (name === "peer-review" || name === "peerreview") name = "peer";
    return name || "modules"; /* activateTab validates against DOM tabs */
  }
  function knownTabs() {
    /* DOM is source of truth: a tab button present in HTML must always
       switch, even if this list and the deployed HTML drift apart. */
    if (typeof document === "undefined") return TABS.slice();
    var found = [];
    document.querySelectorAll(".school-tabs [data-tab]").forEach(function (b) {
      var t = b.getAttribute("data-tab");
      if (t && found.indexOf(t) < 0 && document.getElementById(t)) found.push(t);
    });
    return found.length ? found : TABS.slice();
  }
  function activateTab(name, focus) {
    name = tabFromHash(name);
    var tabs = knownTabs();
    if (tabs.indexOf(name) < 0) name = tabs[0] || "modules";
    tabs.forEach(function (t) {
      var btn = document.getElementById("tab-" + t);
      var panel = document.getElementById(t);
      if (btn) { btn.setAttribute("aria-selected", t === name ? "true" : "false"); btn.tabIndex = t === name ? 0 : -1; }
      if (panel) panel.hidden = t !== name;
    });
    if (focus) { var b = document.getElementById("tab-" + name); if (b) b.focus(); }
    return name;
  }
  function initTabs() {
    var bar = document.querySelector(".school-tabs");
    if (!bar || bar.dataset.bound) { if (bar) activateTab(tabFromHash(location.hash)); return; }
    bar.dataset.bound = "1";
    bar.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("[data-tab]") : null;
      if (!btn) return;
      activateTab(btn.getAttribute("data-tab"));
      try { history.replaceState(null, "", "#" + btn.getAttribute("data-tab")); } catch (e) {}
    });
    bar.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
      var tabs = knownTabs();
      var sel = document.querySelector('.school-tabs [aria-selected="true"]');
      var cur = sel ? tabs.indexOf(sel.getAttribute("data-tab")) : 0;
      if (cur < 0) cur = 0;
      var next = tabs[(cur + (ev.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      activateTab(next, true);
    });
    window.addEventListener("hashchange", function () {
      activateTab(tabFromHash(location.hash));
    });
    activateTab(tabFromHash(location.hash));
  }

  var api = { MODULES: MODULES, TIMELINE: TIMELINE, GLOSSARY: GLOSSARY,
              SCHOOL_PRICE: SCHOOL_PRICE, SCHOOL_PAUSED: SCHOOL_PAUSED, SCHOOL_CHECKOUT_URL: SCHOOL_CHECKOUT_URL,
              OWNER_KEY: OWNER_KEY, OWNER_UNLOCKED: OWNER_UNLOCKED,
              ownerFromSearch: ownerFromSearch, resolveOwner: resolveOwner,
              isLocked: isLocked, checkUniversityEntitlement: checkUniversityEntitlement,
              totalLessons: totalLessons, freeLessons: freeLessons, TABS: TABS, tabFromHash: tabFromHash };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") {
    var boot = function () { initTabs(); render(); initTabs(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
})();
