/* Fate Daily — "What the traditions say" (free draw).
   Short per-tradition lines for one drawn card, one orientation.
   Traditions are the site's eight tarot masters, in the same order as
   tarot-greats.js. Each line is a modern reading written in that
   master's tradition and doctrine — NOT a quotation.
   Scope: Majors first (all 22, upright + reversed, hand-written).
   Minors return null for now; the free draw omits the block for them
   rather than printing a generic filler line. */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.FateTraditions = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var TRADITIONS = [
    { id: "etteilla", name: "Etteilla", lens: "Fortune-telling: the event, plainly" },
    { id: "levi", name: "Éliphas Lévi", lens: "Occult Kabbalah: the letter and the path" },
    { id: "papus", name: "Papus", lens: "Esoteric synthesis: the stage of initiation" },
    { id: "waite", name: "A. E. Waite", lens: "Mystical symbolism: the image as veil" },
    { id: "smith", name: "Pamela Colman Smith", lens: "The picture itself: gesture and scene" },
    { id: "crowley", name: "Crowley & Harris", lens: "Thoth: correspondences and dignity" },
    { id: "jodorowsky", name: "Alejandro Jodorowsky", lens: "Healing mirror: family, body, unconscious" },
    { id: "pollack", name: "Rachel Pollack", lens: "Story: the archetype in the Fool's journey" }
  ];

  /* LINES[card][traditionIndex] = [upright, reversed], tradition order as above. */
  var LINES = {
    "The Fool": [
      ["Etteilla: a journey or sudden departure is announced; expect news that moves you, literally.", "Etteilla reversed: folly in travel or spending; a trip, purchase or promise misfires."],
      ["Lévi: Aleph, the Ox, Air — the spirit breathes before form; begin as the letter begins, unbound.", "Lévi reversed: the breath scatters; will without direction dissipates the force of Aleph."],
      ["Papus: the initiate before the first gate, the sacred Name not yet spoken; innocence is the password.", "Papus reversed: the gate is approached carelessly; preparation skipped becomes the lesson."],
      ["Waite: the veil shows a traveller who does not fear the edge; the secret is trust, not ignorance.", "Waite reversed: the inner warning was heard and ignored; the fall is a tuition, not a fate."],
      ["Smith: look at the picture — face to the sky, dog at his heels, bundle small; he travels light because he owns little fear.", "Smith reversed: the scene inverts; the bundle spills and the dog pulls back — check what you are carrying."],
      ["Crowley: the Fool is Air and the Green Man's spring; in Thoth terms, pure beginning, well-dignified as openness.", "Crowley reversed: Air ill-dignified — beginnings leak energy; the formula has no container yet."],
      ["Jodorowsky: no prediction — where in your body do you still ask permission to start? Do one small, free act today.", "Jodorowsky reversed: the child in you was once punished for wandering; that old rule, not the road, is the block."],
      ["Pollack: chapter zero of the journey — the hero steps out before knowing why; every story needs this page.", "Pollack reversed: the hero refuses the call and calls it prudence; the story waits, it does not cancel."]
    ],
    "The Magician": [
      ["Etteilla: skill brings money or a commission; a clever man, a letter, a deal made by speech.", "Etteilla reversed: trickery or a glib talker; check the figures and the signature twice."],
      ["Lévi: Beth, the House, Mercury — will focused through the word; as above, so below, by act not wish.", "Lévi reversed: the word is used to deceive, even the self; the house of Beth is built on a bent beam."],
      ["Papus: the first stage — the initiate learns the four tools are one instrument, and he is the hand.", "Papus reversed: the tools are displayed, not used; initiation stalled at the parlour trick."],
      ["Waite: one hand to heaven, one to earth; the veil hides this: power is a channel, not a possession.", "Waite reversed: the channel is blocked or bent to vanity; the inner gift works at a lower octave."],
      ["Smith: everything he needs is already on the table, laid out in a row; count your own table before asking for more.", "Smith reversed: the tools stay on the table untouched — or one is palmed; watch the hands in the picture, and in life."],
      ["Crowley: the Magus, Beth, Mercury — the word uttered with intent; well-dignified, skill moves at the speed of thought.", "Crowley reversed: Mercury ill-dignified — cleverness curdles into manipulation; the formula misfires."],
      ["Jodorowsky: whose voice taught you that your hands were not capable? Name it, then make one thing with them today.", "Jodorowsky reversed: an old family script says the clever child was shamed; the block is inherited, not yours."],
      ["Pollack: the hero discovers he was carrying the tools all along; this is the chapter where resources become agency.", "Pollack reversed: the hero performs competence for the audience instead of using it; the story asks for the real act."]
    ],
    "The High Priestess": [
      ["Etteilla: a secret kept, a woman who knows and does not say; wait — the news is not ripe.", "Etteilla reversed: a secret surfaces or is forced out early; what was hidden changes hands."],
      ["Lévi: Gimel, the Camel, the Moon — the path crosses the abyss on hidden water; intuition is a discipline here.", "Lévi reversed: the crossing is attempted in noise and haste; the camel refuses, and rightly."],
      ["Papus: the second stage — the initiate kneels before the veil and learns that some doors open only to silence.", "Papus reversed: the veil is pulled at instead of waited for; forced mysteries give false answers."],
      ["Waite: she holds the scroll half-hidden on purpose; Waite's secret is that not-knowing is part of the knowledge.", "Waite reversed: the scroll stays shut because the question was asked for gossip, not guidance."],
      ["Smith: black pillar, white pillar, pomegranates behind her — she sits still while everything pairs off around her; stillness is the action.", "Smith reversed: turned over, the scroll falls open at the wrong moment; guard what the picture guards."],
      ["Crowley: the Priestess, Gimel, the Moon — the bow of Artemis; well-dignified, the intuition is exact and cold.", "Crowley reversed: the Moon ill-dignified — dreams impersonate intuition; verify before you voyage."],
      ["Jodorowsky: what did the women of your family know and never say aloud? Your body already carries that file.", "Jodorowsky reversed: a kept secret is running the household from the cellar; bring it one step toward the light."],
      ["Pollack: the hero meets the guardian of the inner archive; this chapter is read by moonlight, not argued by day.", "Pollack reversed: the guardian is ignored and the archive floods the story as dreams, slips and moods."]
    ],
    "The Empress": [
      ["Etteilla: increase — money, harvest, a pregnancy of plans; a generous woman aids the matter.", "Etteilla reversed: spending outruns income; comfort bought on credit, or aid refused."],
      ["Lévi: Daleth, the Door, Venus — nature as the doorway of form; what is loved takes shape here.", "Lévi reversed: the door is barred by over-indulgence; form smothers the force it should receive."],
      ["Papus: the third stage — the initiate learns generation: an idea must be carried, fed and born, not merely conceived.", "Papus reversed: the carrying is neglected or overprotected; either starves the birth."],
      ["Waite: the Venus shield and the wheat say the veil plainly for once: the spirit grows by being fed, not flogged.", "Waite reversed: the garden is untended while its keeper waits to feel inspired; the inner season turns without her."],
      ["Smith: she does not chase anything in this picture — the waterfall, the wheat, the cushions all come to her; receiving is a posture, learn it.", "Smith reversed: inverted, the crown slips; giving from an empty lap is the scene's quiet warning."],
      ["Crowley: the Empress, Daleth, Venus — salt and the door; well-dignified, desire and form are in alchemical balance.", "Crowley reversed: Venus ill-dignified — sweetness ferments; pleasure without structure dissolves the work."],
      ["Jodorowsky: what did your mother teach your body about deserving? Eat, rest and receive once today without paying for it in guilt.", "Jodorowsky reversed: the maternal script runs the kitchen of your life; notice whose hunger you feed first."],
      ["Pollack: the hero meets the Great Mother chapter — the part of the story where the world itself is the teacher.", "Pollack reversed: the hero refuses nurture and calls it independence; the story dries at the root."]
    ],
    "The Emperor": [
      ["Etteilla: authority decides — an employer, official or father figure; papers, orders and outcomes in your favour if you stand straight.", "Etteilla reversed: a superior blocks you, or rules are used against you; expect a hard no from the chair."],
      ["Lévi: Heh, the Window, Aries — the revealed order; law is a window, not a wall, for the one who aligns with it.", "Lévi reversed: the window is shuttered; force replaces law and the current turns against the throne."],
      ["Papus: the fourth stage — the initiate becomes the builder; the cube is cut, the realm is administered.", "Papus reversed: the builder rules the blueprint instead of the land; administration eats the mission."],
      ["Waite: ram heads on a stone throne, mountains bare behind — Waite's veil: dominion earned in a hard country, kept by vigilance.", "Waite reversed: the sceptre is gripped because the hand fears it is empty; dominion decays into mere control."],
      ["Smith: he sits sideways, armoured under the robe, one ankle crossed — even the Emperor in her picture is a man, tired in a particular chair.", "Smith reversed: inverted, the throne tips; ask who propped it up and at what price."],
      ["Crowley: the Emperor, Aries — and Crowley gives him Tzaddi, not Heh, by the Book of the Law's exchange; sulphur, war and rule in one formula.", "Crowley reversed: Aries ill-dignified — rule by temper; the fire that should govern merely burns."],
      ["Jodorowsky: whose chair are you still trying to win, or to topple? Your father's ghost is not an employer. Build your own seat.", "Jodorowsky reversed: the inner tyrant speaks in a borrowed voice; identify the accent and it loses half its power."],
      ["Pollack: the hero meets the Father chapter — structure as a character: what it protects, what it costs, what it fears.", "Pollack reversed: the hero either kneels to the old king or burns the kingdom; the story wants a third act."]
    ],
    "The Hierophant": [
      ["Etteilla: a priest, teacher or official ceremony; marriage, contract or blessing — the matter goes through proper channels.", "Etteilla reversed: bad counsel or a ceremony delayed; the official route stalls, or the adviser serves himself."],
      ["Lévi: Vau, the Nail, Taurus — the letter that joins; doctrine is the nail fastening spirit to form.", "Lévi reversed: the nail is driven into the wrong beam; joined to a dead form, the current cannot pass."],
      ["Papus: the fifth stage — the initiate receives the teaching from a living chain, not from a book alone.", "Papus reversed: the chain is imitated, not joined; titles without transmission, robes without fire."],
      ["Waite: two acolytes, crossed keys, a raised blessing — Waite keeps the veil institutional: the mystery survives inside the rite that guards it.", "Waite reversed: the rite is performed while its meaning sleeps; or the seeker must leave the temple to find it."],
      ["Smith: she painted the blessing hand with two fingers up and the keys crossed at his feet — who in the picture actually holds access, and who kneels for it?", "Smith reversed: inverted, the keys fall away from the feet; access was nearer the ground than the throne all along."],
      ["Crowley: the Hierophant, Vau, Taurus — the secret of the aeon taught in the temple; well-dignified, tradition carries current.", "Crowley reversed: Taurus ill-dignified — the teaching hardens into dogma; the temple becomes a warehouse."],
      ["Jodorowsky: what rule did your family call sacred that was only fear in costume? Honour the teaching, retire the costume.", "Jodorowsky reversed: you rebel against a doctrine you still obey internally; the argument is with an introject, not a priest."],
      ["Pollack: the hero enters the chapter of the tribe's story — the beliefs handed down before choice was possible.", "Pollack reversed: the hero must edit the inherited story; Pollack's question is which lines are yours to keep."]
    ]
  };
  LINES["The Lovers"] = [
    ["Etteilla: a union, proposal or partnership is announced; the choice made now binds, in love or in business.", "Etteilla reversed: a split, a refused proposal, or two offers where both cost more than they show."],
    ["Lévi: Zayin, the Sword, Gemini — the letter divides so the will can choose; love here is an act of discrimination.", "Lévi reversed: the sword cuts the wrong seam; a choice made to end discomfort, not to join rightly."],
    ["Papus: the sixth stage — the initiate stands between two roads and learns that not choosing is also an initiation, into drift.", "Papus reversed: the roads are avoided by standing still; the stage is failed by postponement, not by error."],
    ["Waite: an angel over two figures, a tree of flames and a tree of fruit — Waite's veil: every real choice is blessed and costly at once.", "Waite reversed: the blessing is asked for a choice the heart has not actually made; the veil stays closed."],
    ["Smith: notice the figures do not touch — the space between them is the picture's real subject; what fills that space in yours?", "Smith reversed: inverted, the angel hangs below; the decision is being made upside-down, by pressure instead of desire."],
    ["Crowley: the Lovers, Zayin, Gemini — analysis and synthesis, the sword that separates to understand; well-dignified, the union is intelligent.", "Crowley reversed: Gemini ill-dignified — division without reunion; talk multiplies, the bond thins."],
    ["Jodorowsky: which parent's marriage are you re-enacting or refusing? Choose once as yourself, in the body, today.", "Jodorowsky reversed: a third ghost sits between the couple — an ex, a parent, a rule; name the ghost before deciding."],
    ["Pollack: the hero reaches the chapter where the story doubles — another person's tale braids into theirs, and neither stays single.", "Pollack reversed: the braid is refused or forced; the story stalls at the threshold of the other."]
  ];
  LINES["The Chariot"] = [
    ["Etteilla: travel, a vehicle, a victory in a contest or dispute; you advance and are seen advancing.", "Etteilla reversed: a journey delayed, a vehicle fails, or a rival takes the road first."],
    ["Lévi: Cheth, the Fence, Cancer — the enclosed field where force is gathered; the chariot moves because its walls hold.", "Lévi reversed: the fence is breached or becomes a prison; gathered force leaks or turns inward."],
    ["Papus: the seventh stage — the initiate rides; will, feeling and mind are harnessed to one direction or the cart does not move.", "Papus reversed: the horses pull apart; the stage is mastery of reins, and the reins are currently dropped."],
    ["Waite: sphinxes, black and white, harnessed without reins — Waite's secret: the true driver steers by will, not by bit and bridle.", "Waite reversed: the will is asserted but not aimed; motion substitutes for direction, and the veil shows it."],
    ["Smith: the driver holds no reins in her picture and the city is already behind him — he left before he felt ready; that is the whole technique.", "Smith reversed: inverted, the canopy's stars fall first; the plan's covering — timing, shelter, support — is what failed."],
    ["Crowley: the Chariot, Cheth, Cancer — the Grail carried into action; well-dignified, the quest and the vehicle are one.", "Crowley reversed: Cancer ill-dignified — the shell cracks under speed; protect the cargo before pressing on."],
    ["Jodorowsky: where is your body actually going while your mouth says elsewhere? Pick the direction with your feet this week.", "Jodorowsky reversed: an old family order — stay, do not leave, do not outrun us — holds the brake under your own foot."],
    ["Pollack: the hero leaves the city of the early chapters; this is the page where the journey becomes chosen, not assigned.", "Pollack reversed: the hero circles the walls; Pollack would ask what home the circling is still protecting."]
  ];
  LINES["Strength"] = [
    ["Etteilla: patience wins the matter; a woman's calm influence, and health or courage returning — slowly, then fully.", "Etteilla reversed: temper or impatience spoils it; a confrontation arrives before you are ready for it."],
    ["Lévi: Teth, the Serpent, Leo — the force is mastered by being encircled, not crushed; the letter coils around the fire.", "Lévi reversed: the coil slips; force either bursts out or is strangled — both are failures of the same hand."],
    ["Papus: the eighth stage in the older order — the initiate learns the beast is an ally whose mouth closes for a gentle hand.", "Papus reversed: the stage is forced; the beast obeys today and remembers it tomorrow."],
    ["Waite: she closes the lion's jaws with bare hands and an infinity sign overhead — Waite's veil: the highest power in the deck wears no weapon.", "Waite reversed: the gentle hand trembles or grabs; the inner lion reads hesitation as an invitation."],
    ["Smith: flowers in her hair, white dress, no chain in sight — she painted mastery as good manners toward a dangerous animal; copy the manners.", "Smith reversed: inverted, the lion hangs above her; the feeling you managed by day is managing the night."],
    ["Crowley: Lust in the Thoth — Teth, Leo — strength as joy in force, not its suppression; well-dignified, the beast and rider agree.", "Crowley reversed: Leo ill-dignified — force spent on display; the fire performs instead of working."],
    ["Jodorowsky: anger, appetite, grief — which animal in you was called bad as a child? Feed it attention before it feeds on you.", "Jodorowsky reversed: the body is holding the jaw shut for you — jaw, shoulders, gut; the unspoken is stored, not solved."],
    ["Pollack: the hero learns this chapter's law: the lion is not slain in a mature story, it is befriended — the journey changes genre here.", "Pollack reversed: the hero tries the old slaying again; the story refuses, and the lion grows by being fought."]
  ];
  LINES["The Hermit"] = [
    ["Etteilla: withdraw and wait; an older adviser, a delay that protects you, news arriving late but true.", "Etteilla reversed: isolation overshoots — a refusal of help, or advice ignored that should not have been."],
    ["Lévi: Yod, the Hand, Virgo — the seed-letter, the hand that sows in darkness; the path narrows to a single flame.", "Lévi reversed: the hand closes on the seed; what should be planted is hoarded, and darkness stops teaching."],
    ["Papus: the ninth stage — the initiate carries the lamp into the cave by design; this solitude is a grade, not an exile.", "Papus reversed: the cave is entered without the lamp's discipline; withdrawal becomes mere hiding."],
    ["Waite: a six-pointed star inside a lantern on a snowy peak — Waite's veil: the light was never lost, it was carried up on purpose.", "Waite reversed: the lantern is hooded against seekers who need it — including, Waite would say, the seeker's own future self."],
    ["Smith: his cloak covers everything but the lamp hand — she painted a man reduced to one function: holding light steady in cold; be that economical.", "Smith reversed: inverted, the lantern points at the ground; the search has shrunk to the already-known patch."],
    ["Crowley: the Hermit, Yod, Virgo — the secret seed and the lamp of Thoth; well-dignified, withdrawal is fertile, not empty.", "Crowley reversed: Virgo ill-dignified — analysis replaces the quest; the lamp illuminates only lists."],
    ["Jodorowsky: solitude or loneliness — your body knows which one this is; honour the answer with one deliberate evening, or one deliberate call.", "Jodorowsky reversed: the hermitage is an old child's hiding place; the adult is safe now and has not been told."],
    ["Pollack: the hero's journey turns inward at this chapter; the road disappears so the traveller can be found.", "Pollack reversed: the hero refuses the inward turn and keeps walking in circles on the outer road."]
  ];
  LINES["Wheel of Fortune"] = [
    ["Etteilla: a turn of luck, an unexpected gain or visitor; the matter changes hands — be ready to move when it does.", "Etteilla reversed: the turn goes against you this round; a delay, a missed opening, luck arriving for the other party."],
    ["Lévi: Kaph, the Palm, Jupiter — the grasping hand of fortune; the wheel is the letter's circle, and the wise hold its hub, not its rim.", "Lévi reversed: the rim is gripped and the hand is dragged; cycles obeyed blindly become fate instead of material."],
    ["Papus: the tenth stage — the initiate sees the wheel whole: rise and fall are one mechanism, and the centre does not move.", "Papus reversed: the stage is read from the rim; every rise feels like merit and every fall like injustice."],
    ["Waite: a sphinx with a sword sits on top, neither rising nor falling — Waite's veil: something in the picture is exempt from the turn, and it is the point.", "Waite reversed: the wheel turns and the lesson repeats at the lower octave; Waite would ask what was not learned at the top."],
    ["Smith: creatures ride the rim reading a book, carrying a sword, falling headfirst — everyone on her wheel is busy; only the sphinx is still; practise the still job.", "Smith reversed: inverted, the falling creature is you this quarter; the picture promises the rim keeps moving — that is the comfort."],
    ["Crowley: Fortune, Kaph, Jupiter — the wheel of the three gunas turning; well-dignified, change itself is the asset.", "Crowley reversed: Jupiter ill-dignified — expansion mistimed; the wheel offers and the hand grabs at the wrong spoke."],
    ["Jodorowsky: your family rode this wheel with a motto — grab, hide, endure? Notice which spoke your hand reaches for by habit.", "Jodorowsky reversed: you are waiting for the wheel to apologise; it will not — the act must be yours, small and this week."],
    ["Pollack: the hero discovers the story has a wheel under it; chapters repeat with new costumes until the pattern itself is read.", "Pollack reversed: the same chapter returns wearing a false moustache; Pollack's hero recognises it a page sooner this time."]
  ];
  LINES["Justice"] = [
    ["Etteilla: law, contracts and accounts — a fair outcome if your papers are honest; expect a decision, a signature, a settlement.", "Etteilla reversed: an unfair ruling, a disputed account, or paperwork that does not survive inspection."],
    ["Lévi: Lamed, the Ox-goad, Libra — the letter that prods the ox and balances the field; equilibrium is a practice, not a mood.", "Lévi reversed: the goad is used without the balance; correction becomes punishment and the current rebels."],
    ["Papus: the eleventh stage in the older order — the initiate weighs his own acts before any court does; the scales are internal first.", "Papus reversed: the weighing is outsourced to opinion; the stage fails until the scales come home."],
    ["Waite: sword upright, scales level, veil between pillars — Waite's veil: true judgment is blind to persons and awake to acts.", "Waite reversed: the scales tip toward the familiar name; Waite would call the verdict inwardly reversed too."],
    ["Smith: she painted the figure looking straight out at you — this is the one card that returns your gaze; answer it as honestly as it asks.", "Smith reversed: inverted, the sword points down; a decision is being unmade by delay, which is also a decision."],
    ["Crowley: Adjustment, Lamed, Libra — karma as exact accounting, the universe balancing itself through you; well-dignified, the correction is clean.", "Crowley reversed: Libra ill-dignified — the account is fudged; small dishonesties compound at this rate."],
    ["Jodorowsky: whose law do you still plead before — a parent, a church, a courtroom in your head? State your own verdict once, aloud.", "Jodorowsky reversed: guilt is doing the judging and it never adjourns; separate the act from the child who learned to fear it."],
    ["Pollack: the hero meets the chapter of consequences — not punishment, pattern; the story balances because the hero finally reads the ledger.", "Pollack reversed: the ledger is kept by someone else in the story; the hero must audit it before paying it."]
  ];
  LINES["The Hanged Man"] = [
    ["Etteilla: a pause, a sacrifice, a matter suspended — nothing moves this week, and forcing it costs more than waiting.", "Etteilla reversed: the suspension ends or was pointless; a sacrifice made for someone who did not want it."],
    ["Lévi: Mem, Water — the letter of the waters; the current is learned by surrendering to it, and the gallows is a living tree.", "Lévi reversed: the waters are resisted at the exact moment they would have carried; struggle is the only undertow."],
    ["Papus: the twelfth stage — the initiate hangs by his own choice, head down, seeing the doctrine inverted and therefore whole.", "Papus reversed: the suspension is suffered, not chosen; the stage teaches only when the hanging is voluntary."],
    ["Waite: a halo around a calm face, the free leg crossed in a four — Waite's famous veil: this is not a punishment scene, it is a chosen trance.", "Waite reversed: the trance has outstayed its revelation; Waite would gently ask what the hanging is now avoiding."],
    ["Smith: one foot tied, hands hidden, face serene — she painted discomfort without a trace of panic; borrow the face before borrowing the philosophy.", "Smith reversed: upright again in effect — the figure comes down; if the picture flips back, so does the situation: act."],
    ["Crowley: the Hanged Man, Mem, Water — the drowned god formula, sacrifice as the price of light; well-dignified, the surrender is precise.", "Crowley reversed: Water ill-dignified — sacrifice without the formula; suffering that buys nothing is just leakage."],
    ["Jodorowsky: what are you suspended from in the body — a decision, a grief, a womb-old waiting? Hang deliberately for one hour, then cut one cord.", "Jodorowsky reversed: martyrdom was the family's currency and you are still paying with it; the exchange rate is a lie."],
    ["Pollack: the hero is hung between chapters — the old story ended, the new one unbegun; Pollack treats this page as sacred, not stalled.", "Pollack reversed: the hero climbs down back into the old chapter because its pain is at least familiar."]
  ];
  LINES["Death"] = [
    ["Etteilla: an ending with paperwork — a closure, an inheritance matter, a door shut for good; grief, but also settlement.", "Etteilla reversed: the ending drags; a closure postponed, a contract or grief that refuses its final signature."],
    ["Lévi: Nun, the Fish, Scorpio — the letter of the fish in deep water; what dies in one form propagates in another.", "Lévi reversed: the propagation is blocked; a form is preserved past its life and the water stagnates."],
    ["Papus: the thirteenth stage — the initiate dies to the earlier grades; Papus insists the stage is a door with a number, not a threat.", "Papus reversed: the initiation is refused at the threshold; the old grade is clung to until it confines."],
    ["Waite: a fallen king, a praying bishop, a child with flowers, and a sun rising between two towers — Waite's veil is the sunrise: read the whole picture, not only the rider.", "Waite reversed: the towers are watched instead of the sun; the ending is real, but so is the obstruction of its light."],
    ["Smith: the child in her picture offers flowers to the skeleton without flinching — she painted the correct posture toward an ending: curious, upright, unarmed.", "Smith reversed: inverted, the white horse hangs above the king; power refuses to move on, and the scene waits on it."],
    ["Crowley: Death, Nun, Scorpio — the fish, the serpent, the eagle; in Thoth terms, putrefaction as the engine of new form, well-dignified as transformation.", "Crowley reversed: Scorpio ill-dignified — the change is resisted at the chemical level; what will not rot cannot feed anything."],
    ["Jodorowsky: bury one thing properly — an object, a name, a photograph — with a small rite; the unconscious believes ceremonies, not announcements.", "Jodorowsky reversed: an unburied dead thing is being fed at your table; grief postponed becomes a resident."],
    ["Pollack: the hero's story loses a character, a home or a self at this chapter — and Pollack is plain that the book continues, changed in genre.", "Pollack reversed: the hero keeps the lost chapter open on the desk; the new chapter cannot be written on a used page."]
  ];
  LINES["Temperance"] = [
    ["Etteilla: moderation pays — a reconciliation, a debt arranged, health improving by regimen; the middle course wins the matter.", "Etteilla reversed: excess or a broken arrangement; two parties mix badly and the measure is lost."],
    ["Lévi: Samekh, the Prop, Sagittarius — the letter that supports; the current is held upright by constant small adjustment.", "Lévi reversed: the prop is kicked away in a moment of zeal; what stood by balance falls by enthusiasm."],
    ["Papus: the fourteenth stage — the initiate pours from vessel to vessel without spilling; the doctrine is circulation, not stillness.", "Papus reversed: the pouring stops or floods; the stage is rhythm, and the rhythm is currently broken."],
    ["Waite: one foot in the water, one on land, irises at the bank — Waite's veil: the angel belongs to both worlds by visiting each daily.", "Waite reversed: one world is lived in and the other only visited in theory; the mixture thins to water."],
    ["Smith: the water pours sideways between cups and does not fall — she painted the impossible calmly; your task is the calm, the pour follows.", "Smith reversed: inverted, both cups empty downward; reserves are being spent in two directions at once."],
    ["Crowley: Art in the Thoth — Samekh, Sagittarius — the alchemical wedding in one vessel; well-dignified, opposites produce the third thing.", "Crowley reversed: Sagittarius ill-dignified — the mixture is aimed at no target; arrows of good intention, scattered."],
    ["Jodorowsky: where does your body run hot and cold by turns — sleep, hunger, temper? Regulate one rhythm for a week as the whole prescription.", "Jodorowsky reversed: the family recipe was feast or famine; your nervous system still cooks by it."],
    ["Pollack: after Death, the hero learns the quieter chapter: healing is a mixing, day by day, of what survived with what is arriving.", "Pollack reversed: the hero wants the healed chapter to start with a trumpet; the story insists on a ladle instead."]
  ];
  LINES["The Devil"] = [
    ["Etteilla: a bad bargain, a debt, a liaison that costs; money or desire is holding the pen — read every term before signing anything.", "Etteilla reversed: the bargain is broken or refused; you walk away from the hook, poorer in fantasy and richer in fact."],
    ["Lévi: Ayin, the Eye, Capricorn — the letter of seeing; the devil in Lévi is a force mis-seen, a current worshipped instead of used.", "Lévi reversed: the eye opens; what was called fate is seen as a mechanism, and mechanisms can be stopped."],
    ["Papus: the fifteenth stage — the initiate meets the guardian of the threshold in its grossest form: appetite wearing a crown.", "Papus reversed: the guardian is named and therefore halved; the stage turns when the appetite is studied, not obeyed."],
    ["Waite: the chains around the two figures' necks are loose — Waite's most practical veil: they could step out, and the horror is that they have not.", "Waite reversed: one figure tests the chain and finds the slack; Waite would call that the beginning of the exorcism."],
    ["Smith: she gave the little figures a torch and grapes and expressions that are not quite miserable — comfort is in the picture on purpose; find yours.", "Smith reversed: inverted, the pedestal is on top; the thing you served is being served notice."],
    ["Crowley: the Devil, Ayin, Capricorn — the goat on the mountain, creative energy at its most material; well-dignified, the force builds if it is aimed.", "Crowley reversed: Capricorn ill-dignified — the building force feeds the bondage instead; aim is everything here."],
    ["Jodorowsky: addiction, money, sex, outrage — which chain did your family polish and call normal? Touch the real link, in the body, honestly.", "Jodorowsky reversed: you are ready to leave a pact you never signed; a small symbolic severance, done once, done completely."],
    ["Pollack: the hero descends to the chapter where the villain is a habit with a face; Pollack's stories defeat it by recognition, not by sword.", "Pollack reversed: the hero stops feeding the villain its favourite scene; the chapter shortens noticeably."]
  ];
  LINES["The Tower"] = [
    ["Etteilla: a fall, a rupture, a plan or building struck down; news of a collapse — keep money and pride away from the edge this week.", "Etteilla reversed: the blow lands softer, or the collapse is averted at cost; a warning was heeded in time."],
    ["Lévi: Peh, the Mouth, Mars — the letter of speech as lightning; what is uttered at this voltage cannot be unsaid, and structures hear it.", "Lévi reversed: the bolt is grounded; the word that would have shattered is swallowed, and the tower keeps a crack instead of a grave."],
    ["Papus: the sixteenth stage — the initiate's false temple falls; Papus counts the rubble a mercy, since the building was the prison.", "Papus reversed: the temple totters but stands another season; repairs made now are postponements, priced accordingly."],
    ["Waite: a crown is struck off, not a head — Waite's veil: what falls here is a pretension of permanence, and the figures fall out of a place, not out of the world.", "Waite reversed: the fall is inward — a private certainty collapses where no one can applaud or catch; rebuild quietly."],
    ["Smith: flames come out of every window in her picture, even the unhit ones — the fire was already inside the building; ask what was smouldering.", "Smith reversed: inverted, the figures fall upward into the sky of the card; a disaster reveals an exit that was over your head all along."],
    ["Crowley: the Tower, Peh, Mars — the mouth of Shiva, destruction as liberation of the imprisoned god; well-dignified, the blow is surgical.", "Crowley reversed: Mars ill-dignified — destruction without the liberation; guard against the second, pointless explosion."],
    ["Jodorowsky: let one false structure fall on paper first — write what your life looks like if it goes; the body calms when the scene is named.", "Jodorowsky reversed: you are rebuilding the tower each night in your sleep; the family blueprint is in your dreams, not your future."],
    ["Pollack: every long story has this chapter — the castle the hero built in chapter three cannot house the person from chapter sixteen.", "Pollack reversed: the hero patches the castle once more; the story allows it, and quietly schedules the weather."]
  ];
  LINES["The Star"] = [
    ["Etteilla: hope with evidence — help arrives, health or credit recovers, a wish is granted in a practical form; expect a kind message.", "Etteilla reversed: hope delayed or a promise watered down; aid comes smaller or later than announced."],
    ["Lévi: Tzaddi, the Fish-hook, Aquarius in the Golden Dawn order — the letter catches what the waters hide; aspiration is a technique here.", "Lévi reversed: the hook is cast in daylight noise; the catch requires the quiet hours and is currently postponed."],
    ["Papus: the seventeenth stage — after the fall, the initiate is shown the stars without a temple roof; guidance is direct now.", "Papus reversed: the stars are looked for through the old roof; guidance is available but the view is obstructed by habit."],
    ["Waite: she pours on land and water alike, one great star and seven small — Waite's veil: the gift is given without calculating the return, and that is why it returns.", "Waite reversed: the pouring is measured and anxious; Waite would say the inner reservoir refills only when the hand opens."],
    ["Smith: she is naked, kneeling, unhurried, with one foot on the water that does not sink — Smith painted trust as a physical skill; practise it in one small place.", "Smith reversed: inverted, the water pours off the card's edge; you are giving to a ground that cannot hold it — choose another field."],
    ["Crowley: the Star — and Crowley gives her Heh by the great exchange, the Star as the window of the new aeon; well-dignified, hope is structural, not sentimental.", "Crowley reversed: Aquarius ill-dignified — the vision is broadcast before it is built; let it gather weight in private."],
    ["Jodorowsky: after the family's storms, whose voice still tells you not to expect? Pour one cup for your own future tonight, concretely: a date, a place, a first step.", "Jodorowsky reversed: hope was mocked in your house and the mockery moved in; evict it with one kept promise to yourself."],
    ["Pollack: the hero, stripped of castle and crown, finds the story has a sky; this chapter restores by reduction — less, and therefore true.", "Pollack reversed: the hero waits to feel hopeful before acting hopeful; Pollack's order is the reverse, and the chapter knows it."]
  ];
  LINES["The Moon"] = [
    ["Etteilla: deception or confusion in the matter — a false friend, a muddled message, travel by night; sign nothing until the fog lifts.", "Etteilla reversed: the deception surfaces; a lie is exposed or the confusion begins, finally, to clear."],
    ["Lévi: Qoph, the Back of the Head, Pisces — the letter of the part of us that sees in sleep; the path here is walked by the body's older eyes.", "Lévi reversed: the dream-life is all noise and appetite; the older eyes are tired and should be rested, not consulted."],
    ["Papus: the eighteenth stage — the initiate crosses the haunted marsh where every fear wears his own face; the stage is passed by walking, not fighting.", "Papus reversed: the marsh is circled for the third time; the stage wants a straight line at walking pace."],
    ["Waite: a dog and a wolf, one tame, one wild, both baying at the same moon — Waite's veil: the animal in us answers this light in both its voices.", "Waite reversed: the crayfish sinks back; what was rising from the deep is postponed, not cancelled — Waite would keep the appointment book open."],
    ["Smith: the crayfish climbs out of the pool at the bottom of her picture and nobody on the path has noticed yet — the smallest figure in the scene is the news; check the bottom of yours.", "Smith reversed: inverted, the moon's face is at your feet; the confusion is smaller and nearer than the towers made it look."],
    ["Crowley: the Moon, Qoph, Pisces — the gate of resurrection through the darkest water; well-dignified, the dream is a true instrument, cleaned before use.", "Crowley reversed: Pisces ill-dignified — the instrument fogs; dreams this week are weather, not charts."],
    ["Jodorowsky: write tonight's dream before the phone; your body staged it and cast it, and one figure in it is wearing your childhood face.", "Jodorowsky reversed: an old family ghost does the haunting on schedule; change one nightly ritual and watch the ghost miss its cue."],
    ["Pollack: the hero enters the chapter where the map is wrong on purpose; Pollack's travellers grow by learning which fears are signposts and which are scenery.", "Pollack reversed: the fog thins at the edges of the chapter; the hero stops demanding noon at midnight."]
  ];
  LINES["The Sun"] = [
    ["Etteilla: success, a birth or celebration, money or honour arriving in daylight; the matter ends well and publicly.", "Etteilla reversed: success delayed or dimmed — a celebration postponed, a yes that arrives as a qualified maybe."],
    ["Lévi: Resh, the Head, the Sun — the letter of the radiant head; the current here is simple: consciousness at noon, no shadow to negotiate with.", "Lévi reversed: clouds, not night — the head is bowed by a passing mood; Lévi would prescribe waiting one honest day."],
    ["Papus: the nineteenth stage — the initiate walks in the light he once sought by lamplight; the doctrine fits like daylight, without effort.", "Papus reversed: the stage is glimpsed, not held; the initiate still reaches for the lamp at noon out of habit."],
    ["Waite: a child on a white horse, sunflowers taller than the wall — Waite's veil: the highest secret in this card is that there is no secret in it.", "Waite reversed: the joy is real but partially eclipsed by an old expectation; Waite would remove the expectation, not the sun."],
    ["Smith: the child holds a banner bigger than he is and is not struggling — she painted happiness as something carried easily or not at all; drop one heavy banner.", "Smith reversed: inverted, the sunflowers face down; an audience you are performing for is facing the wrong way — turn around."],
    ["Crowley: the Sun, Resh — the Lord of the Fire of the World in his noon strength; well-dignified, vitality itself is the answer to the question.", "Crowley reversed: the Sun ill-dignified is a contradiction the Thoth reads as glare — success that dazzles instead of warming; shade one part of the plan."],
    ["Jodorowsky: your inner child was not frivolous, he was accurate; schedule the exact pleasure he names this week, without improving it.", "Jodorowsky reversed: joy was rationed in your family and the ration book is still in your pocket; spend one page of it deliberately."],
    ["Pollack: the hero reaches the clearest chapter of the book — Pollack notes the journey does not end here, but it is finally being lived in daylight.", "Pollack reversed: the hero squints after the long marsh; the story allows the eyes a page to adjust."]
  ];
  LINES["Judgement"] = [
    ["Etteilla: a summons, a verdict, news that revives an old matter; an inheritance, a call, an account finally settled.", "Etteilla reversed: the verdict is delayed or goes unheard; a summons ignored becomes a costlier one."],
    ["Lévi: Shin, the Tooth, Fire — the letter of the flame that bites and renews; the call is the current itself, heard in the bone.", "Lévi reversed: the call is heard as noise; the fire is present but the ear is turned — repetition will do the teaching."],
    ["Papus: the twentieth stage — the initiate rises from the tomb of the earlier grades; what was learned in secret is now lived in the open.", "Papus reversed: the tomb is comfortable and the trumpet is treated as weather; the stage waits without anger."],
    ["Waite: an angel, a banner, open coffins and arms rising toward the sound — Waite's veil: the dead thing answering the call is a self, not a body.", "Waite reversed: one coffin stays shut in Waite's picture too — the part of the self that has not yet agreed to rise; address it by name."],
    ["Smith: she painted whole families rising, grey as stone, arms up like people stretching after long sleep — the mood is morning, not courtroom; answer it that way.", "Smith reversed: inverted, the angel is below and the sleepers above; the call is coming from inside the house, not from any authority."],
    ["Crowley: the Aeon, Shin, Fire — the old judgement replaced by the new aeon's open call; well-dignified, the past is not weighed, it is outgrown.", "Crowley reversed: Fire ill-dignified — the call is answered with the old aeon's fears; update the court before appealing to it."],
    ["Jodorowsky: a dead voice in the family is still giving orders; thank it, bury it, and answer the trumpet with your own adult voice this week.", "Jodorowsky reversed: you keep resurrecting an old self because its pain is documented; let the archive close one file."],
    ["Pollack: the hero hears the chapter where all the earlier chapters are called into one room; Pollack's point is integration — nothing learned is wasted.", "Pollack reversed: the hero answers for only half the past selves; the rest knock later, at a less convenient hour."]
  ];
  LINES["The World"] = [
    ["Etteilla: completion and reward — a journey's end, a success confirmed, money or honour from abroad or at a distance.", "Etteilla reversed: the completion is delayed at the last step; a final paper, payment or arrival is still in transit."],
    ["Lévi: Tau, the Cross, Saturn — the last letter, the mark that seals the alphabet; the current completes its circuit and the house stands.", "Lévi reversed: the seal is pressed before the letter is finished; one more line is owed before the circuit closes."],
    ["Papus: the twenty-first stage — the initiate is shown the whole: the four suits, the four corners, one dancer; the doctrine was a circle all along.", "Papus reversed: the circle is seen but not yet entered; the stage is complete except for the stepping in."],
    ["Waite: a dancer in a laurel wreath, a figure in every corner — Waite's last veil is a synthesis: the end of the trumps is a dance, not a throne.", "Waite reversed: the wreath is nearly closed; Waite would look for the one corner figure still unacknowledged and thank it."],
    ["Smith: she dances inside the wreath holding two wands, balanced mid-turn — the only figure in the majors who is plainly enjoying the ending; let the finish be enjoyed, not filed.", "Smith reversed: inverted, she dances anyway; the picture's lesson is that a delayed wreath is still a wreath — keep turning."],
    ["Crowley: the Universe, Tau, Saturn — the final formula, the maiden and the beast in one diagram; well-dignified, the work is whole and can bear weight.", "Crowley reversed: Saturn ill-dignified — the whole is heavy in the wrong places; redistribute the load before declaring completion."],
    ["Jodorowsky: complete one circle in the body — finish the course, the room, the letter — and mark it with a meal; your unconscious files unfinished things as debts.", "Jodorowsky reversed: a family pattern of almost-finishing is running; the last ten percent is where the ancestors stopped, which is why it is yours."],
    ["Pollack: the hero becomes the dancer — the story's last chapter is the first chapter understood; Pollack ends the journey where the Fool began, awake this time.", "Pollack reversed: the hero tries to start the sequel before the ending lands; let the last page be a page, not a doorway."]
  ];

  function linesFor(card, reversed) {
    if (!card || card.arcana !== "Major") return null;
    var entry = LINES[card.name];
    if (!entry) return null;
    var idx = reversed ? 1 : 0;
    return TRADITIONS.map(function (t, i) {
      return { id: t.id, name: t.name, lens: t.lens, line: entry[i][idx] };
    });
  }

  return { TRADITIONS: TRADITIONS, LINES: LINES, linesFor: linesFor };
});
