/* card-art.js — Astra's illustrated Fate Daily deck: card id -> artwork.
 * Artwork: Astra (engraved gold on midnight navy, text-free; the app typesets
 * all titles). Archive verified against Astra's published SHA-256 fingerprint;
 * every file hash-checked against assets/deck/astra/manifest.json.
 * Generated from that manifest — do not hand-edit the file list. */
(function (global) {
  "use strict";
  var BASE = "assets/deck/astra/";
  var FILES = [
    "fate-daily-00-fool.webp",
    "fate-daily-01-magician.webp",
    "fate-daily-02-high-priestess.webp",
    "fate-daily-03-empress.webp",
    "fate-daily-04-emperor.webp",
    "fate-daily-05-hierophant.webp",
    "fate-daily-06-lovers.webp",
    "fate-daily-07-chariot.webp",
    "fate-daily-08-strength.webp",
    "fate-daily-09-hermit.webp",
    "fate-daily-10-wheel-of-fortune.webp",
    "fate-daily-11-justice.webp",
    "fate-daily-12-hanged-man.webp",
    "fate-daily-13-death.webp",
    "fate-daily-14-temperance.webp",
    "fate-daily-15-devil.webp",
    "fate-daily-16-tower.webp",
    "fate-daily-17-star.webp",
    "fate-daily-18-moon.webp",
    "fate-daily-19-sun.webp",
    "fate-daily-20-judgement.webp",
    "fate-daily-21-world.webp",
    "fate-daily-22-ace-of-wands.webp",
    "fate-daily-23-two-of-wands.webp",
    "fate-daily-24-three-of-wands.webp",
    "fate-daily-25-four-of-wands.webp",
    "fate-daily-26-five-of-wands.webp",
    "fate-daily-27-six-of-wands.webp",
    "fate-daily-28-seven-of-wands.webp",
    "fate-daily-29-eight-of-wands.webp",
    "fate-daily-30-nine-of-wands.webp",
    "fate-daily-31-ten-of-wands.webp",
    "fate-daily-32-page-of-wands.webp",
    "fate-daily-33-knight-of-wands.webp",
    "fate-daily-34-queen-of-wands.webp",
    "fate-daily-35-king-of-wands.webp",
    "fate-daily-36-ace-of-cups.webp",
    "fate-daily-37-two-of-cups.webp",
    "fate-daily-38-three-of-cups.webp",
    "fate-daily-39-four-of-cups.webp",
    "fate-daily-40-five-of-cups.webp",
    "fate-daily-41-six-of-cups.webp",
    "fate-daily-42-seven-of-cups.webp",
    "fate-daily-43-eight-of-cups.webp",
    "fate-daily-44-nine-of-cups.webp",
    "fate-daily-45-ten-of-cups.webp",
    "fate-daily-46-page-of-cups.webp",
    "fate-daily-47-knight-of-cups.webp",
    "fate-daily-48-queen-of-cups.webp",
    "fate-daily-49-king-of-cups.webp",
    "fate-daily-50-ace-of-swords.webp",
    "fate-daily-51-two-of-swords.webp",
    "fate-daily-52-three-of-swords.webp",
    "fate-daily-53-four-of-swords.webp",
    "fate-daily-54-five-of-swords.webp",
    "fate-daily-55-six-of-swords.webp",
    "fate-daily-56-seven-of-swords.webp",
    "fate-daily-57-eight-of-swords.webp",
    "fate-daily-58-nine-of-swords.webp",
    "fate-daily-59-ten-of-swords.webp",
    "fate-daily-60-page-of-swords.webp",
    "fate-daily-61-knight-of-swords.webp",
    "fate-daily-62-queen-of-swords.webp",
    "fate-daily-63-king-of-swords.webp",
    "fate-daily-64-ace-of-pentacles.webp",
    "fate-daily-65-two-of-pentacles.webp",
    "fate-daily-66-three-of-pentacles.webp",
    "fate-daily-67-four-of-pentacles.webp",
    "fate-daily-68-five-of-pentacles.webp",
    "fate-daily-69-six-of-pentacles.webp",
    "fate-daily-70-seven-of-pentacles.webp",
    "fate-daily-71-eight-of-pentacles.webp",
    "fate-daily-72-nine-of-pentacles.webp",
    "fate-daily-73-ten-of-pentacles.webp",
    "fate-daily-74-page-of-pentacles.webp",
    "fate-daily-75-knight-of-pentacles.webp",
    "fate-daily-76-queen-of-pentacles.webp",
    "fate-daily-77-king-of-pentacles.webp"
  ];
  var api = {
    base: BASE,
    files: FILES,
    back: BASE + "fate-daily-card-back.webp",
    face: function (id) {
      return (typeof id === "number" && FILES[id]) ? BASE + FILES[id] : null;
    }
  };
  global.FateCardArt = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
