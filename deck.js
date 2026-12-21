// Fate Daily — full 78-card tarot deck (original short meanings, entertainment only)
const TAROT_DECK = [
 {
  "id": 0,
  "name": "The Fool",
  "arcana": "Major",
  "suit": null,
  "upright": "A fresh start, curiosity, and a leap taken with an open heart.",
  "reversed": "Hesitation, recklessness, or fear of looking foolish is holding back a beginning.",
  "symbol": "\ud83c\udf31"
 },
 {
  "id": 1,
  "name": "The Magician",
  "arcana": "Major",
  "suit": null,
  "upright": "You have the tools and focus to turn an idea into something real.",
  "reversed": "Scattered energy, untapped skill, or a plan that needs honesty before it works.",
  "symbol": "\u2728"
 },
 {
  "id": 2,
  "name": "The High Priestess",
  "arcana": "Major",
  "suit": null,
  "upright": "Quiet intuition and patience; the answer is forming beneath the surface.",
  "reversed": "Ignoring your gut, or secrets and mixed signals clouding a decision.",
  "symbol": "\ud83c\udf19"
 },
 {
  "id": 3,
  "name": "The Empress",
  "arcana": "Major",
  "suit": null,
  "upright": "Growth, comfort, creativity, and receiving support with ease.",
  "reversed": "Creative block, neglect of rest, or giving so much you run empty.",
  "symbol": "\ud83c\udf38"
 },
 {
  "id": 4,
  "name": "The Emperor",
  "arcana": "Major",
  "suit": null,
  "upright": "Structure, boundaries, and steady leadership bring stability.",
  "reversed": "Rigidity or control issues; loosen the grip without dropping the plan.",
  "symbol": "\ud83c\udfdb\ufe0f"
 },
 {
  "id": 5,
  "name": "The Hierophant",
  "arcana": "Major",
  "suit": null,
  "upright": "Tradition, mentorship, and learning from a proven path.",
  "reversed": "Questioning old rules and finding a belief system that fits you now.",
  "symbol": "\ud83d\udcdc"
 },
 {
  "id": 6,
  "name": "The Lovers",
  "arcana": "Major",
  "suit": null,
  "upright": "A meaningful choice, harmony, and alignment between heart and values.",
  "reversed": "Disharmony or a choice made to please others instead of yourself.",
  "symbol": "\ud83d\udc9e"
 },
 {
  "id": 7,
  "name": "The Chariot",
  "arcana": "Major",
  "suit": null,
  "upright": "Momentum, willpower, and moving forward with direction.",
  "reversed": "Delays or pulling in two directions; realign before you push harder.",
  "symbol": "\ud83c\udfc6"
 },
 {
  "id": 8,
  "name": "Strength",
  "arcana": "Major",
  "suit": null,
  "upright": "Gentle courage, patience, and calm confidence under pressure.",
  "reversed": "Self-doubt or impatience; soften your approach and trust your resilience.",
  "symbol": "\ud83e\udd81"
 },
 {
  "id": 9,
  "name": "The Hermit",
  "arcana": "Major",
  "suit": null,
  "upright": "Reflection, solitude, and finding your own inner light.",
  "reversed": "Isolation that has gone on too long, or avoiding a needed answer.",
  "symbol": "\ud83c\udfee"
 },
 {
  "id": 10,
  "name": "Wheel of Fortune",
  "arcana": "Major",
  "suit": null,
  "upright": "A turning point, luck shifting, and a new cycle opening.",
  "reversed": "A run of setbacks or resisting a change that is already happening.",
  "symbol": "\ud83c\udfa1"
 },
 {
  "id": 11,
  "name": "Justice",
  "arcana": "Major",
  "suit": null,
  "upright": "Fairness, truth, and consequences that restore balance.",
  "reversed": "Imbalance or an unfair situation that needs a clear, honest look.",
  "symbol": "\u2696\ufe0f"
 },
 {
  "id": 12,
  "name": "The Hanged Man",
  "arcana": "Major",
  "suit": null,
  "upright": "A pause that brings a new perspective; surrender to learn.",
  "reversed": "Stalling, martyrdom, or clinging to a view that no longer serves you.",
  "symbol": "\ud83d\ude43"
 },
 {
  "id": 13,
  "name": "Death",
  "arcana": "Major",
  "suit": null,
  "upright": "An ending that clears space for transformation and renewal.",
  "reversed": "Resisting an ending, which keeps an old chapter lingering.",
  "symbol": "\ud83e\udd8b"
 },
 {
  "id": 14,
  "name": "Temperance",
  "arcana": "Major",
  "suit": null,
  "upright": "Balance, moderation, and blending opposites into something that works.",
  "reversed": "Excess or impatience throwing your rhythm off; recalibrate.",
  "symbol": "\ud83c\udf0a"
 },
 {
  "id": 15,
  "name": "The Devil",
  "arcana": "Major",
  "suit": null,
  "upright": "Attachment, temptation, or a habit that has too much hold.",
  "reversed": "Breaking free from a toxic pattern and reclaiming your choices.",
  "symbol": "\u26d3\ufe0f"
 },
 {
  "id": 16,
  "name": "The Tower",
  "arcana": "Major",
  "suit": null,
  "upright": "A sudden shake-up that reveals truth and clears false foundations.",
  "reversed": "Avoiding a needed change, or a smaller disruption you can learn from.",
  "symbol": "\u26a1"
 },
 {
  "id": 17,
  "name": "The Star",
  "arcana": "Major",
  "suit": null,
  "upright": "Hope, healing, inspiration, and quiet faith in what is next.",
  "reversed": "Discouragement or dimmed hope; rest and let inspiration return.",
  "symbol": "\u2b50"
 },
 {
  "id": 18,
  "name": "The Moon",
  "arcana": "Major",
  "suit": null,
  "upright": "Dreams, intuition, and uncertainty that asks for patience.",
  "reversed": "Confusion lifting, or anxiety that shrinks when you name it.",
  "symbol": "\ud83c\udf15"
 },
 {
  "id": 19,
  "name": "The Sun",
  "arcana": "Major",
  "suit": null,
  "upright": "Joy, clarity, vitality, and a yes to being seen.",
  "reversed": "Temporary clouds over your confidence; joy is still within reach.",
  "symbol": "\u2600\ufe0f"
 },
 {
  "id": 20,
  "name": "Judgement",
  "arcana": "Major",
  "suit": null,
  "upright": "Awakening, forgiveness, and answering a deeper calling.",
  "reversed": "Self-doubt or ignoring a call you know matters.",
  "symbol": "\ud83c\udfba"
 },
 {
  "id": 21,
  "name": "The World",
  "arcana": "Major",
  "suit": null,
  "upright": "Completion, wholeness, and a cycle finished well.",
  "reversed": "Loose ends delaying closure; finish the last small pieces.",
  "symbol": "\ud83c\udf0d"
 },
 {
  "id": 22,
  "name": "Ace of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "A new spark and a clear opportunity in fire, ambition, creativity and drive.",
  "reversed": "A missed or delayed start in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 23,
  "name": "Two of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "A choice, partnership or balancing act in fire, ambition, creativity and drive.",
  "reversed": "Indecision or imbalance in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 24,
  "name": "Three of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Growth, collaboration and early results in fire, ambition, creativity and drive.",
  "reversed": "Friction or delays in teamwork around fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 25,
  "name": "Four of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Stability, rest and holding what you have built in fire, ambition, creativity and drive.",
  "reversed": "Restlessness or clinging too tightly in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 26,
  "name": "Five of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Challenge, conflict or a lesson through loss in fire, ambition, creativity and drive.",
  "reversed": "Recovery and moving past conflict in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 27,
  "name": "Six of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Harmony, generosity and things evening out in fire, ambition, creativity and drive.",
  "reversed": "Strings attached or an uneven give-and-take in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 28,
  "name": "Seven of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Assessment, patience and defending your position in fire, ambition, creativity and drive.",
  "reversed": "Overwhelm or giving up too soon in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 29,
  "name": "Eight of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Momentum, mastery through practice and progress in fire, ambition, creativity and drive.",
  "reversed": "Stagnation or rushing without direction in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 30,
  "name": "Nine of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Resilience, near-completion and earned confidence in fire, ambition, creativity and drive.",
  "reversed": "Exhaustion or worry near the finish line in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 31,
  "name": "Ten of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Completion, legacy and the full weight or reward of fire, ambition, creativity and drive.",
  "reversed": "Burden, overload or an ending that needs release in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 32,
  "name": "Page of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Curiosity, a message and learning the ropes in fire, ambition, creativity and drive.",
  "reversed": "Immaturity, mixed messages or procrastination in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 33,
  "name": "Knight of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Bold movement and pursuing a goal in fire, ambition, creativity and drive.",
  "reversed": "Impulsiveness or a stalled charge in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 34,
  "name": "Queen of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Nurturing mastery, intuition and quiet authority in fire, ambition, creativity and drive.",
  "reversed": "Insecurity or smothering energy in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 35,
  "name": "King of Wands",
  "arcana": "Minor",
  "suit": "Wands",
  "upright": "Leadership, discipline and mature command in fire, ambition, creativity and drive.",
  "reversed": "Rigidity, misuse of power or poor counsel in fire, ambition, creativity and drive \u2014 watch for delays, scattered drive or burnout.",
  "symbol": "\ud83d\udd25"
 },
 {
  "id": 36,
  "name": "Ace of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "A new spark and a clear opportunity in feelings, relationships and intuition.",
  "reversed": "A missed or delayed start in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 37,
  "name": "Two of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "A choice, partnership or balancing act in feelings, relationships and intuition.",
  "reversed": "Indecision or imbalance in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 38,
  "name": "Three of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Growth, collaboration and early results in feelings, relationships and intuition.",
  "reversed": "Friction or delays in teamwork around feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 39,
  "name": "Four of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Stability, rest and holding what you have built in feelings, relationships and intuition.",
  "reversed": "Restlessness or clinging too tightly in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 40,
  "name": "Five of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Challenge, conflict or a lesson through loss in feelings, relationships and intuition.",
  "reversed": "Recovery and moving past conflict in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 41,
  "name": "Six of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Harmony, generosity and things evening out in feelings, relationships and intuition.",
  "reversed": "Strings attached or an uneven give-and-take in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 42,
  "name": "Seven of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Assessment, patience and defending your position in feelings, relationships and intuition.",
  "reversed": "Overwhelm or giving up too soon in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 43,
  "name": "Eight of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Momentum, mastery through practice and progress in feelings, relationships and intuition.",
  "reversed": "Stagnation or rushing without direction in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 44,
  "name": "Nine of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Resilience, near-completion and earned confidence in feelings, relationships and intuition.",
  "reversed": "Exhaustion or worry near the finish line in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 45,
  "name": "Ten of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Completion, legacy and the full weight or reward of feelings, relationships and intuition.",
  "reversed": "Burden, overload or an ending that needs release in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 46,
  "name": "Page of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Curiosity, a message and learning the ropes in feelings, relationships and intuition.",
  "reversed": "Immaturity, mixed messages or procrastination in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 47,
  "name": "Knight of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Bold movement and pursuing a goal in feelings, relationships and intuition.",
  "reversed": "Impulsiveness or a stalled charge in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 48,
  "name": "Queen of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Nurturing mastery, intuition and quiet authority in feelings, relationships and intuition.",
  "reversed": "Insecurity or smothering energy in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 49,
  "name": "King of Cups",
  "arcana": "Minor",
  "suit": "Cups",
  "upright": "Leadership, discipline and mature command in feelings, relationships and intuition.",
  "reversed": "Rigidity, misuse of power or poor counsel in feelings, relationships and intuition \u2014 watch for emotional blocks or unspoken feelings.",
  "symbol": "\ud83d\udca7"
 },
 {
  "id": 50,
  "name": "Ace of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "A new spark and a clear opportunity in thoughts, truth and communication.",
  "reversed": "A missed or delayed start in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 51,
  "name": "Two of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "A choice, partnership or balancing act in thoughts, truth and communication.",
  "reversed": "Indecision or imbalance in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 52,
  "name": "Three of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Growth, collaboration and early results in thoughts, truth and communication.",
  "reversed": "Friction or delays in teamwork around thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 53,
  "name": "Four of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Stability, rest and holding what you have built in thoughts, truth and communication.",
  "reversed": "Restlessness or clinging too tightly in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 54,
  "name": "Five of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Challenge, conflict or a lesson through loss in thoughts, truth and communication.",
  "reversed": "Recovery and moving past conflict in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 55,
  "name": "Six of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Harmony, generosity and things evening out in thoughts, truth and communication.",
  "reversed": "Strings attached or an uneven give-and-take in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 56,
  "name": "Seven of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Assessment, patience and defending your position in thoughts, truth and communication.",
  "reversed": "Overwhelm or giving up too soon in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 57,
  "name": "Eight of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Momentum, mastery through practice and progress in thoughts, truth and communication.",
  "reversed": "Stagnation or rushing without direction in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 58,
  "name": "Nine of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Resilience, near-completion and earned confidence in thoughts, truth and communication.",
  "reversed": "Exhaustion or worry near the finish line in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 59,
  "name": "Ten of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Completion, legacy and the full weight or reward of thoughts, truth and communication.",
  "reversed": "Burden, overload or an ending that needs release in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 60,
  "name": "Page of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Curiosity, a message and learning the ropes in thoughts, truth and communication.",
  "reversed": "Immaturity, mixed messages or procrastination in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 61,
  "name": "Knight of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Bold movement and pursuing a goal in thoughts, truth and communication.",
  "reversed": "Impulsiveness or a stalled charge in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 62,
  "name": "Queen of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Nurturing mastery, intuition and quiet authority in thoughts, truth and communication.",
  "reversed": "Insecurity or smothering energy in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 63,
  "name": "King of Swords",
  "arcana": "Minor",
  "suit": "Swords",
  "upright": "Leadership, discipline and mature command in thoughts, truth and communication.",
  "reversed": "Rigidity, misuse of power or poor counsel in thoughts, truth and communication \u2014 watch for confusion, harsh words or mental overload.",
  "symbol": "\ud83d\udde1\ufe0f"
 },
 {
  "id": 64,
  "name": "Ace of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "A new spark and a clear opportunity in money, work, health and the material world.",
  "reversed": "A missed or delayed start in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 65,
  "name": "Two of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "A choice, partnership or balancing act in money, work, health and the material world.",
  "reversed": "Indecision or imbalance in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 66,
  "name": "Three of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Growth, collaboration and early results in money, work, health and the material world.",
  "reversed": "Friction or delays in teamwork around money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 67,
  "name": "Four of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Stability, rest and holding what you have built in money, work, health and the material world.",
  "reversed": "Restlessness or clinging too tightly in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 68,
  "name": "Five of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Challenge, conflict or a lesson through loss in money, work, health and the material world.",
  "reversed": "Recovery and moving past conflict in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 69,
  "name": "Six of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Harmony, generosity and things evening out in money, work, health and the material world.",
  "reversed": "Strings attached or an uneven give-and-take in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 70,
  "name": "Seven of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Assessment, patience and defending your position in money, work, health and the material world.",
  "reversed": "Overwhelm or giving up too soon in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 71,
  "name": "Eight of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Momentum, mastery through practice and progress in money, work, health and the material world.",
  "reversed": "Stagnation or rushing without direction in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 72,
  "name": "Nine of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Resilience, near-completion and earned confidence in money, work, health and the material world.",
  "reversed": "Exhaustion or worry near the finish line in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 73,
  "name": "Ten of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Completion, legacy and the full weight or reward of money, work, health and the material world.",
  "reversed": "Burden, overload or an ending that needs release in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 74,
  "name": "Page of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Curiosity, a message and learning the ropes in money, work, health and the material world.",
  "reversed": "Immaturity, mixed messages or procrastination in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 75,
  "name": "Knight of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Bold movement and pursuing a goal in money, work, health and the material world.",
  "reversed": "Impulsiveness or a stalled charge in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 76,
  "name": "Queen of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Nurturing mastery, intuition and quiet authority in money, work, health and the material world.",
  "reversed": "Insecurity or smothering energy in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 },
 {
  "id": 77,
  "name": "King of Pentacles",
  "arcana": "Minor",
  "suit": "Pentacles",
  "upright": "Leadership, discipline and mature command in money, work, health and the material world.",
  "reversed": "Rigidity, misuse of power or poor counsel in money, work, health and the material world \u2014 watch for money stress, stagnation or neglecting the practical.",
  "symbol": "\ud83e\ude99"
 }
];
if (typeof module !== 'undefined') module.exports = TAROT_DECK;
if (typeof window !== "undefined") window.TAROT_DECK = TAROT_DECK;
