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
    // birth date; the chart-form checkout then saves a DIFFERENT birth
    // date over it, carrying no card. The card was drawn in this
    // visit, so it survives; the quiz's person does not (only the
    // card is excepted).
    let quizSaved=Paid.save(Paid.quizReadingPayload(
      {focus:"money",sign:{name:"Scorpio"},birth:"1990-06-15",name:"Alex"},
      {card:deck[sowIdx],cardIndex:sowIdx,reversed:false}));
    assert.strictEqual(quizSaved.cardName,"Three of Swords");
    let chartSaved=Paid.save({birthDate:"1991-02-02"});
    assert.strictEqual(chartSaved.cardName,"Three of Swords",
      "a card drawn in the same visit survives a birth-date change (quiz-then-chart)");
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
// Worker checkout + verification (fake fetch, no network/secrets)
assert.strictEqual(Paid.sessionIdFromSearch("?session_id=cs_test123"),"cs_test123");
assert.strictEqual(Paid.sessionIdFromSearch(""),"");
assert.strictEqual(Paid.sessionIdFromSearch("?session_id=evil"),"");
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
  console.log("paid.test.js OK");
})().catch(e=>{console.error(e);process.exit(1)});
