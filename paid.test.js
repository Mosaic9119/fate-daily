const assert=require("assert");
const Paid=require("./paid.js"), Astro=require("./astro.js"),
  Greats=require("./greats.js"), Tarot=require("./tarot-greats.js"),
  deck=require("./deck.js");
assert.strictEqual(Paid.WORKER_URL,"https://fate-daily-verify.fatedailyapp.workers.dev");
assert.strictEqual(Paid.CHECKOUT_ENDPOINT,Paid.WORKER_URL+"/checkout");
assert.strictEqual(Paid.VERIFY_ENDPOINT,Paid.WORKER_URL+"/verify");
assert.ok(!require("fs").readFileSync(__dirname+"/paid.js","utf8").includes("buy.stripe.com"),"no ungated Payment Link in paid.js");
assert.strictEqual(Paid.SUCCESS_URL,"https://fatedaily.app/reading.html");
// sign-based personalized
let r=Paid.buildReading({sign:"leo",focus:"person",question:"Will they come back?",person:"Alex",date:"2026-12-23"},
  {Astro,Greats,Tarot,deck});
assert.strictEqual(r.basis,"sign"); assert.strictEqual(r.masters.length,6);
assert.ok(r.masters.every(m=>m.reading.includes("Leo")||m.reading.includes("Alex")||m.reading.length>200));
assert.ok(r.masters[0].reading.includes("Leo"));
assert.strictEqual(r.tarot.masters.length,8);
assert.ok(r.doctrineMap.length===7 && r.modern.includes("Leo"));
// chart-based personalized
r=Paid.buildReading({birthDate:"1990-06-15",birthTime:"08:30",timeKnown:true,lat:46.87,lon:-96.79,offsetHours:-5,focus:"money",question:"My money?",date:"2026-12-23"},
  {Astro,Greats,Tarot,deck});
assert.strictEqual(r.basis,"chart"); assert.strictEqual(r.masters.length,6);
assert.ok(r.chart.planets.length>=9); assert.strictEqual(r.signName,"Gemini");
assert.strictEqual(r.tarot.masters.length,8);
// fallback empty still builds (form shown in browser when no saved data)
assert.strictEqual(Paid.hasData(Paid.normalize({})),false);
assert.strictEqual(Paid.normalize({sign:"bogus",birthDate:"nope"}).sign,"");
// merge keeps earlier sign when checkout gather is empty
let m=Paid.merge({sign:"aries",focus:"love"},{});
assert.strictEqual(m.sign,"aries"); assert.strictEqual(m.focus,"love");
// Defect 1 regression: the buyer's question must change the paid chart
// reading (free flow passes no question), every master cites a book/chapter
// method source, and the advertised dossier is actually built.
const qBase={birthDate:"1990-06-15",birthTime:"08:30",timeKnown:true,lat:46.87,lon:-96.79,offsetHours:-5,date:"2026-12-23"};
let noQ=Paid.buildReading({...qBase},{Astro,Greats,Tarot,deck});
let withQ=Paid.buildReading({...qBase,focus:"money",question:"Will my income grow?"},{Astro,Greats,Tarot,deck});
assert.ok(withQ.masters.some((m,i)=>m.reading!==noQ.masters[i].reading),
  "question/focus changes the paid chart masters (was byte-identical to free)");
assert.ok(withQ.masters.every(m=>m.reading.includes("money")),
  "every chart master addresses the topic (money)");
assert.ok(withQ.masters.every(m=>typeof m.source==="string" && m.source.length>20),
  "every chart master carries a method source");
assert.ok(/Tetrabiblos/.test(withQ.masters[0].source) && /Anthology/.test(withQ.masters[1].source) &&
  /Carmen/.test(withQ.masters[2].source) && /Astronomica/.test(withQ.masters[3].source) &&
  /Great Introduction/.test(withQ.masters[4].source) && /Christian Astrology/.test(withQ.masters[5].source),
  "sources name the method books");
assert.ok(withQ.dossier && withQ.dossier.house===2 && /Valens/.test(withQ.dossier.source) &&
  /Lilly/.test(withQ.dossier.disagreement), "dossier built for the question's house");
let signR=Paid.buildReading({sign:"leo",focus:"love",date:"2026-12-23"},{Astro,Greats,Tarot,deck});
assert.ok(signR.masters.every(m=>typeof m.source==="string" && m.source.length>20),
  "sign-based masters also carry method sources");
// Defect 2 regression: birthplace + IANA timezone survive normalize/merge,
// and buildReading converts local birth time with the real zone. The
// audit's failing nativity — 1985-01-01 03:30 in Fargo — must rise
// Scorpio; computed as 03:30 UTC at 0/0 (the old silent default) it
// wrongly rose Sagittarius.
let savedPlace=Paid.normalize({placeName:"Fargo, ND",tz:"America/Chicago",lat:46.8772,lon:-96.7898});
assert.strictEqual(savedPlace.placeName,"Fargo, ND");
assert.strictEqual(savedPlace.tz,"America/Chicago");
let mergedPlace=Paid.merge({placeName:"Fargo, ND",tz:"America/Chicago",lat:46.8772,lon:-96.7898},{sign:"scorpio"});
assert.strictEqual(mergedPlace.tz,"America/Chicago","merge keeps the saved timezone");
let auditCase=Paid.buildReading({birthDate:"1985-01-01",birthTime:"03:30",timeKnown:true,
  placeName:"Fargo, ND",tz:"America/Chicago",lat:46.8772,lon:-96.7898,date:"2026-12-23"},
  {Astro,Greats,Tarot,deck});
assert.strictEqual(auditCase.basis,"chart");
assert.strictEqual(auditCase.chart.ascendant.sign,"Scorpio",
  "tz-correct Ascendant is Scorpio, not the Sagittarius of the 0/0/0 default");
// Known time but no place at all: angles withheld + flagged, never 0/0/0.
let noPlace=Paid.buildReading({birthDate:"1985-01-01",birthTime:"03:30",timeKnown:true,date:"2026-12-23"},
  {Astro,Greats,Tarot,deck});
assert.strictEqual(noPlace.chart.ascendant,null,"angles withheld when birthplace is missing");
assert.strictEqual(noPlace.chart.placeMissing,true);
// Defect 3 regression: the tarot select stored the deck index ("0") as
// the card name; Tarot.interpret threw and all eight tarot masters
// silently dropped out of the paid reading.
assert.strictEqual(Paid.cardNameFromSelectValue("0",deck),"The Fool");
assert.strictEqual(Paid.cardNameFromSelectValue("21",deck),"The World");
assert.strictEqual(Paid.cardNameFromSelectValue("The Tower",deck),"The Tower");
let foolReading=Paid.buildReading({sign:"leo",cardName:"The Fool",date:"2026-12-23"},{Astro,Greats,Tarot,deck});
assert.strictEqual(foolReading.tarot.card.name,"The Fool");
assert.strictEqual(foolReading.tarot.masters.length,8);
let legacyIndex=Paid.buildReading({sign:"leo",cardName:"0",date:"2026-12-23"},{Astro,Greats,Tarot,deck});
assert.strictEqual(legacyIndex.tarot.card.name,"The Fool","legacy saved index heals to the card name");
assert.strictEqual(legacyIndex.tarot.masters.length,8);
let bogusCard=Paid.buildReading({sign:"leo",cardName:"The Banana",date:"2026-12-23"},{Astro,Greats,Tarot,deck});
assert.ok(bogusCard.tarot && bogusCard.tarot.masters.length===8,
  "unknown saved card falls back to the deterministic pull, tarot section survives");
// Defect 4 regression: quiz answers must reach the paid reading (app.js
// previously never called save(); checkout persisted an empty record
// and buildReading fell back to Capricorn). The month-by-month promise
// itself was made TRUE by forecast.js (Mosaic/Dot ruling, 2026-12-28
// 18:08 CST: build it, don't strike it) — forecast.test.js proves the
// delivery; the payload assertions below prove the quiz marks the
// record as the year-ahead product.
let payload=Paid.quizReadingPayload(
  {focus:"money",sign:{name:"Scorpio"},birth:"1990-06-15",name:"Alex"},
  {card:{name:"The Tower"},reversed:true});
