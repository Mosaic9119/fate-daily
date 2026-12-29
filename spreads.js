/*
 * spreads.js — the Arcana spreads engine: positions-based multi-card
 * spreads over the site's complete 78-card deck. Deterministic per
 * (spread, question, day) so a spread can be revisited and shared.
 * Each position is read with the deck's own upright/reversed meaning;
 * the spread's first card (the significator position) is additionally
 * read by all eight tarot masters via tarot-greats.js. The whole-
 * spread pass (trump count, suit balance, courts) follows the method
 * taught in the University (Module 7): composition before keywords.
 *
 * Deck variants need no new artwork: the Marseille variant renames the
 * trumps to the Marseille pattern's French titles (typographic faces,
 * the established style) — honestly labelled as a titles variant; the
 * card meanings remain the deck's own.
 */
(function (global) {
  "use strict";

  var SPREADS = {
    "three-card": {
      name: "Three cards — Situation · Obstacle · Counsel",
      positions: [
        { name: "Situation", meaning: "Where the matter stands now" },
        { name: "Obstacle", meaning: "What crosses or resists it" },
        { name: "Counsel", meaning: "The action the spread advises" }
      ]
    },
    "celtic-cross": {
      name: "The Celtic Cross — ten cards",
      positions: [
        { name: "Present", meaning: "The heart of the matter now" },
        { name: "Challenge", meaning: "What crosses the present, for good or ill" },
        { name: "Distant past", meaning: "The foundation the matter grew from" },
        { name: "Recent past", meaning: "What is passing away" },
        { name: "Above — conscious aim", meaning: "What the querent knows and aims at" },
        { name: "Below — unconscious root", meaning: "What drives the matter unseen" },
        { name: "Advice", meaning: "The querent's stance to take" },
        { name: "External influences", meaning: "People and forces around the matter" },
        { name: "Hopes and fears", meaning: "What is hoped for and dreaded, often the same thing" },
        { name: "Outcome", meaning: "Where the matter tends, if nothing changes" }
      ]
    }
  };

  /* Marseille-pattern French titles for the 22 trumps, keyed by the
   * deck's card name. XIII is traditionally unnamed on the pattern;
   * it is labelled as such rather than renamed silently. */
  var MARSEILLE_TITLES = {
    "The Fool": "Le Mat", "The Magician": "Le Bateleur", "The High Priestess": "La Papesse",
    "The Empress": "L'Impératrice", "The Emperor": "L'Empereur", "The Hierophant": "Le Pape",
    "The Lovers": "L'Amoureux", "The Chariot": "Le Chariot", "Strength": "La Force",
    "The Hermit": "L'Hermite", "Wheel of Fortune": "La Roue de Fortune", "Justice": "La Justice",
    "The Hanged Man": "Le Pendu", "Death": "XIII — unnamed on the Marseille pattern (La Mort)",
    "Temperance": "Tempérance", "The Devil": "Le Diable", "The Tower": "La Maison Dieu",
    "The Star": "L'Étoile", "The Moon": "La Lune", "The Sun": "Le Soleil",
    "Judgement": "Le Jugement", "The World": "Le Monde"
  };

  function create(Tarot) {
    function rng(seedStr) {
      var state = 2166136261 >>> 0; /* FNV-1a over the seed string */
      var s = String(seedStr || "");
      for (var i = 0; i < s.length; i++) {
        state ^= s.charCodeAt(i);
        state = Math.imul(state, 16777619) >>> 0;
      }
      return function () {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
      };
    }

    function drawSpread(deck, spreadId, seedStr) {
      var spread = SPREADS[spreadId];
      if (!spread || !deck || deck.length < spread.positions.length) return null;
      var rand = rng(spreadId + "|" + (seedStr || ""));
      var pool = deck.slice();
      var cards = [];
      for (var i = 0; i < spread.positions.length; i++) {
        var idx = Math.floor(rand() * pool.length);
        var card = pool.splice(idx, 1)[0];
        cards.push({
          position: spread.positions[i].name,
          positionMeaning: spread.positions[i].meaning,
          card: card, cardId: card.id != null ? card.id : deck.indexOf(card),
          reversed: rand() < 0.35
        });
      }
      return { spreadId: spreadId, spreadName: spread.name, cards: cards };
    }

    function demographics(drawn) {
      var trumps = 0, courts = 0, suits = {};
      drawn.cards.forEach(function (c) {
        if (c.card.arcana === "Major") trumps++;
        if (/^(Page|Knight|Queen|King) of/.test(c.card.name)) courts++;
        if (c.card.suit) suits[c.card.suit] = (suits[c.card.suit] || 0) + 1;
      });
      var parts = [trumps + " of " + drawn.cards.length + " cards are trumps" +
        (trumps >= drawn.cards.length / 2 ? " — the matter is large and fated-feeling" : "")];
      if (courts) parts.push(courts + " court card" + (courts > 1 ? "s" : "") + " — people figure prominently");
      var suitList = Object.keys(suits).sort(function (a, b) { return suits[b] - suits[a]; });
      if (suitList.length) parts.push("suits run " + suitList.map(function (s) { return s + " ×" + suits[s]; }).join(", "));
      return { trumps: trumps, courts: courts, suits: suits, summary: parts.join("; ") + "." };
    }

    function readSpread(deck, spreadId, opts) {
      opts = opts || {};
      var seed = (opts.question || "") + "|" + (opts.dayISO || "") + "|" + (opts.person || "");
      var drawn = drawSpread(deck, spreadId, seed);
      if (!drawn) return null;
      var variant = opts.variant === "marseille" ? "marseille" : "fate";
      drawn.cards.forEach(function (c) {
        c.displayName = variant === "marseille" && MARSEILLE_TITLES[c.card.name]
          ? MARSEILLE_TITLES[c.card.name] : c.card.name;
        c.meaning = c.reversed ? c.card.reversed : c.card.upright;
      });
      drawn.variant = variant;
      drawn.demographics = demographics(drawn);
      drawn.council = null;
      if (Tarot && Tarot.interpret && drawn.cards.length) {
        try {
          drawn.council = Tarot.interpret(drawn.cards[0].card.name, {
            reversed: drawn.cards[0].reversed,
            question: opts.question || "", person: opts.person || "",
            dayISO: opts.dayISO || ""
          });
        } catch (e) { drawn.council = null; }
      }
      return drawn;
    }

    return { SPREADS: SPREADS, MARSEILLE_TITLES: MARSEILLE_TITLES, drawSpread: drawSpread, readSpread: readSpread, demographics: demographics };
  }

  var api = null;
  if (typeof module !== "undefined" && module.exports) {
    api = create(require("./tarot-greats.js"));
    module.exports = api;
  } else if (global.TarotGreats) {
    api = create(global.TarotGreats);
  }
  if (api) global.FateSpreads = api;
})(typeof window !== "undefined" ? window : globalThis);
