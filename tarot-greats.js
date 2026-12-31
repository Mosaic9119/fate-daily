/* Fate Daily — Tarot Greats comparison engine.
   Eight masters, one card: modern readings written in each master's
   tradition and doctrine. NOT quotations. Correspondences follow the
   Hermetic Order of the Golden Dawn attributions where applicable
   (Hebrew letter / element / planet / sign for the majors; suit element,
   sephirah number, and decan ruler for the minors), with Thoth titles
   and Crowley's noted attributions for the Crowley/Harris reading.
   Deterministic per card + orientation + day + person + question. */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.FateTarotGreats = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var MASTERS = [
    { id: "etteilla", name: "Etteilla", era: "1785",
      work: "Etteilla · first professional tarot reader",
      source: "Etteilla, ou Manière de se récréer avec le jeu de tarots, 1785 — the first tarot divination manual",
      method: "Fortune-telling, practical and blunt: what happens, to whom, in money, love and news." },
    { id: "levi", name: "Éliphas Lévi", era: "1854",
      work: "Éliphas Lévi · Dogme et Rituel de la Haute Magie",
      source: "Dogme et Rituel de la Haute Magie, 1854–56 — the trump–letter correspondences",
      method: "Occult Kabbalah: Hebrew letters, paths on the Tree of Life, the card as a key of initiation." },
    { id: "papus", name: "Papus", era: "1889",
      work: "Papus · Tarot of the Bohemians",
      source: "Le Tarot des Bohémiens, 1889 — the trumps as an initiatory system",
      method: "Esoteric synthesis: Egyptian mystery, the sacred Name in four suits, stages of the initiate." },
    { id: "waite", name: "A. E. Waite", era: "1909",
      work: "A. E. Waite · The Pictorial Key to the Tarot",
      source: "The Pictorial Key to the Tarot, 1910 — divinatory meanings and the pictured symbolism",
      method: "Mystical symbolism: the image as a veil over a spiritual state, divinatory meanings kept distinct." },
    { id: "smith", name: "Pamela Colman Smith", era: "1909",
      work: "Pamela Colman Smith · the artist of the deck",
      source: "The Waite–Smith deck itself, 1909 — her pictured scenes are the source",
      method: "The picture itself: figures, gesture, landscape and story. What the scene is doing, before any system." },
    { id: "crowley", name: "Crowley & Harris", era: "1944",
      work: "Aleister Crowley & Lady Frieda Harris · The Book of Thoth",
      source: "The Book of Thoth, 1944 — the Thoth attributions and titles",
      method: "Astrology, Kabbalah and alchemy fused: decans, dignities, elemental physics of the card." },
    { id: "jodorowsky", name: "Alejandro Jodorowsky", era: "2004",
      work: "Alejandro Jodorowsky · The Way of Tarot",
      source: "The Way of Tarot, 2004 (with Marianne Costa) — the Marseille image read as a mirror",
      method: "Psychological healing: no prediction. The card as a mirror of family, body and the unconscious." },
    { id: "pollack", name: "Rachel Pollack", era: "1980",
      work: "Rachel Pollack · Seventy-Eight Degrees of Wisdom",
      source: "Seventy-Eight Degrees of Wisdom, 1980 — the Fool's journey through the trumps",
      method: "Jungian story: archetype, journey, and the reading as a tale the querent is living." }
  ];

  /* Golden Dawn major attributions: [Hebrew letter, transliteration,
     attribution, Thoth title]. Crowley's Emperor/Star letter swap and
     Strength/Justice numbering are noted in his reading. */
  var MAJORS = {
    "The Fool": ["Aleph", "Ox", "Air", "The Fool"],
    "The Magician": ["Beth", "House", "Mercury", "The Magus"],
    "The High Priestess": ["Gimel", "Camel", "the Moon", "The Priestess"],
    "The Empress": ["Daleth", "Door", "Venus", "The Empress"],
    "The Emperor": ["Heh", "Window", "Aries", "The Emperor"],
    "The Hierophant": ["Vau", "Nail", "Taurus", "The Hierophant"],
    "The Lovers": ["Zayin", "Sword", "Gemini", "The Lovers"],
    "The Chariot": ["Cheth", "Fence", "Cancer", "The Chariot"],
    "Strength": ["Teth", "Serpent", "Leo", "Lust"],
    "The Hermit": ["Yod", "Hand", "Virgo", "The Hermit"],
    "Wheel of Fortune": ["Kaph", "Palm", "Jupiter", "Fortune"],
    "Justice": ["Lamed", "Ox-goad", "Libra", "Adjustment"],
    "The Hanged Man": ["Mem", "Water", "Water", "The Hanged Man"],
    "Death": ["Nun", "Fish", "Scorpio", "Death"],
    "Temperance": ["Samekh", "Prop", "Sagittarius", "Art"],
    "The Devil": ["Ayin", "Eye", "Capricorn", "The Devil"],
    "The Tower": ["Peh", "Mouth", "Mars", "The Tower"],
    "The Star": ["Tzaddi", "Fish-hook", "Aquarius", "The Star"],
    "The Moon": ["Qoph", "Back of the head", "Pisces", "The Moon"],
    "The Sun": ["Resh", "Head", "the Sun", "The Sun"],
    "Judgement": ["Shin", "Tooth", "Fire", "The Aeon"],
    "The World": ["Tau", "Cross", "Saturn", "The Universe"]
  };

  /* Brief factual scene notes for the Waite-Smith imagery (majors). */
  var SCENES = {
    "The Fool": "a traveller at a cliff edge, bundle on a staff, a small dog at his heels, face lifted to the sky",
    "The Magician": "one hand raised to heaven, one pointing to earth, the four suit tools laid on the table before him",
    "The High Priestess": "a veiled woman between a black and a white pillar, a scroll half-hidden in her lap, pomegranates behind her",
    "The Empress": "a crowned woman in a wheat field, Venus shield at her side, a waterfall running behind her throne",
    "The Emperor": "an armoured ruler on a stone throne carved with ram heads, orb and sceptre in hand, bare mountains behind",
    "The Hierophant": "a blessing hand raised over two acolytes, triple crown, crossed keys at his feet",
    "The Lovers": "two figures beneath an angel, a tree of flames behind one and a tree of fruit and serpent behind the other",
    "The Chariot": "a crowned driver under a starry canopy, black and white sphinxes harnessed without reins",
    "Strength": "a woman in white gently closing a lion's jaws, flowers in her hair, an infinity sign above her head",
    "The Hermit": "a hooded elder on a snowy peak, lantern holding a six-pointed star, staff in the other hand",
    "Wheel of Fortune": "a great wheel turning in cloud, a sphinx with a sword on top, creatures rising and falling on its rim",
    "Justice": "a seated figure with upright sword and balanced scales, veil hung between two pillars",
    "The Hanged Man": "a figure suspended by one foot from a living gallows, free leg crossed, a halo of light around the head",
    "Death": "an armoured skeleton on a white horse, a fallen king, a child and a bishop before him, sun rising between towers",
    "Temperance": "a winged figure pouring water between two cups, one foot in the stream, irises at the bank",
    "The Devil": "a horned figure on a pedestal, two smaller figures chained loosely by the neck, torches and grapes around them",
    "The Tower": "a crown struck from a tower by lightning, two figures falling headlong, flames from every window",
    "The Star": "a naked figure kneeling at a pool, pouring water on land and water alike, one great star and seven small ones above",
    "The Moon": "a moon with a face above two towers, a dog and a wolf baying, a crayfish rising from the pool to the path",
    "The Sun": "a child on a white horse under a great sun, sunflowers behind a garden wall, a red banner in hand",
    "Judgement": "an angel blowing a trumpet over open coffins, figures rising with arms spread toward the call",
    "The World": "a dancer inside a laurel wreath, a figure in each corner of the card, two wands in her hands"
  };

  var SUITS = {
    Wands: { element: "Fire", domain: "work, enterprise and desire", papus: "the Sceptre, suit of the nobility and the will",
      smith: "staves raised, carried or planted like growing wood" },
    Cups: { element: "Water", domain: "love, feeling and the household", papus: "the Cup, suit of the priesthood and the heart",
      smith: "cups offered, spilled, watched or celebrated over" },
    Swords: { element: "Air", domain: "conflict, law, words and the mind", papus: "the Sword, suit of the military and the intellect",
      smith: "blades held, crossed, fallen or sheathed" },
    Pentacles: { element: "Earth", domain: "money, body, land and craft", papus: "the Pentacle, suit of the merchants and the material world",
      smith: "coins handled, guarded, exchanged or built with" }
  };

  var RANKS = {
    Ace: { n: 1, sephirah: "Kether, the Crown", stage: "the root and seed of the suit" },
    Two: { n: 2, sephirah: "Chokmah, Wisdom", stage: "the first division, choice and balance" },
    Three: { n: 3, sephirah: "Binah, Understanding", stage: "form given to the impulse" },
    Four: { n: 4, sephirah: "Chesed, Mercy", stage: "order, structure and rest" },
    Five: { n: 5, sephirah: "Geburah, Severity", stage: "friction, loss and the test" },
    Six: { n: 6, sephirah: "Tiphareth, Beauty", stage: "harmony restored at the centre" },
    Seven: { n: 7, sephirah: "Netzach, Victory", stage: "desire pressing against reality" },
    Eight: { n: 8, sephirah: "Hod, Splendour", stage: "skill, speed and adjustment" },
    Nine: { n: 9, sephirah: "Yesod, Foundation", stage: "the suit at near-full strength, for good or ill" },
    Ten: { n: 10, sephirah: "Malkuth, the Kingdom", stage: "completion in the material world, and its weight" },
    Page: { n: 11, sephirah: "the earthy part of the suit", stage: "the student and messenger of the element" },
    Knight: { n: 12, sephirah: "the airy part of the suit", stage: "the element in motion, questing" },
    Queen: { n: 13, sephirah: "the watery part of the suit", stage: "the element received, held and understood" },
    King: { n: 14, sephirah: "the fiery part of the suit", stage: "the element commanded and directed" }
  };

  /* Golden Dawn decans for pip cards 2-10: [planet, sign]. */
  var DECANS = {
    Wands: { Two: ["Mars", "Aries"], Three: ["Sun", "Aries"], Four: ["Venus", "Aries"],
      Five: ["Saturn", "Leo"], Six: ["Jupiter", "Leo"], Seven: ["Mars", "Leo"],
      Eight: ["Mercury", "Sagittarius"], Nine: ["Moon", "Sagittarius"], Ten: ["Saturn", "Sagittarius"] },
    Cups: { Two: ["Venus", "Cancer"], Three: ["Mercury", "Cancer"], Four: ["Moon", "Cancer"],
      Five: ["Mars", "Scorpio"], Six: ["Sun", "Scorpio"], Seven: ["Venus", "Scorpio"],
      Eight: ["Saturn", "Pisces"], Nine: ["Jupiter", "Pisces"], Ten: ["Mars", "Pisces"] },
    Swords: { Two: ["Moon", "Libra"], Three: ["Saturn", "Libra"], Four: ["Jupiter", "Libra"],
      Five: ["Venus", "Aquarius"], Six: ["Mercury", "Aquarius"], Seven: ["Moon", "Aquarius"],
      Eight: ["Jupiter", "Gemini"], Nine: ["Mars", "Gemini"], Ten: ["Sun", "Gemini"] },
    Pentacles: { Two: ["Jupiter", "Capricorn"], Three: ["Mars", "Capricorn"], Four: ["Sun", "Capricorn"],
      Five: ["Mercury", "Taurus"], Six: ["Moon", "Taurus"], Seven: ["Saturn", "Taurus"],
      Eight: ["Sun", "Virgo"], Nine: ["Venus", "Virgo"], Ten: ["Mercury", "Virgo"] }
  };

  var THOTH_MINOR = {
    Wands: { Ace: "Root of the Powers of Fire", Two: "Dominion", Three: "Virtue", Four: "Completion",
      Five: "Strife", Six: "Victory", Seven: "Valour", Eight: "Swiftness", Nine: "Strength", Ten: "Oppression",
      Page: "Princess of Wands", Knight: "Prince of Wands", Queen: "Queen of Wands", King: "Knight of Wands" },
    Cups: { Ace: "Root of the Powers of Water", Two: "Love", Three: "Abundance", Four: "Luxury",
      Five: "Disappointment", Six: "Pleasure", Seven: "Debauch", Eight: "Indolence", Nine: "Happiness", Ten: "Satiety",
      Page: "Princess of Cups", Knight: "Prince of Cups", Queen: "Queen of Cups", King: "Knight of Cups" },
    Swords: { Ace: "Root of the Powers of Air", Two: "Peace", Three: "Sorrow", Four: "Truce",
      Five: "Defeat", Six: "Science", Seven: "Futility", Eight: "Interference", Nine: "Cruelty", Ten: "Ruin",
      Page: "Princess of Swords", Knight: "Prince of Swords", Queen: "Queen of Swords", King: "Knight of Swords" },
    Pentacles: { Ace: "Root of the Powers of Earth", Two: "Change", Three: "Works", Four: "Power",
      Five: "Worry", Six: "Success", Seven: "Failure", Eight: "Prudence", Nine: "Gain", Ten: "Wealth",
      Page: "Princess of Disks", Knight: "Prince of Disks", Queen: "Queen of Disks", King: "Knight of Disks" }
  };

  /* Editorial valence of the card itself, -2..2, before master weighting.
     Majors individually; minors by rank with suit adjustments. */
  var MAJOR_VALENCE = {
    "The Fool": 0.6, "The Magician": 1.2, "The High Priestess": 0.4, "The Empress": 1.5,
    "The Emperor": 0.8, "The Hierophant": 0.5, "The Lovers": 1.1, "The Chariot": 1.0,
    "Strength": 1.2, "The Hermit": 0.0, "Wheel of Fortune": 0.7, "Justice": 0.3,
    "The Hanged Man": -0.4, "Death": -0.6, "Temperance": 1.1, "The Devil": -1.3,
    "The Tower": -1.8, "The Star": 1.6, "The Moon": -0.7, "The Sun": 1.9,
    "Judgement": 0.8, "The World": 1.8
  };
  var RANK_VALENCE = { Ace: 1.1, Two: 0.4, Three: 0.7, Four: 0.5, Five: -1.0, Six: 1.1,
    Seven: -0.3, Eight: 0.5, Nine: 0.9, Ten: 0.6, Page: 0.5, Knight: 0.5, Queen: 0.9, King: 0.9 };
  var SUIT_VALENCE = { Wands: 0.15, Cups: 0.25, Swords: -0.55, Pentacles: 0.2 };

  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function decap(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function stripPeriod(s) { return String(s || "").replace(/\.\s*$/, ""); }

  function parseCard(card) {
    if (!card) return null;
    var name = typeof card === "string" ? card : card.name;
    if (MAJORS[name]) return { name: name, arcana: "Major", suit: null, rank: null,
      upright: card.upright || "", reversed: card.reversed || "" };
    var m = /^(\w+) of (\w+)$/.exec(name || "");
    if (!m || !RANKS[m[1]] || !SUITS[m[2]]) return null;
    return { name: name, arcana: "Minor", suit: m[2], rank: m[1],
      upright: card.upright || "", reversed: card.reversed || "" };
  }

  function correspondences(card) {
    var c = parseCard(card);
    if (!c) return null;
    if (c.arcana === "Major") {
      var a = MAJORS[c.name];
      return { arcana: "Major", hebrewLetter: a[0], letterMeaning: a[1],
        attribution: a[2], thothTitle: a[3],
        summary: a[0] + " (" + a[1] + ") · " + a[2] + " · Thoth: " + a[3] };
    }
    var suit = SUITS[c.suit], rank = RANKS[c.rank];
    var decan = DECANS[c.suit][c.rank] || null;
    return { arcana: "Minor", suit: c.suit, rank: c.rank, element: suit.element,
      sephirah: rank.sephirah, decanPlanet: decan ? decan[0] : null,
      decanSign: decan ? decan[1] : null, thothTitle: THOTH_MINOR[c.suit][c.rank],
      summary: suit.element + " · " + rank.sephirah +
        (decan ? " · " + decan[0] + " in " + decan[1] : "") +
        " · Thoth: " + THOTH_MINOR[c.suit][c.rank] };
  }

  function baseValence(c) {
    if (c.arcana === "Major") return MAJOR_VALENCE[c.name];
    var v = RANK_VALENCE[c.rank] + SUIT_VALENCE[c.suit];
    if (c.suit === "Swords" && (c.rank === "Six" || c.rank === "Ace")) v += 0.5;
    if (c.suit === "Cups" && c.rank === "Five") v -= 0.4;
    if (c.suit === "Pentacles" && c.rank === "Five") v -= 0.5;
    return clamp(v, -2, 2);
  }

  /* Master weighting: how each tradition bends the same card.
     gain = how strongly the card's valence counts; bias = temperament. */
  var WEIGHTS = {
    etteilla: { gain: 1.25, bias: -0.15 },   // blunt fortune, warns plainly
    levi: { gain: 0.7, bias: 0.25 },        // initiation: even hard cards instruct
    papus: { gain: 0.8, bias: 0.15 },
    waite: { gain: 0.9, bias: 0.1 },
    smith: { gain: 1.0, bias: 0.05 },       // the picture, as it feels
    crowley: { gain: 1.15, bias: -0.05 },   // elemental physics, unsentimental
    jodorowsky: { gain: 0.35, bias: 0.45 }, // healing frame: nothing is a verdict
    pollack: { gain: 0.75, bias: 0.35 }     // story: the tale can turn
  };

  function toneWord(t) {
    if (t >= 1.4) return "radiant";
    if (t >= 0.7) return "favourable";
    if (t >= 0.2) return "hopeful";
    if (t > -0.2) return "even";
    if (t > -0.7) return "cautious";
    if (t > -1.4) return "difficult";
    return "severe";
  }

  function interpret(card, opts) {
    opts = opts || {};
    var c = parseCard(card);
    if (!c) throw new Error("Unknown card: " + (card && card.name || card));
    var reversed = !!opts.reversed;
    var question = (opts.question || "").trim();
    var dayISO = opts.dayISO || "";
    var person = (opts.person || "").trim();
    var corr = correspondences(c);
    var meaning = stripPeriod(reversed ? (c.reversed || c.upright) : c.upright) ||
      "a turning in the matter at hand";
    var uprightMeaning = stripPeriod(c.upright) || meaning;
    var orient = reversed ? "reversed" : "upright";
    var seedBase = c.name + "|" + orient + "|" + dayISO + "|" + person.toLowerCase() +
      "|" + question.toLowerCase();
    var who = person || "the querent";
    var when = dayISO ? " on " + dayISO : "";
    var ask = question ? " To the question asked — " + stripPeriod(question) + " — " : " ";

    var valence = baseValence(c);
    if (reversed) valence = valence > 0 ? -valence * 0.65 : -valence * 0.45;

    var suit = c.suit ? SUITS[c.suit] : null;
    var rank = c.rank ? RANKS[c.rank] : null;
    var major = c.arcana === "Major" ? MAJORS[c.name] : null;
    var scene = c.arcana === "Major" ? SCENES[c.name]
      : "a scene of " + suit.smith + ", the " + c.rank.toLowerCase() +
        " of the suit made visible in gesture and landscape";

    var readings = {};

    readings.etteilla =
      "Etteilla does not deal in atmosphere; he deals in events. " + c.name + " " + orient +
      " announces, in plain terms: " + decap(meaning) + "." + ask +
      (c.arcana === "Major"
        ? "A trump has fallen, so this is no passing mood — it is a principal event in the life of " + who + when + ", and it will not be talked away."
        : "The suit speaks of " + suit.domain + ", so look for the event there first, in the ordinary traffic of days" + when + ".") +
      (reversed
        ? " Reversed, the card gives its contrary: delay, obstruction, or the same matter arriving by the back door. Do not sign, lend, or promise until the blockage shows itself."
        : " Upright, take it at face value and act while the current runs this way; fortune favours the one who moves first.") +
      " Practical counsel: watch the next letter, visitor or payment connected with this matter — Etteilla would have you ready before it arrives, not surprised after.";

    readings.levi =
      "For Lévi the card is a letter in the great alphabet of the mysteries. " +
      (major
        ? c.name + " is " + major[0] + ", the " + major[1] + ", attributed to " + major[2] +
          ", a path upon the Tree of Life; its mystery is " + decap(uprightMeaning) + "."
        : c.name + " belongs to " + suit.element + ", the " + rank.n + " answering to " +
          rank.sephirah + " — " + rank.stage + ", through which the mystery of the suit descends into act.") +
      ask + "Read so, the card instructs " + who + " in the use of will: " + decap(meaning) + "." +
      (reversed
        ? " Reversed, the current runs against the path — the force is present but inverted, and the initiate must first restore equilibrium before invoking it."
        : " Upright, the path is open; what is willed in silence and dared in act will take form.") +
      " Lévi would warn that the symbol is a key, not a crutch: it opens the door for the one who has prepared, and stays shut for curiosity alone" + when + ".";

    readings.papus =
      "Papus reads the tarot as the Book of Thoth preserved by the Bohemians, a complete esoteric doctrine in pictures. " +
      (major
        ? c.name + " marks a stage of initiation under the letter " + major[0] + " and the dominion of " +
          major[2] + ": " + decap(uprightMeaning) + "."
        : c.name + " is " + suit.papus + "; its number, " + rank.n + ", places it at " +
          rank.sephirah + ", " + rank.stage + " within the fourfold Name that the suits spell together.") +
      ask + "For " + who + when + " the doctrine resolves to this: " + decap(meaning) + "." +
      (reversed
        ? " Inverted, the card shows the same force in its passive, obstructed phase — Papus would counsel patience and preparation rather than forcing the gate."
        : " Upright, the force is in its active phase; the initiate advances by aligning with it, not by resisting.") +
      " The synthesis is the point: body, heart, mind and spirit are one instrument, and this card names the string now sounding.";

    readings.waite =
      "Waite separates the picture from the fortune, and trusts the picture more. " +
      cap(scene) + " — this is the veil; behind it, " + c.name + " signifies " +
      decap(uprightMeaning) + "." + ask +
      "Divinatorily, " + orient + ", it gives: " + decap(meaning) + "." +
      (reversed
        ? " Waite's reversed meanings are rarely simple opposites; the energy is turned inward, delayed, or working at a lower octave, and should be read with the cards around it."
        : " Upright, the symbol and the event agree, which in Waite's practice is the clearest testimony a single card can give.") +
      " He would leave " + who + " with the inner state rather than a date: master the state the image shows" + when +
      ", and the outer circumstance follows in its own time.";

    readings.smith =
      "Smith painted the meaning before anyone systematised it, so start with what is actually on the card: " +
      scene + ". Nobody in this picture is posing for a doctrine; they are caught mid-moment, and the moment is the message. " +
      c.name + " " + orient + " feels like this: " + decap(meaning) + "." + ask +
      (reversed
        ? " Turned upside down, the scene literally inverts — what was held is dropped, what rose now falls — and Smith's theatre tells you the story has flipped before any keyword does."
        : " Upright, the gestures point the way the energy is moving; follow the hands, the gaze, the direction of travel in the image.") +
      " For " + who + when + ", she would ask the simplest question in tarot: where are you standing in this picture, and what is the figure doing that you are not yet doing?";

    readings.crowley =
      "In the Thoth this card is " + corr.thothTitle + ", and Crowley reads it as physics, not sentiment. " +
      (major
        ? "Attribution: " + major[0] + ", " + major[2] + "." +
          (c.name === "The Emperor" || c.name === "The Star"
            ? " Crowley exchanges the letters of Emperor and Star on the authority of his Book of the Law, Tzaddi to the Emperor and Heh to the Star, and would have you note the correction."
            : "") +
          (c.name === "Strength" || c.name === "Justice"
            ? " He restores the older numbering — Adjustment as VIII, Lust as XI — against the Waite transposition."
            : "")
        : corr.decanPlanet
          ? "Attribution: " + corr.decanPlanet + " in " + corr.decanSign + ", " + suit.element +
            " of the suit, the number " + rank.n + " at " + rank.sephirah + "."
          : "Attribution: " + suit.element + ", " + rank.sephirah + ", the court of the element in its own nature.") +
      ask + "The formula gives " + who + ": " + decap(meaning) + "." +
      (reversed
        ? " Reversed — though the Thoth deck is not read by reversals, the dignity is ill: the energy is blocked, excessive, or operating against its own element, and must be transmuted, not obeyed."
        : " Well-dignified, the card operates cleanly in its element; the alchemy is to use it at full strength without spilling it.") +
      " Harris painted the correspondences into the image itself, so the card is a diagram of forces" + when +
      " — read the forces, and the event is arithmetic.";

    readings.jodorowsky =
      "Jodorowsky refuses to predict, and would put the card back in your hands. " + c.name + " " +
      orient + " is not something that will happen to " + who + "; it is something already happening inside, wearing the clothes of " +
      decap(uprightMeaning) + "." + ask +
      "He would ask where this lives in the body, whose voice in the family first taught it, and what it protects you from feeling. The reading, in his manner: " +
      decap(meaning) + " — and beneath that, an old instruction from childhood still running the household of the self." +
      (reversed
        ? " Reversed, the energy is not bad; it is unintegrated, asking to be turned right-side up by an act of consciousness rather than by waiting for luck."
        : " Upright, the energy is available; the work is to embody it deliberately instead of acting it out blindly.") +
      " His prescription is always an act, small and symbolic, performed" + (dayISO ? " on " + dayISO : " today") +
      ": do in the world what the card does in the picture, and the unconscious takes the hint.";

    readings.pollack =
      "Pollack reads the deck as a story of the soul, the Fool's journey through every archetype we contain. " +
      c.name + " is a chapter of that story: " + decap(uprightMeaning) + "." + ask +
      "For " + who + when + ", the tale at this point says: " + decap(meaning) + "." +
      (reversed
        ? " Reversed, Pollack would not darken the card so much as turn it inward — the archetype is working below consciousness, or its gift is being refused, and the story waits for the character to notice."
        : " Upright, the archetype steps forward openly; this is the part of the journey where its lesson can be lived rather than merely endured.") +
      (c.arcana === "Major"
        ? " A trump means the story has reached a turning that shapes the whole book, not a single scene."
        : " A suit card is the daily fabric of the story — " + suit.domain + " — where the great themes are actually lived, one ordinary day at a time.") +
      " Her question is the storyteller's: if this is the chapter, what does the hero do next — and what would the wise woman in the tale advise?";

    var masters = MASTERS.map(function (m) {
      var w = WEIGHTS[m.id];
      var jitter = ((hash(seedBase + "|" + m.id) % 41) - 20) / 100; // -0.20..0.20
      var tone = clamp(valence * w.gain + w.bias + jitter, -2.5, 2.5);
      tone = Math.round(tone * 100) / 100;
      return { id: m.id, name: m.name, era: m.era, work: m.work, source: m.source, method: m.method,
        reading: readings[m.id], tone: tone, toneWord: toneWord(tone),
        keyFactors: keyFactors(m.id, c, corr, reversed) };
    });

    var sorted = masters.slice().sort(function (a, b) { return b.tone - a.tone; });
    var avg = masters.reduce(function (s, m) { return s + m.tone; }, 0) / masters.length;
    var spread = sorted[0].tone - sorted[sorted.length - 1].tone;
    var withConsensus = masters.filter(function (m) {
      return (m.tone >= 0) === (avg >= 0);
    }).length;
    var verdict = spread < 0.9 ? "the eight masters substantially agree"
      : spread < 1.8 ? "the masters lean together, with a real dissent"
      : "the masters genuinely split on this card";
    var summary = "On " + c.name + " " + orient + (person ? " for " + person : "") +
      (dayISO ? " on " + dayISO : "") + ", " + verdict + ". Overall the council reads " +
      toneWord(avg) + " (" + (avg >= 0 ? "+" : "") + avg.toFixed(2) + "). " +
      sorted[0].name + " is the most favourable voice (" + sorted[0].toneWord + "); " +
      sorted[sorted.length - 1].name + " is the most cautious (" +
      sorted[sorted.length - 1].toneWord + "). " + withConsensus +
      " of the eight lean with the consensus. The split itself is information: fortune, initiation, image and psyche do not weigh the same card alike.";

    return {
      card: { name: c.name, arcana: c.arcana, suit: c.suit, rank: c.rank,
        reversed: reversed, orientation: orient, meaning: meaning },
      correspondences: corr,
      masters: masters,
      consensus: { average: Math.round(avg * 100) / 100, spread: Math.round(spread * 100) / 100,
        verdict: verdict, summary: summary,
        mostFavourable: sorted[0].name, mostCautious: sorted[sorted.length - 1].name,
        withConsensus: withConsensus }
    };
  }

  function keyFactors(id, c, corr, reversed) {
    var f = [c.name + (reversed ? " reversed" : " upright")];
    if (id === "etteilla") f.push(c.suit ? SUITS[c.suit].domain.split(",")[0] : "principal event",
      reversed ? "contrary meaning" : "face value");
    else if (id === "levi") f.push(corr.hebrewLetter ? corr.hebrewLetter + " · " + corr.attribution
      : corr.element + " · " + corr.sephirah.split(",")[0], "path on the Tree");
    else if (id === "papus") f.push(c.suit ? SUITS[c.suit].papus.split(",")[0] : "stage of initiation",
      "Book of Thoth");
    else if (id === "waite") f.push("symbolism first", "divinatory meaning second");
    else if (id === "smith") f.push("the picture itself", "gesture and scene");
    else if (id === "crowley") f.push("Thoth: " + corr.thothTitle,
      corr.decanPlanet ? corr.decanPlanet + " in " + corr.decanSign
        : (corr.attribution || corr.element));
    else if (id === "jodorowsky") f.push("no prediction", "family and body", "symbolic act");
    else if (id === "pollack") f.push("archetype", "the Fool's journey", "story");
    return f;
  }

  /* Deterministic pull for a specific person on a specific day. */
  function pull(deck, dayISO, person) {
    var s = (dayISO || "") + "|" + (person || "").trim().toLowerCase();
    var h = hash(s || "fate-daily");
    var card = deck[h % deck.length];
    return { card: card, reversed: (Math.floor(h / 97) % 4) === 0 };
  }

  return { MASTERS: MASTERS, interpret: interpret, correspondences: correspondences,
    pull: pull, parseCard: parseCard, toneWord: toneWord };
});