assert.strictEqual(payload.sign,"scorpio");
assert.strictEqual(payload.focus,"money");
assert.strictEqual(payload.birthDate,"1990-06-15");
assert.strictEqual(payload.cardName,"The Tower");
assert.strictEqual(payload.reversed,true);
assert.strictEqual(payload.yearAhead,true,"quiz payload is the year-ahead product");
assert.strictEqual(payload.year,2027);
let quizReading=Paid.buildReading(payload,{Astro,Greats,Tarot,deck});
assert.strictEqual(quizReading.signName,"Scorpio","quiz sign survives to the reading (not Capricorn)");
assert.strictEqual(quizReading.data.focus,"money");
assert.strictEqual(quizReading.tarot.card.name,"The Tower");
assert.strictEqual(quizReading.tarot.masters.length,8);
const fs4=require("fs");
assert.ok(/month by month/i.test(fs4.readFileSync(__dirname+"/app.js","utf8")),
  "quiz copy promises the monthly breakdown that forecast.js delivers");
// Perplexity re-run regression (Dec 29, 12:09 CST): buildReading passed
// the card NAME (a string) to Tarot.interpret, so parseCard saw empty
// upright/reversed meanings and every paid tarot reading printed the
// filler "a turning in the matter at hand" — 156/156 cards failed by
// name, 0/156 as deck objects. Every deck card, both orientations, must
// now carry its real deck meaning into the paid reading.
for (const c of deck) {
  for (const rev of [false, true]) {
    const rr = Paid.buildReading({sign:"leo",cardName:c.name,reversed:rev,date:"2026-12-23"},{Astro,Greats,Tarot,deck});
    assert.ok(rr.tarot, "tarot section present for " + c.name);
    const want = (rev ? c.reversed : c.upright).replace(/\.\s*$/,"");
    assert.strictEqual(rr.tarot.card.meaning, want,
      c.name + (rev?" reversed":"") + " carries its real deck meaning, not the filler");
    assert.ok(rr.tarot.masters.every(m=>!m.reading.includes("a turning in the matter at hand")),
      c.name + (rev?" reversed":"") + ": no master prints the filler meaning");
  }
}
/* Returning-visitor regression (Perplexity re-check, Dec 31, 2026,
 * 07:27 CST): merge() skipped blank and false values from the incoming
 * record, so an old saved birth profile leaked into a new one and the
 * reading printed an Ascendant/birthplace from the old profile. A
 * birth profile and a drawn card are each ONE atomic set: an incoming
 * birthDate replaces birthDate/birthTime/timeKnown/placeName/tz/lat/
 * lon/offsetHours together (blanks and false included), and an
 * incoming cardName replaces cardName/cardId/reversed together. */
let oldProfile={birthDate:"1980-05-05",birthTime:"14:30",timeKnown:true,
  placeName:"New York, NY",tz:"America/New_York",lat:40.7128,lon:-74.006,offsetHours:-5};
// New order with only a date: no old time, place or timeKnown survives.
let dateOnly=Paid.merge(oldProfile,{birthDate:"1991-02-02"});
assert.strictEqual(dateOnly.birthDate,"1991-02-02");
assert.strictEqual(dateOnly.birthTime,"","date-only order does not inherit the old birth time");
assert.strictEqual(dateOnly.timeKnown,false,"date-only order does not inherit timeKnown");
assert.strictEqual(dateOnly.placeName,"","date-only order does not inherit the old birthplace");
assert.strictEqual(dateOnly.tz,"","date-only order does not inherit the old timezone");
assert.strictEqual(dateOnly.lat,null); assert.strictEqual(dateOnly.lon,null);
assert.strictEqual(dateOnly.offsetHours,null);
let dateOnlyReading=Paid.buildReading(dateOnly,{Astro,Greats,Tarot,deck});
assert.ok(!dateOnlyReading.chart || !dateOnlyReading.chart.ascendant,
  "date-only reading prints no Ascendant from the old profile");
// New date, Chicago, 09:00, "unknown time" ticked: saved as time unknown.
let unknownTime=Paid.merge(oldProfile,{birthDate:"1991-02-02",birthTime:"09:00",
  timeKnown:false,placeName:"Chicago, IL",tz:"America/Chicago",lat:41.8781,lon:-87.6298,offsetHours:-6});
assert.strictEqual(unknownTime.placeName,"Chicago, IL");
assert.strictEqual(unknownTime.birthTime,"09:00");
assert.strictEqual(unknownTime.timeKnown,false,
  "an incoming timeKnown=false is not overwritten by the saved true");
// The re-personalize form passes its birth fields explicitly, blanks
// included, alongside the birth date — that must clear a time/city.
let formCleared=Paid.merge(unknownTime,{birthDate:"1991-02-02",birthTime:"",
  timeKnown:false,placeName:"",tz:"",lat:"",lon:"",offsetHours:""});
assert.strictEqual(formCleared.birthTime,"","the form can clear a birth time");
assert.strictEqual(formCleared.placeName,"","the form can clear a birthplace");
assert.strictEqual(formCleared.tz,""); assert.strictEqual(formCleared.lat,null);
assert.strictEqual(formCleared.lon,null); assert.strictEqual(formCleared.offsetHours,null);
// save() directly, with a stubbed localStorage: a new upright card
// must not stay reversed just because the earlier card was reversed.
(function(){
  const store={};
  global.localStorage={
    getItem:(k)=>(k in store?store[k]:null),
    setItem:(k,v)=>{store[k]=String(v);},
    removeItem:(k)=>{delete store[k];}
  };
  try {
    const towerIdx=deck.findIndex(c=>c.name==="The Tower");
    let first=Paid.save({sign:"leo",cardName:"The Tower",cardId:towerIdx,reversed:true});
    assert.strictEqual(first.reversed,true);
    let second=Paid.save({cardName:"The Star",reversed:false});
    assert.strictEqual(second.cardName,"The Star");
    assert.strictEqual(second.reversed,false,
      "a new upright card does not inherit the earlier card's reversed flag");
    assert.strictEqual(second.cardId,null,
      "cardId is replaced as part of the card set, not inherited");
    assert.strictEqual(Paid.load().reversed,false,"the loaded record is upright too");
    // And the same leak through save(): a date-only save over the old
    // full profile clears time and place on the stored record itself.
    Paid.save(oldProfile);
    let stored=Paid.save({birthDate:"1991-02-02"});
    assert.strictEqual(stored.birthTime,"");
    assert.strictEqual(stored.timeKnown,false);
    assert.strictEqual(stored.placeName,"");
    assert.strictEqual(stored.tz,"");
  } finally { delete global.localStorage; }
})();
/* Returning-visitor regression, second half (Perplexity re-check,
 * Dec 31, 2026, 13:47 CST): the atomic sets above passed, but a new
 * order carrying only a birth date still inherited the saved SIGN,
 * PERSON, QUESTION and CARD — saved Taurus / "Old Person" / "Old
 * question?" / The Fool reversed, new order with only 1991-02-02, and
 * the reading came out headed "Taurus · Love · re: Old Person"
 * answering the old question. And on the reading page, blanking the
 * question, person or birth date in the re-personalize form brought
 * the old values back on resubmit. His four rules, one test each. */
// Rule 1 + 3: a date-only order over the old profile keeps nothing of
// the old subject. The sign is blanked in the record and buildReading
// derives Aquarius from the Sun for 1991-02-02.
let oldSubject={sign:"taurus",focus:"love",person:"Old Person",
  question:"Old question?",cardName:"The Fool",cardId:0,reversed:true};
let newSubject=Paid.merge(oldSubject,{birthDate:"1991-02-02"});
assert.strictEqual(newSubject.sign,"",
  "a birthDate with no sign blanks the saved sign (the Sun derives it)");
assert.strictEqual(newSubject.person,"",
  "a changed birthDate does not inherit the old person");
assert.strictEqual(newSubject.question,"",
  "a changed birthDate does not inherit the old question");
assert.strictEqual(newSubject.cardName,"",
  "a changed birthDate does not inherit the old card");
