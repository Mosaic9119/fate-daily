/*
 * fetch-valens.js — Fate Daily Editions: Valens Anthology retrieval.
 *
 * Pulls passage text for Vettius Valens, Anthology, from the public-
 * domain Greek edition of Wilhelm Kroll (Berlin: Weidmann, 1908) as
 * served by the Perseus Scaife CTS API, and prints segment-ready JSON
 * (stable segment IDs, Greek source, provenance) for editions.js.
 *
 *   node scripts/fetch-valens.js 1.1.1-1.1.5
 *   node scripts/fetch-valens.js 1.1            (a whole chapter range)
 *
 * Source: urn:cts:greekLit:tlg1764.tlg001.1st1K-grc1 (Kroll 1908).
 * Mark Riley's English translation is under copyright and is never
 * fetched or used. Nothing is written into editions.js by this
 * script: retrieved text is reviewed and translated by hand into
 * the interlinear model, and only then entered, labelled as a draft.
 *
 * STATUS (2026-12-28): the Scaife CTS passage endpoint answered
 * HTTP 403 (access denied) from this build environment. Per orders
 * that denial is not bypassed and this route is not retried. The
 * wiring below remains complete and its TEI parser is unit-tested
 * (editions.test.js) against a fixture.
 *
 * RESOLVED BY ANOTHER ROUTE (2026-12-28): the same Kroll 1908 text
 * was retrieved entire from the First1KGreek project's official
 * GitHub repository (OpenGreekAndLatin/First1KGreek), file
 * tlg1764.tlg001.1st1K-grc1.xml — Harvard College Library's
 * machine-readable edition, CC BY-SA 4.0 (Kroll's edition itself is
 * public domain). All nine books, 169 chapters. Book 1 chapter 1 is
 * translated in editions.js from that file; see the entry's
 * provenance there for the full record.
 */
"use strict";

var BASE = "https://scaife.perseus.org/api/cts/passage/";
var WORK_URN = "urn:cts:greekLit:tlg1764.tlg001.1st1K-grc1";

function buildPassageUrn(range) {
  if (!/^[0-9]+(\.[0-9]+)*(-[0-9]+(\.[0-9]+)*)?$/.test(range)) {
    throw new Error("bad passage range: " + range);
  }
  return WORK_URN + ":" + range;
}

/* Extract the running Greek text of a CTS GetPassage TEI response:
 * the <body> text with markup stripped and whitespace normalised.
 * Pure function — unit-tested on a fixture, independent of network. */
function parseTeiPassage(xml) {
  if (typeof xml !== "string" || xml.indexOf("<TEI") === -1) {
    throw new Error("not a TEI response");
  }
  var body = xml.replace(/[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
  var text = body
    .replace(/<note[^>]*>[\s\S]*?<\/note>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) throw new Error("empty passage text");
  return text;
}

function fetchPassage(range) {
  var urn = buildPassageUrn(range);
  var url = BASE + "?urn=" + encodeURIComponent(urn);
  return fetch(url, { headers: { Accept: "application/xml" } }).then(function (res) {
    if (!res.ok) throw new Error("Scaife CTS answered HTTP " + res.status + " for " + urn);
    return res.text();
  }).then(function (xml) {
    return {
      urn: urn,
      edition: "Wilhelm Kroll, Berlin: Weidmann, 1908",
      retrieved: new Date().toISOString().slice(0, 10),
      greek: parseTeiPassage(xml)
    };
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { buildPassageUrn: buildPassageUrn, parseTeiPassage: parseTeiPassage, fetchPassage: fetchPassage, WORK_URN: WORK_URN };
}

if (typeof require !== "undefined" && require.main === module) {
  var range = process.argv[2] || "1.1.1-1.1.5";
  fetchPassage(range).then(function (out) {
    console.log(JSON.stringify(out, null, 2));
  }).catch(function (err) {
    console.error("fetch-valens: " + err.message);
    process.exit(1);
  });
}
