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