assert.strictEqual(newSubject.cardId,null);
assert.strictEqual(newSubject.reversed,false,
  "the old card's reversed flag goes with the old card");
let newSubjectReading=Paid.buildReading(newSubject,{Astro,Greats,Tarot,deck});
assert.strictEqual(newSubjectReading.signName,"Aquarius",
  "the reading is headed by the Sun sign of the NEW birth date, not Taurus");
assert.strictEqual(newSubjectReading.data.person,"");
assert.strictEqual(newSubjectReading.data.question,"");
assert.strictEqual(newSubjectReading.data.cardName,"",
  "no inherited card reaches the reading (a fresh pull may still be drawn)");
// Rule 1 is unconditional, rule 3 needs a CHANGED date: the same date
// re-saved keeps person/question, but a sign is still not inherited
// alongside a birthDate that arrives without one.
let sameDate=Paid.merge(
  {sign:"taurus",birthDate:"1980-05-05",person:"Old Person",question:"Old question?"},
  {birthDate:"1980-05-05"});
assert.strictEqual(sameDate.person,"Old Person",
  "an unchanged birthDate still inherits person (no new subject began)");
assert.strictEqual(sameDate.question,"Old question?");
assert.strictEqual(sameDate.sign,"",
  "a birthDate arriving with no sign blanks the sign even when the date is unchanged");
// Rule 3's exception + rule 2, through save() with stubbed storage:
// a card drawn in THIS visit survives a birth-date change (the
// quiz-then-chart path); the same card left by an EARLIER visit does
// not; and the reading-page form's submitted fields are final.
(function(){
  const store={}, vstore={};
  global.localStorage={
    getItem:(k)=>(k in store?store[k]:null),
    setItem:(k,v)=>{store[k]=String(v);},
    removeItem:(k)=>{delete store[k];}
  };
  global.sessionStorage={
    getItem:(k)=>(k in vstore?vstore[k]:null),
    setItem:(k,v)=>{vstore[k]=String(v);},
    removeItem:(k)=>{delete vstore[k];}
  };
  try {
    const sowIdx=deck.findIndex(c=>c.name==="Three of Swords");
    const towerIdx2=deck.findIndex(c=>c.name==="The Tower");
    // The quiz draws its theme card and saves it with the quiz's own
    // birth date; the chart form's CHECKOUT CLICK then saves a
    // DIFFERENT birth date over it, carrying no card. (The chart
    // form has no save of its own — its values are gathered only
    // inside initCheckout's click, which saves with {checkout:true};
    // this models that entry exactly.) The card was drawn for THIS
    // draft, so it survives into this draft's checkout; the quiz's
    // person does not (only the card is excepted).
    let quizSaved=Paid.save(Paid.quizReadingPayload(
      {focus:"money",sign:{name:"Scorpio"},birth:"1990-06-15",name:"Alex"},
      {card:deck[sowIdx],cardIndex:sowIdx,reversed:false}));
    assert.strictEqual(quizSaved.cardName,"Three of Swords");
    let chartSaved=Paid.save({birthDate:"1991-02-02"},{checkout:true});
    assert.strictEqual(chartSaved.cardName,"Three of Swords",
      "a card drawn for this draft survives a birth-date change at this draft's checkout (quiz-then-chart)");
    assert.strictEqual(chartSaved.person,"",
      "the person is NOT excepted: a changed birthDate drops it even in the same visit");
    // A new visit (the tab's sessionStorage visit id is gone, so the
    // next save mints a fresh one): the leftover card is now an old
    // visit's card and a new birth date must not inherit it.
    delete vstore["fate-daily:visit:v1"];
    let nextVisit=Paid.save({birthDate:"1992-03-03"});
    assert.strictEqual(nextVisit.cardName,"",
      "a card left by an earlier visit is not inherited by a new order");
    assert.strictEqual(nextVisit.cardId,null);
    assert.strictEqual(nextVisit.reversed,false);
    // Rule 2: the re-personalize form's fields are final, blanks
    // included — while a plain (checkout-gather) save still inherits
    // blanks, and non-form fields survive a form submit.
    Paid.save({sign:"taurus",focus:"love",question:"Old question?",
      person:"Old Person",birthDate:"1980-05-05",birthTime:"14:30",
      timeKnown:true,placeName:"New York, NY",tz:"America/New_York",
      lat:40.7128,lon:-74.006,offsetHours:-5,
      cardName:"The Tower",cardId:towerIdx2,reversed:true,
      yearAhead:true,year:2027});
    let gatherBlank=Paid.save({question:"",person:""});
    assert.strictEqual(gatherBlank.question,"Old question?",
      "a plain save still inherits a blank question (checkout gather is unchanged)");
    let formed=Paid.save({sign:"leo",focus:"money",question:"",
      person:"",birthDate:"",birthTime:"",timeKnown:false,
      placeName:"",tz:"",lat:"",lon:"",offsetHours:""},{formFinal:true});
    assert.strictEqual(formed.question,"",
      "formFinal: a blanked question stays blank, the old one does not return");
    assert.strictEqual(formed.person,"",
      "formFinal: a blanked person stays blank");
    assert.strictEqual(formed.birthDate,"",
      "formFinal: a blanked birth date stays blank");
    assert.strictEqual(formed.birthTime,"");
    assert.strictEqual(formed.placeName,"");
    assert.strictEqual(formed.sign,"leo","formFinal takes the submitted sign");
    assert.strictEqual(formed.focus,"money");
    assert.strictEqual(formed.cardName,"The Tower",
      "formFinal does not erase the drawn card (not a form field)");
    assert.strictEqual(formed.yearAhead,true,
      "formFinal does not erase the year-ahead product the buyer paid for");
    assert.strictEqual(Paid.load().question,"",
      "the stored record itself holds the blanked question");
  } finally { delete global.localStorage; delete global.sessionStorage; }
})();
/* Draft identity (Astra 15:32 + Perplexity 16:30, Dec 31, 2026):
 * the deployed fix (8991469) passed its targeted cases, but three
 * NEW-ORDER leaks remained, independently reproduced by both
 * checkers against the live file. Every order now gets its own
 * draft: a save that finds no current draft — an earlier visit's
 * record, or a draft already sealed by a checkout — starts fresh
 * from its own input alone. The stored record is prefill the buyer
 * can see and edit, never silent inheritance into a new order. */
(function(){
  const store={}, vstore={};
  global.localStorage={
    getItem:(k)=>(k in store?store[k]:null),
    setItem:(k,v)=>{store[k]=String(v);},
    removeItem:(k)=>{delete store[k];}
  };
  global.sessionStorage={
    getItem:(k)=>(k in vstore?vstore[k]:null),
    setItem:(k,v)=>{vstore[k]=String(v);},
    removeItem:(k)=>{delete vstore[k];}
  };
  const todayStr=new Date().toISOString().slice(0,10);
  function newVisit(){ delete vstore["fate-daily:visit:v1"]; }
  try {
    const towerIdx=deck.findIndex(c=>c.name==="The Tower");
    const sowIdx=deck.findIndex(c=>c.name==="Three of Swords");
    const oldOrder={sign:"taurus",focus:"love",focusLabel:"Love",
      otherSign:"aries",person:"Old Person",question:"Old question?",
      birthDate:"1980-05-05",birthTime:"14:30",timeKnown:true,
      placeName:"London",tz:"Europe/London",lat:51.5074,lon:-0.1278,
      offsetHours:0,cardName:"The Tower",cardId:towerIdx,reversed:true,
      yearAhead:true,year:2027};
    // Visit 1 builds the old order and checks it out (sealed).
    let first=Paid.save(oldOrder);
    assert.ok(first.draftId,"the first save opens a draft with an identity");
    let sealed=Paid.save({},{checkout:true});
    assert.strictEqual(sealed.draftOrdered,true,
      "a checkout save seals the draft as an order");
    assert.strictEqual(sealed.draftId,first.draftId,
      "sealing keeps the draft's identity");
    assert.strictEqual(sealed.cardName,"The Tower",
      "the sealed order keeps its own card");
    // FAIL 1 — later visit, new sign only (Virgo): the old birth
    // date, time, London place, person, question, card and annual
    // flags must NOT remain. A sign-only new order is a fresh draft:
    // the sign set, everything else blank.
    newVisit();
    let signOnly=Paid.save({sign:"virgo"});
    assert.strictEqual(signOnly.sign,"virgo");
    assert.strictEqual(signOnly.birthDate,"",
      "FAIL 1: a later visit's sign-only order does not keep the old birth date");
    assert.strictEqual(signOnly.birthTime,"",
      "FAIL 1: the old birth time does not remain");
    assert.strictEqual(signOnly.timeKnown,false);
    assert.strictEqual(signOnly.placeName,"",
      "FAIL 1: the old birthplace (London) does not remain");
    assert.strictEqual(signOnly.person,"",
      "FAIL 1: the old person does not remain");
    assert.strictEqual(signOnly.question,"",
      "FAIL 1: the old question does not remain");
    assert.strictEqual(signOnly.cardName,"",
      "FAIL 1: the old card does not remain");
    assert.strictEqual(signOnly.cardId,null);
    assert.strictEqual(signOnly.reversed,false);
    assert.strictEqual(signOnly.focus,"",
      "FAIL 1: the old focus (Love) does not remain");
    assert.strictEqual(signOnly.otherSign,"",
      "FAIL 1: the old partner sign does not remain");
    assert.strictEqual(signOnly.yearAhead,false,
      "FAIL 1: the old year-ahead flag does not remain");
    assert.strictEqual(signOnly.year,null);
    assert.notStrictEqual(signOnly.draftId,first.draftId,
      "the new order has its own draft identity");
    assert.strictEqual(signOnly.date,todayStr,
      "a fresh order is dated today, never the previous order's date");
    // FAIL 2 — later visit, the SAME birth date re-entered: it does
    // not make it the same order. Person, question and card must not
    // remain; only an explicit resume (the reading page) reopens an
    // order.
    newVisit();
    let sameDob=Paid.save({birthDate:"1980-05-05"});
    assert.strictEqual(sameDob.birthDate,"1980-05-05");
    assert.strictEqual(sameDob.person,"",
      "FAIL 2: re-entering the same birth date does not revive the old person");
    assert.strictEqual(sameDob.question,"",
      "FAIL 2: the old question does not remain");
    assert.strictEqual(sameDob.cardName,"",
      "FAIL 2: the old card does not remain");
    assert.strictEqual(sameDob.focus,"",
      "FAIL 2: the old focus does not remain");
    assert.strictEqual(sameDob.sign,"",
      "FAIL 2: the old sign does not remain");
    // FAIL 3 — second order in the SAME tab. First the legitimate
    // same-draft flow at its real entry: the quiz opens a draft and
    // draws its card; the chart form's checkout click (a
    // {checkout:true} save — the only way the chart form is saved)
    // seals the SAME draft, card intact.
    newVisit();
    let quiz=Paid.save(Paid.quizReadingPayload(
      {focus:"love",sign:{name:"Leo"},birth:"1990-06-15",name:"Alex"},
      {card:deck[sowIdx],cardIndex:sowIdx,reversed:true}));
    assert.strictEqual(quiz.cardName,"Three of Swords");
    assert.strictEqual(quiz.cardDate,todayStr,
      "the quiz payload dates its draw as cardDate");
    let order1=Paid.save({birthDate:"1990-06-15",birthTime:"08:30",
      timeKnown:true,placeName:"Chicago, IL",tz:"America/Chicago",
      lat:41.8781,lon:-87.6298,offsetHours:-6},{checkout:true});
    assert.strictEqual(order1.cardName,"Three of Swords",
      "quiz-then-chart: the draft's card survives into the draft's own checkout");
    assert.strictEqual(order1.draftId,quiz.draftId,
      "the checkout seals the draft the quiz began");
    assert.strictEqual(order1.draftOrdered,true);
    // Now the second order, same tab, new birth date: the first
    // order's card — reversed flag included — must not remain, even
    // though the visit stamp never changed.
    let order2=Paid.save({birthDate:"1992-03-03"});
    assert.strictEqual(order2.cardName,"",
      "FAIL 3: a second order in the same tab does not inherit the first order's card");
    assert.strictEqual(order2.cardId,null);
    assert.strictEqual(order2.reversed,false,
      "FAIL 3: the old card's reversed flag goes with the old card");
    assert.strictEqual(order2.focus,"",
      "FAIL 3: the old focus (Love) does not carry into the second order");
    assert.strictEqual(order2.yearAhead,false,
      "FAIL 3: the first order's product flags do not carry over");
    assert.notStrictEqual(order2.draftId,order1.draftId,
      "the second order has its own draft identity");
    // The same leak at the plain-save level: a changed birth date
    // saved WITHOUT the checkout entry drops the draft's card too —
    // the exception belongs to the checkout entry, not the visit.
    let quiz2=Paid.save(Paid.quizReadingPayload(
      {focus:"money",sign:{name:"Scorpio"},birth:"1990-06-15",name:"Alex"},
      {card:deck[sowIdx],cardIndex:sowIdx,reversed:false}));
    assert.strictEqual(quiz2.cardName,"Three of Swords");
    let plainDob=Paid.save({birthDate:"1991-02-02"});
    assert.strictEqual(plainDob.cardName,"",
      "a plain changed-DOB save drops the card — the exception belongs to checkout, not the visit");
    assert.strictEqual(plainDob.cardDate,"",
      "the dropped card's draw date goes with it");
    // Dates: a fresh order never defaults to a previous date, and
    // the draw date rides separately from the reading date.
    newVisit();
    let verdictSave=Paid.save({sign:"aries",focus:"person",
      cardName:"Nine of Pentacles",reversed:true,date:"2026-12-30"});
    assert.strictEqual(verdictSave.cardDate,"2026-12-30",
      "the card keeps the day it was drawn");
    assert.strictEqual(verdictSave.date,todayStr,
      "the order is dated today — the draw's older date is not the order's date");
    let bought=Paid.save({},{checkout:true});
    assert.strictEqual(bought.date,todayStr,
      "checkout stamps the purchase date");
    assert.strictEqual(bought.cardDate,"2026-12-30",
      "sealing does not move the draw date");
    assert.strictEqual(bought.draftId,verdictSave.draftId);
    // Explicit resume: the reading-page form edits THIS order —
    // its identity and seal are kept (it is not a new draft).
    let resumed=Paid.save({sign:"aries",focus:"person",question:"",
      person:"",birthDate:"",birthTime:"",timeKnown:false,
      placeName:"",tz:"",lat:"",lon:"",offsetHours:""},{formFinal:true});
    assert.strictEqual(resumed.draftId,bought.draftId,
      "re-personalizing the purchased order keeps its identity");
    assert.strictEqual(resumed.draftOrdered,true,
      "re-personalizing does not unseal the order");
  } finally { delete global.localStorage; delete global.sessionStorage; }
})();
/* Astra's retest of the DEPLOYED draft-identity build (Dec 31,
 * 2026, 17:32 CST): the plain-save cases passed, but the actual
 * click — save(gatherFromPage(), {checkout:true}) — still failed
 * three ways against a SEALED same-visit order, because
 * draftIsCurrent accepted any sealed draft for a checkout save.
 * A sealed draft is now current only for an EXPLICIT resume
 * (opts.resumeOrder, which initCheckout passes solely for a retry
 * of the same live checkout attempt). Plus her two regressions:
 * the same-draft checkout losing yearAhead/year across a changed
 * DOB, and a changed-DOB formFinal erasing the purchased card and
 * flags. Plus the session→order snapshot binding. */
(function(){
  const store={}, vstore={};
  global.localStorage={
    getItem:(k)=>(k in store?store[k]:null),
    setItem:(k,v)=>{store[k]=String(v);},
    removeItem:(k)=>{delete store[k];}
  };
  global.sessionStorage={
    getItem:(k)=>(k in vstore?vstore[k]:null),
    setItem:(k,v)=>{vstore[k]=String(v);},
    removeItem:(k)=>{delete vstore[k];}
  };
  try {
    const towerIdx=deck.findIndex(c=>c.name==="The Tower");
    const sowIdx=deck.findIndex(c=>c.name==="Three of Swords");
    const oldOrder={sign:"taurus",focus:"love",focusLabel:"Love",
      otherSign:"aries",person:"Old Person",question:"Old question?",
      birthDate:"1980-05-05",birthTime:"14:30",timeKnown:true,
      placeName:"London",tz:"Europe/London",lat:51.5074,lon:-0.1278,
      offsetHours:0,cardName:"The Tower",cardId:towerIdx,reversed:true,
      yearAhead:true,year:2027};
    let first=Paid.save(oldOrder);
    let sealed=Paid.save({},{checkout:true});
    assert.strictEqual(sealed.draftId,first.draftId);
    // (a) Direct changed-DOB checkout against the sealed order:
    // fields clear (that already worked) AND the identity is new —
    // the old draftId must not be reused.
    let a=Paid.save({birthDate:"1992-03-03"},{checkout:true});
    assert.notStrictEqual(a.draftId,sealed.draftId,
      "(a) a direct changed-DOB checkout after a sealed order mints its own draft identity");
    assert.strictEqual(a.draftOrdered,true,
      "(a) the new purchase seals its own draft");
    assert.strictEqual(a.birthDate,"1992-03-03");
    assert.strictEqual(a.person,"");
    assert.strictEqual(a.question,"");
    assert.strictEqual(a.cardName,"");
    assert.strictEqual(a.focus,"");
    assert.strictEqual(a.yearAhead,false);
    // (b) Direct sign-only checkout against the now-sealed (a):
    // nothing of the old order is inherited.
    let b=Paid.save({sign:"virgo"},{checkout:true});
    assert.notStrictEqual(b.draftId,a.draftId,
      "(b) a direct sign-only checkout mints its own draft identity");
    assert.strictEqual(b.sign,"virgo");
    assert.strictEqual(b.birthDate,"",
      "(b) the old birth date does not carry into a sign-only checkout");
    assert.strictEqual(b.birthTime,"");
    assert.strictEqual(b.placeName,"");
    assert.strictEqual(b.person,"");
    assert.strictEqual(b.question,"");
    assert.strictEqual(b.cardName,"");
    assert.strictEqual(b.yearAhead,false);
    assert.strictEqual(b.year,null);
    // (c) Direct same-DOB checkout: build an order carrying a
    // person, question and card, seal it, then check out again
    // with only its birth date — none of the three may remain.
    let c0=Paid.save({birthDate:"1992-03-03",person:"Person C",
      question:"Question C?",cardName:"The Tower",cardId:towerIdx,
      reversed:true});
    let cSealed=Paid.save({},{checkout:true});
    assert.strictEqual(cSealed.person,"Person C");
    let c=Paid.save({birthDate:"1992-03-03"},{checkout:true});
    assert.notStrictEqual(c.draftId,cSealed.draftId,
      "(c) a direct same-DOB checkout mints its own draft identity");
    assert.strictEqual(c.person,"",
      "(c) the old person does not remain");
    assert.strictEqual(c.question,"",
      "(c) the old question does not remain");
    assert.strictEqual(c.cardName,"",
      "(c) the old card does not remain");
    assert.strictEqual(c.reversed,false);
    // The legitimate retry: an EXPLICIT resume merges into the
    // sealed draft and keeps its identity — that is the same order.
    let retry=Paid.save({question:"Still my question?"},
      {checkout:true,resumeOrder:true});
    assert.strictEqual(retry.draftId,c.draftId,
      "an explicit resume (the live checkout retry) keeps the order's identity");
    assert.strictEqual(retry.draftOrdered,true);
    assert.strictEqual(retry.question,"Still my question?");
    // Regression 1: quiz → changed-DOB checkout keeps the theme
    // card AND the draft's year-ahead product flags.
    delete vstore["fate-daily:visit:v1"];
    let quiz=Paid.save(Paid.quizReadingPayload(
      {focus:"love",sign:{name:"Leo"},birth:"1990-06-15",name:"Alex"},
      {card:deck[sowIdx],cardIndex:sowIdx,reversed:true}));
    assert.strictEqual(quiz.yearAhead,true);
    assert.strictEqual(quiz.year,2027);
    let qc=Paid.save({birthDate:"1991-02-02"},{checkout:true});
    assert.strictEqual(qc.cardName,"Three of Swords",
      "regression 1: the draft's card still survives its own changed-DOB checkout");
    assert.strictEqual(qc.yearAhead,true,
      "regression 1: the same-draft checkout keeps the draft's year-ahead flag across a changed DOB");
    assert.strictEqual(qc.year,2027,
      "regression 1: the same-draft checkout keeps the draft's year");
    // Regression 2: a changed-DOB formFinal (the buyer
    // re-personalizing their purchased order) keeps the purchased
    // card and product flags, and the order's identity.
    let bought=Paid.save({sign:"taurus",focus:"love",person:"Buyer",
      question:"Mine?",birthDate:"1980-05-05",
      cardName:"The Tower",cardId:towerIdx,reversed:true,
      yearAhead:true,year:2027});
    let boughtSealed=Paid.save({},{checkout:true});
    let re=Paid.save({sign:"leo",focus:"money",question:"New?",
      person:"",birthDate:"1991-02-02",birthTime:"",timeKnown:false,
      placeName:"",tz:"",lat:"",lon:"",offsetHours:""},{formFinal:true});
    assert.strictEqual(re.birthDate,"1991-02-02",
      "regression 2: the form's changed birth date is taken");
    assert.strictEqual(re.cardName,"The Tower",
      "regression 2: a changed-DOB formFinal does not erase the purchased card");
    assert.strictEqual(re.reversed,true);
    assert.strictEqual(re.yearAhead,true,
      "regression 2: a changed-DOB formFinal does not erase the year-ahead flag");
    assert.strictEqual(re.year,2027);
    assert.strictEqual(re.draftId,boughtSealed.draftId,
      "regression 2: re-personalizing keeps the purchased order's identity");
    // Session → order snapshots: bound at checkout, read by the
    // reading page, immune to later global saves.
    assert.strictEqual(Paid.sessionIdFromUrl(
      "https://checkout.stripe.com/c/pay/cs_test_aaa#fidkdWxOYHwn"),
      "cs_test_aaa","the session id is extracted from the Stripe URL");
    assert.strictEqual(Paid.sessionIdFromUrl("https://example.com/"),"");
    Paid.saveOrderSnapshot("cs_test_aaa",
      {sign:"leo",person:"A Person",cardName:"The Star"});
    assert.strictEqual(Paid.loadOrderSnapshot("cs_test_aaa").person,
      "A Person","the snapshot round-trips");
    assert.strictEqual(Paid.loadOrderSnapshot("cs_test_bbb"),null,
      "an unknown session has no snapshot");
    assert.strictEqual(Paid.loadOrderSnapshot("bogus"),null,
      "a malformed session id has no snapshot");
    Paid.save({sign:"virgo"});
    assert.strictEqual(Paid.loadOrderSnapshot("cs_test_aaa").sign,"leo",
      "a later global save does not touch an order's snapshot");
    // The reading-page form's exact call: base = the snapshot,
    // destination = the snapshot's key.
    let snapEdit=Paid.save({sign:"gemini",focus:"",question:"Edited?",
      person:"",birthDate:"",birthTime:"",timeKnown:false,
      placeName:"",tz:"",lat:"",lon:"",offsetHours:""},
      {formFinal:true,baseRecord:Paid.loadOrderSnapshot("cs_test_aaa"),
       storageKey:Paid.orderKey("cs_test_aaa")});
    assert.strictEqual(snapEdit.sign,"gemini");
    assert.strictEqual(Paid.loadOrderSnapshot("cs_test_aaa").sign,"gemini",
      "the snapshot-bound save writes the snapshot");
    assert.strictEqual(Paid.loadOrderSnapshot("cs_test_aaa").cardName,
      "The Star","the snapshot-bound save keeps the order's own card");
    assert.strictEqual(Paid.load().sign,"virgo",
      "the snapshot-bound save never touches the global draft");
  } finally { delete global.localStorage; delete global.sessionStorage; }
})();
/* Residuals at the merge level (Astra, Dec 31, 15:32): a
 * changed-DOB-only merge must not inherit the old focus (Love),
 * partner sign, or yearAhead/year flags — while the incoming
 * record's OWN focus and product flags are kept. */
let residual=Paid.merge(
  {sign:"taurus",focus:"love",focusLabel:"Love",otherSign:"aries",
   yearAhead:true,year:2027,birthDate:"1980-05-05",
   person:"Old Person",question:"Old question?"},
  {birthDate:"1991-02-02"});
assert.strictEqual(residual.focus,"",
  "residual: a changed-DOB-only merge does not inherit the old focus (Love)");
assert.strictEqual(residual.focusLabel,"",
  "residual: the old focus label goes with the old focus");
assert.strictEqual(residual.otherSign,"",
  "residual: a changed-DOB-only merge does not inherit the partner sign");
assert.strictEqual(residual.yearAhead,false,
  "residual: a changed-DOB-only merge does not inherit the year-ahead flag");
assert.strictEqual(residual.year,null,
  "residual: a changed-DOB-only merge does not inherit the year flag");
let ownFlags=Paid.merge(
  {focus:"love",otherSign:"aries",yearAhead:true,year:2027,
   birthDate:"1980-05-05"},
  {birthDate:"1991-02-02",focus:"money",yearAhead:true,year:2027});
assert.strictEqual(ownFlags.focus,"money",
  "the incoming record's own focus is kept on a changed birth date");
assert.strictEqual(ownFlags.yearAhead,true,
  "the incoming record's own product flags are kept");
/* The two dates, labeled (Astra, Dec 31, 16:31): the disclosure
 * names the draw date from cardDate, and when the reading/purchase
 * date differs it is labeled too; a same-day pair takes one label;
 * the tarot masters read a saved card as of its DRAW date. */
assert.strictEqual(
  Paid.savedDisclosure({sign:"aries",focus:"person",
    cardName:"Nine of Pentacles",reversed:true,
    cardDate:"2026-12-30",date:"2026-12-31"}),
  "Built from details saved on this device — Aries · The person on my mind · card drawn Dec 30, 2026 · reading dated Dec 31, 2026. Not you, or not now? Change your details below and the masters re-read it.",
  "draw date and reading date are labeled separately when they differ");
assert.strictEqual(
  Paid.savedDisclosure({sign:"aries",focus:"person",
    cardName:"Nine of Pentacles",cardDate:"2026-12-31",date:"2026-12-31"}),
  "Built from details saved on this device — Aries · The person on my mind · card drawn Dec 31, 2026. Not you, or not now? Change your details below and the masters re-read it.",
  "a same-day draw and purchase take the single label");
let splitDates=Paid.buildReading({sign:"aries",focus:"person",
  cardName:"Nine of Pentacles",cardDate:"2026-12-30",date:"2026-12-31"},
  {Astro,Greats,Tarot,deck});
assert.ok(splitDates.tarot.masters.some(m=>m.reading.includes("on 2026-12-30")),
  "the tarot masters read the saved card as of its draw date");
assert.ok(!splitDates.tarot.masters.some(m=>m.reading.includes("on 2026-12-31")),
  "the purchase date is not dressed up as the card's day");
// Worker checkout + verification (fake fetch, no network/secrets)
assert.strictEqual(Paid.sessionIdFromSearch("?session_id=cs_test123"),"cs_test123");
assert.strictEqual(Paid.sessionIdFromSearch(""),"");
assert.strictEqual(Paid.sessionIdFromSearch("?session_id=evil"),"");
/* Saved-details disclosure (Mosaic, Dec 31, 2026): the reading page
 * regenerated his test purchase's reading from details saved on his
 * phone the day before, silently. The disclosure names only what the
 * record itself carries — sign, focus/person or question, and the
 * card-drawn date when the record holds both a card and its date. */
assert.strictEqual(
  Paid.savedDisclosure({sign:"aries",focus:"person",
    cardName:"Nine of Pentacles",reversed:true,date:"2026-12-30"}),
  "Built from details saved on this device — Aries · The person on my mind · card drawn Dec 30, 2026. Not you, or not now? Change your details below and the masters re-read it.",
  "full saved record: sign, focus label and card-drawn date are all named");
assert.strictEqual(
  Paid.savedDisclosure({sign:"aries",focus:"person",cardName:"Nine of Pentacles"}),
  "Built from details saved on this device — Aries · The person on my mind. Not you, or not now? Change your details below and the masters re-read it.",
  "a saved card with no draw date renders the line without a date");
assert.ok(!/card drawn/.test(
  Paid.savedDisclosure({sign:"aries",focus:"person",date:"2026-12-30"})),
  "a date with no saved card is not dressed up as a card draw");
assert.ok(/re: Alex/.test(
  Paid.savedDisclosure({sign:"leo",focus:"person",person:"Alex",date:"2026-12-30",cardName:"The Tower"})),
  "the person on the record is named");
assert.ok(/Will they come back\?/.test(
  Paid.savedDisclosure({sign:"leo",question:"Will they come back?"})),
  "the question stands in when the record carries no focus label");
assert.strictEqual(
  Paid.savedDisclosure({}),
  "Built from details saved on this device. Not you, or not now? Change your details below and the masters re-read it.",
  "an empty record still explains itself, inventing no fields");
(async () => {
  const okFetch = (url, opts) => Promise.resolve(url.endsWith("/checkout")
    ? { ok:true, status:200, json:async()=>({url:"https://checkout.stripe.com/c/pay/cs_test123"}) }
    : { ok:true, status:200, json:async()=>({paid:true}) });
  assert.strictEqual(await Paid.startCheckout(okFetch),"https://checkout.stripe.com/c/pay/cs_test123");
  assert.strictEqual(await Paid.verifySession("cs_test123",okFetch),true);
  assert.strictEqual(await Paid.verifySession("",okFetch),false);
  const unpaid = () => Promise.resolve({ok:true,status:200,json:async()=>({paid:false})});
  assert.strictEqual(await Paid.verifySession("cs_test123",unpaid),false);
  const down = () => Promise.resolve({ok:false,status:502,json:async()=>({})});
  await assert.rejects(Paid.startCheckout(down),/checkout 502/);
  await assert.rejects(Paid.verifySession("cs_test123",down),/verify 502/);
  const badUrl = () => Promise.resolve({ok:true,status:200,json:async()=>({url:"https://example.com"})});
  await assert.rejects(Paid.startCheckout(badUrl),/no Stripe URL/);
  /* Hung /checkout (Dec 31): an in-app browser swallowed the request
   * and the button sat on "Opening secure checkout…" forever. The
   * fetch must carry an abort signal and the attempt must reject on
   * the timeout so the click handler lands in its error path. */
  assert.strictEqual(Paid.CHECKOUT_TIMEOUT_MS,15000,
    "the production checkout timeout is 15s");
  let hungOpts = null;
  const hung = (url, opts) => { hungOpts = opts; return new Promise(() => {}); };
  await assert.rejects(Paid.startCheckout(hung, 30),/checkout timed out/);
  assert.ok(hungOpts && hungOpts.signal &&
    typeof hungOpts.signal.addEventListener === "function",
    "the checkout fetch is given an AbortSignal");
  assert.strictEqual(hungOpts.signal.aborted, true,
    "the timeout aborts the hung fetch");
  /* Item 2 (Astra's honesty standard, Dec 31): no significator
   * claim without a chart, and no silent Capricorn default. */
  let leoR = Paid.buildReading({ sign: "leo", focus: "person",
    question: "Will they come back?", date: "2026-12-23" }, { Astro, Greats, Tarot, deck });
  let leoLilly = leoR.masters.filter(m => m.name === "William Lilly")[0];
  assert.ok(leoLilly && !/You are signified by/.test(leoLilly.reading),
    "sign-based Lilly names no significator without a chart");
  assert.ok(/No chart was cast/.test(leoLilly.reading),
    "sign-based Lilly states the limit plainly");
  let bareR = Paid.buildReading({ focus: "person",
    question: "Will they come back?", date: "2026-12-23" }, { Astro, Greats, Tarot, deck });
  assert.strictEqual(bareR.signName, "",
    "a record with no sign is not silently read as Capricorn");
  assert.ok(bareR.masters.every(m => !/Capricorn/.test(m.reading)),
    "no-sign masters never borrow Capricorn's reading");
  assert.ok(bareR.masters.every(m => /No sign and no birth date|neither a sign nor a birth date|no sign|No chart was cast|neither/.test(m.reading)),
    "no-sign masters state what they are working from");
  assert.ok(!/Capricorn/.test(bareR.modern),
    "the modern reading names no Capricorn pattern for a signless record");
  assert.ok(/No sign and no birth date were given/.test(bareR.modern),
    "the modern reading states the missing basis plainly");

  /* Item 1 (Dot, Dec 31 21:02): the profile-fill gate on the paid
   * form — someone else's order gets NOTHING, sign included. */
  const pvFull = { birthDate: "1990-06-15", birthTime: "08:30",
    placeName: "Fargo, ND", sign: "gemini" };
  assert.strictEqual(Paid.profileFillAllowed(
    { birthDate: "1985-03-03" }, pvFull), false,
    "another person's birth date on the order: profile fills nothing");
  assert.strictEqual(Paid.profileFillAllowed(
    { birthDate: "1990-06-15" }, pvFull), true,
    "the member's own birthday on the order: profile may fill");
  assert.strictEqual(Paid.profileFillAllowed(
    { person: "Alex", sign: "leo" }, pvFull), false,
    "a reading about a named person: profile fills nothing");
  assert.strictEqual(Paid.profileFillAllowed(
    { sign: "gemini", focus: "self" }, pvFull), true,
    "the member's own fresh order: profile may fill");
  assert.strictEqual(Paid.profileFillAllowed(
    { birthDate: "1990-06-15" },
    { birthDate: "", birthTime: "", placeName: "", sign: "" }), false,
    "an empty profile fills nothing");
  assert.strictEqual(Paid.profileFillAllowed(null, null), false);

  /* Item 3 (Astra's ask): the pre-payment summary preview + edits. */
  let pv3 = Paid.checkoutPreview(
    { sign: "leo", focus: "person", focusLabel: "The person on my mind",
      question: "Will they come back?", person: "Alex", cardName: "The Fool",
      reversed: true, birthDate: "1990-06-15" },
    { sign: "", question: "" }, null);
  assert.strictEqual(pv3.signName, "Leo");
  assert.strictEqual(pv3.cardName, "The Fool");
  assert.strictEqual(pv3.reversed, true);
  assert.deepStrictEqual(pv3.missingBirth, ["birth time", "birthplace"],
    "a date without time or place names exactly those as missing");
  let pv4 = Paid.checkoutPreview({ sign: "leo" }, {}, null);
  assert.deepStrictEqual(pv4.missingBirth, ["birth date"],
    "no birth date names only the date — the reading works from the sign");
  let edited = Paid.applySummaryEdits(
    { sign: "leo", question: "Old question", person: "Alex",
      cardName: "The Fool", cardId: 0, draftId: "d1", draftOrdered: true },
    { sign: "aries", question: "", person: "", cardName: "The Star" });
  assert.strictEqual(edited.sign, "aries", "a summary sign edit is what the order carries");
  assert.strictEqual(edited.question, "", "clearing the question in the summary clears it in the order");
  assert.strictEqual(edited.person, "", "clearing the person in the summary clears it in the order");
  assert.strictEqual(edited.cardName, "The Star");
  assert.strictEqual(edited.cardId, null, "a changed card drops the old deck id for recompute");
  assert.strictEqual(edited.draftId, "d1", "summary edits preserve the draft identity");
  let pv5 = Paid.checkoutPreview({ sign: "leo", question: "Q?" }, {},
    { sign: "pisces" });
  assert.strictEqual(pv5.signName, "Pisces", "the preview shows the summary's own edits");

  /* The order box's OWN birth boxes (Mosaic's phone catch, Jan 1,
   * 2027, 20:27 CST): the refusal told the buyer to "add your birth
   * date in the chart form above," but the order box held no birth
   * input of its own — the summary read birth details only from
   * the page's other tools, and its edits could not carry birth
   * fields at all. Now the summary's birth boxes feed the same
   * draft: a birth edit lands as one set, opens checkout exactly
   * as a sign does, and a retyped birthplace is resolved on its
   * own terms or left coordinateless — never silently kept on the
   * old place's coordinates. */
  let birthOnly = Paid.applySummaryEdits({},
    { birthDate: "1990-06-15", birthTime: "", placeName: "" });
  assert.strictEqual(birthOnly.birthDate, "1990-06-15",
    "a birth date typed in the order box is what the order carries");
  assert.strictEqual(Paid.checkoutBlockReason(birthOnly), "",
    "a birth date from the order box opens checkout, exactly as a sign does");
  let pvBirth = Paid.checkoutPreview({}, {},
    { birthDate: "1990-06-15", birthTime: "08:30", placeName: "" });
  assert.strictEqual(pvBirth.birthDate, "1990-06-15",
    "the summary preview shows the order box's own birth edit");
  assert.ok(!pvBirth.missingBirth.includes("birth date"),
    "the summary's missing list drops the birth date once it is given in the box");
  let oldProfileRec = { birthDate: "1980-05-05", birthTime: "14:30",
    timeKnown: true, placeName: "Chicago, IL", tz: "America/Chicago",
    lat: 41.8781, lon: -87.6298, offsetHours: null };
  let samePlace = Paid.applySummaryEdits(oldProfileRec,
    { birthDate: "1990-06-15", birthTime: "08:30", placeName: "Chicago, IL" });
  assert.strictEqual(samePlace.birthDate, "1990-06-15",
    "the birth set lands together: the new date with the shown time and place");
  assert.strictEqual(samePlace.birthTime, "08:30");
  assert.strictEqual(samePlace.tz, "America/Chicago",
    "an unchanged birthplace keeps its resolved zone");
  assert.strictEqual(samePlace.lat, 41.8781,
    "an unchanged birthplace keeps its coordinates");
  let newPlace = Paid.applySummaryEdits(oldProfileRec,
    { birthDate: "1980-05-05", birthTime: "14:30", placeName: "New York, NY" });
  assert.strictEqual(newPlace.placeName, "New York, NY");
  assert.strictEqual(newPlace.tz, "America/New_York",
    "a retyped birthplace resolves to its own zone");
  assert.strictEqual(newPlace.lat, 40.7128,
    "a retyped birthplace takes its own coordinates, not the old place's");
  let noPlace = Paid.applySummaryEdits(oldProfileRec,
    { birthDate: "1980-05-05", birthTime: "14:30", placeName: "Nowhereville, ZZ" });
  assert.strictEqual(noPlace.placeName, "Nowhereville, ZZ",
    "an unresolved birthplace keeps the buyer's own words");
  assert.strictEqual(noPlace.tz, "", "an unresolved birthplace carries no zone");
  assert.strictEqual(noPlace.lat, null,
    "an unresolved birthplace carries no coordinates — no place is invented");
  let clearedBirth = Paid.applySummaryEdits(oldProfileRec,
    { birthDate: "", birthTime: "", placeName: "" });
  assert.strictEqual(clearedBirth.birthDate, "",
    "clearing the birth date in the summary clears it in the order");
  assert.strictEqual(clearedBirth.lat, null,
    "clearing the birthplace clears its coordinates with it");
  assert.ok(Paid.checkoutBlockReason(clearedBirth) !== "",
    "an order whose birth fields were cleared in the box is blocked again (no sign either)");
  assert.ok(/in the summary beside this button/.test(Paid.checkoutBlockReason({})),
    "the refusal names the summary beside the button — a field on this page");
  assert.ok(!/chart form/.test(Paid.checkoutBlockReason({})),
    "the refusal no longer points at another form");

  /* Perplexity's phone-test round, Jan 1, 2027:
   * - Grammar in the generated lines: the article follows the
   *   element's first sound ("A Fire sign", "An Air sign" — never
   *   "An Fire"), and the Valens delay line agrees with its
   *   subject ("you feel", "Alex feels").
   * - checkoutBlockReason: an order with no sign and no birth
   *   date stops before Stripe; either input opens it.
   * - clearLocalReading: sign-out leaves no birth details in the
   *   device's local storage — draft and order snapshots go,
   *   unrelated keys stay. */
  for (const [sign, art] of [["aries", "A Fire"], ["leo", "A Fire"],
      ["sagittarius", "A Fire"], ["gemini", "An Air"], ["libra", "An Air"],
      ["aquarius", "An Air"], ["taurus", "An Earth"], ["virgo", "An Earth"],
      ["capricorn", "An Earth"], ["cancer", "A Water"], ["scorpio", "A Water"],
      ["pisces", "A Water"]]) {
    const rr = Paid.buildReading({ sign, focus: "self", date: "2027-01-01" },
      { Astro, Greats, Tarot, deck });
    assert.ok(rr.masters[0].reading.includes(art + " sign"),
      sign + ": Ptolemy reads \"" + art + " sign\"");
    assert.ok(!/An (Fire|Water) sign/.test(rr.masters[0].reading),
      sign + ": no wrong article");
  }
  const noPerson = Paid.buildReading({ sign: "leo", focus: "self", date: "2027-01-01" },
    { Astro, Greats, Tarot, deck });
  assert.ok(noPerson.masters[1].reading.includes("If you feel delayed"),
    "Valens: the second person takes \"feel\"");
  const named = Paid.buildReading({ sign: "leo", focus: "person", person: "Alex", date: "2027-01-01" },
    { Astro, Greats, Tarot, deck });
  assert.ok(named.masters[1].reading.includes("If Alex feels delayed"),
    "Valens: a named person takes \"feels\"");
  assert.ok(Paid.checkoutBlockReason(null) !== "", "no record: checkout blocked");
  assert.ok(Paid.checkoutBlockReason({}) !== "", "empty record: checkout blocked");
  assert.ok(Paid.checkoutBlockReason({ question: "Will it change?" }) !== "",
    "a question alone has no subject to read: checkout blocked");
  assert.strictEqual(Paid.checkoutBlockReason({ sign: "leo" }), "", "a sign opens checkout");
  assert.strictEqual(Paid.checkoutBlockReason({ birthDate: "1990-06-15" }), "",
    "a birth date opens checkout");
  // Astra residual (Jan 1, 2027, 19:32): invalid calendar dates and
  // clock times must normalize away, not pass checkoutBlockReason.
  assert.strictEqual(Paid.normalize({ birthDate: "1990-02-31" }).birthDate, "",
    "Feb 31 is not a real date");
  assert.strictEqual(Paid.normalize({ birthDate: "2027-02-29" }).birthDate, "",
    "Feb 29 in a non-leap year is not a real date");
  assert.strictEqual(Paid.normalize({ birthDate: "2028-02-29" }).birthDate, "2028-02-29",
    "Feb 29 in a leap year is a real date");
  assert.strictEqual(Paid.normalize({ birthDate: "1990-13-01" }).birthDate, "",
    "month 13 is not a real date");
  assert.strictEqual(Paid.normalize({ birthDate: "1990-04-31" }).birthDate, "",
    "Apr 31 is not a real date");
  assert.strictEqual(Paid.normalize({ birthTime: "99:99" }).birthTime, "",
    "99:99 is not a real time");
  assert.strictEqual(Paid.normalize({ birthTime: "24:00" }).birthTime, "",
    "24:00 is not a real time of day");
  assert.strictEqual(Paid.normalize({ birthTime: "23:59" }).birthTime, "23:59",
    "23:59 is a real time");
  assert.strictEqual(Paid.normalize({ birthDate: "1990-02-31", birthTime: "99:99" }).timeKnown, false,
    "an invalid time is not a known time");
  assert.ok(Paid.checkoutBlockReason({ birthDate: "1990-02-31" }) !== "",
    "an invalid birth date alone does not open checkout");
  assert.strictEqual(Paid.normalize({ date: "2027-02-29" }).date, "",
    "the reading date is calendar-validated too");
  assert.strictEqual(Paid.normalize({ cardDate: "2027-01-01" }).cardDate, "2027-01-01",
    "a real card draw date survives");
  /* The order-box birthplace SPEAKS BACK (Mosaic's recording,
   * Jan 1, 2027, 23:01 CST): typing "Bis" in the summary's
   * birthplace box produced no suggestions and the birth line
   * never acknowledged a place — "the locations weren't updated."
   * The preview now carries what the field's feedback is built
   * from: placeDisplay (the human name — a gazetteer pick shows
   * "Bismarck, ND", never the record's "Custom place" sentinel)
   * and placeResolved, and the missing list still names the
   * birth date alongside a resolved place. */
  require("./places.js").registerGazetteer({
    text: "Bismarck, ND\t46.808\t-100.784\t0\n" +
          "Springfield, IL\t39.7817\t-89.6501\t0",
    tz: ["America/Chicago"]
  });
  let pvPlace = Paid.checkoutPreview({}, {},
    { birthDate: "", birthTime: "", placeName: "Bismarck, ND" });
  assert.strictEqual(pvPlace.placeDisplay, "Bismarck, ND",
    "a gazetteer place picked in the order box displays by its own name");
  assert.strictEqual(pvPlace.placeResolved, true,
    "a gazetteer place picked in the order box counts as resolved");
  assert.deepStrictEqual(pvPlace.missingBirth, ["birth date"],
    "the birth date is still named missing alongside a resolved place");
  let pvPreset = Paid.checkoutPreview({}, {},
    { birthDate: "", birthTime: "", placeName: "Chicago, IL" });
  assert.strictEqual(pvPreset.placeDisplay, "Chicago, IL");
  assert.strictEqual(pvPreset.placeResolved, true,
    "a preset place counts as resolved");
  let pvSavedCustom = Paid.checkoutPreview(
    { placeName: "Custom place", lat: 46.808, lon: -100.784,
      tz: "", offsetHours: -6 }, {}, null);
  assert.strictEqual(pvSavedCustom.placeResolved, true,
    "a saved custom place with coordinates counts as resolved");
  let pvUnresolved = Paid.checkoutPreview({}, {},
    { birthDate: "", birthTime: "", placeName: "Nowhereville, ZZ" });
  assert.strictEqual(pvUnresolved.placeDisplay, "Nowhereville, ZZ",
    "unresolved text displays in the buyer's own words");
  assert.strictEqual(pvUnresolved.placeResolved, false,
    "unresolved text does not count as a resolved place");
  let pvNoPlace = Paid.checkoutPreview({}, {}, null);
  assert.strictEqual(pvNoPlace.placeDisplay, "");
  assert.strictEqual(pvNoPlace.placeResolved, false);
  (function () {
    const store = {};
    global.localStorage = {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      key: (i) => Object.keys(store)[i] || null,
      get length() { return Object.keys(store).length; }
    };
    try {
      Paid.save({ sign: "leo", birthDate: "1990-06-15", birthTime: "08:30", placeName: "Chicago, IL" });
      Paid.saveOrderSnapshot("cs_test_clear1", { sign: "leo", birthDate: "1990-06-15" });
      store["fate-daily:unrelated"] = "keep me";
      assert.ok(Paid.load() && Paid.load().birthDate === "1990-06-15",
        "the draft is present before clearing");
      Paid.clearLocalReading();
      assert.strictEqual(Paid.load(), null, "the draft is gone after sign-out clearing");
      assert.strictEqual(Paid.loadOrderSnapshot("cs_test_clear1"), null,
        "the order snapshot is gone after sign-out clearing");
      assert.strictEqual(store["fate-daily:unrelated"], "keep me",
        "unrelated keys are untouched");
    } finally { delete global.localStorage; }
  })();

  console.log("paid.test.js OK");
})().catch(e=>{console.error(e);process.exit(1)});
