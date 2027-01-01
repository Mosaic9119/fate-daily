"use strict";
/* session.test.js — the shared member session (Mosaic's ruling,
 * Dec 31, 2026, 19:34 CST: "One login should carry memory all
 * throughout the app"). Pure helpers by require; the page touches
 * (account door, Today line, chart prefill) in a vm sandbox with a
 * stubbed fetch, the way browser-wiring.test.js drives pages.
 * Run: node session.test.js */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const S = require("./session.js");
const Astro = require("./astro.js");
const Places = require("./places.js");

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name); }
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

(async function () {
  console.log("session — pure helpers");
  check("dob parses", !!S.parseDob("1990-06-15") && S.parseDob("1990-06-15").y === 1990);
  check("dob rejects junk", S.parseDob("June 15") === null && S.parseDob("1990-13-40") === null);

  console.log("session — the Sun sign is computed, not tabled");
  check("1990-06-15 → gemini", S.sunSignId("1990-06-15", Astro) === "gemini");
  check("1985-01-10 → capricorn", S.sunSignId("1985-01-10", Astro) === "capricorn");
  check("2000-11-25 → sagittarius", S.sunSignId("2000-11-25", Astro) === "sagittarius");
  check("no birthday → no sign", S.sunSignId("", Astro) === null);
  check("no ephemeris → no sign", S.sunSignId("1990-06-15", null) === null);

  console.log("session — profile as form values");
  const full = { dob: "1990-06-15", birth_time: "08:30", birth_place: "Fargo, ND" };
  const vals = S.profileFormValues(full, Places, "gemini");
  check("carries date, time, place, sign",
    vals.birthDate === "1990-06-15" && vals.birthTime === "08:30" &&
    vals.placeName === "Fargo, ND" && vals.sign === "gemini");
  check("a place the table does not know is not offered",
    S.profileFormValues({ dob: "1990-06-15", birth_place: "Nowhere Real" }, Places, "").placeName === "");
  check("no profile → empty values",
    S.profileFormValues(null, Places, "").birthDate === "");

  console.log("session — the write-back lock");
  const unset = { dob: null, birth_time: null, birth_place: null };
  const selfReading = { focus: "self", birthDate: "1990-06-15", birthTime: "08:30", placeName: "Fargo, ND" };
  const body = S.writeBackBody(unset, selfReading);
  check("a Myself reading fills an unset profile",
    !!body && body.dob === "1990-06-15" && body.birth_time === "08:30" &&
    body.birth_place === "Fargo, ND");
  check("a set birthday is never rewritten",
    S.writeBackBody({ dob: "1980-01-01" }, selfReading) === null);
  check("a reading about another person never writes",
    S.writeBackBody(unset, { focus: "person", birthDate: "1990-06-15" }) === null);
  check("a dateless reading writes nothing",
    S.writeBackBody(unset, { focus: "self" }) === null);
  check("the form's Custom place label is not a birthplace",
    S.writeBackBody(unset, { focus: "self", birthDate: "1990-06-15", placeName: "Custom place" }).birth_place === "");

  console.log("session — status normalization");
  const norm = S.normalizeStatus(
    { signed_in: true, member: { id: 1, handle: "ada" }, email: "a@b.c", profile: full }, Astro);
  check("signed in with a computed sign",
    norm.signedIn === true && norm.sign && norm.sign.id === "gemini" && norm.sign.name === "Gemini");
  check("signed out stays a plain guest",
    S.normalizeStatus({ signed_in: false }, Astro).signedIn === false);
  check("a payload without a member is a guest",
    S.normalizeStatus({ signed_in: true }, Astro).signedIn === false);

  /* ---------- the page touches, in a vm sandbox ---------- */
  function makeEl() {
    return { value: "", textContent: "", hidden: true, children: [],
      dispatched: [],
      querySelector: function () { return null; },
      dispatchEvent: function (e) { this.dispatched.push(e); return true; },
      addEventListener: function () {} };
  }
  function makePage(payload) {
    /* No module/exports in the sandbox: the UMDs take their browser
     * branch and publish their Fate* globals, exactly as on a page
     * (the convention browser-wiring.test.js established). */
    const s = { console, Promise, setTimeout, clearTimeout };
    const els = {
      "today-member": makeEl(),
      "chart-form": makeEl(),
      "chart-date": makeEl(),
      "chart-time": makeEl(),
      "chart-city": makeEl(),
      "chart-profile-note": makeEl()
    };
    els["chart-city"].value = "0";
    const strong = makeEl(); strong.textContent = "Account";
    const doorRich = { textContent: "x", querySelector: function () { return strong; } };
    const doorBare = { textContent: "Account", querySelector: function () { return null; } };
    s.document = {
      readyState: "complete",
      getElementById: function (id) { return els[id] || null; },
      querySelectorAll: function (sel) {
        return sel === 'a[href="account.html"]' ? [doorRich, doorBare] : [];
      },
      querySelector: function () { return null; },
      addEventListener: function () {}
    };
    s.location = { hostname: "localhost", search: "", href: "http://localhost/" };
    s.Event = function (type) { this.type = type; };
    s.fetch = function () {
      return Promise.resolve({
        status: 200,
        headers: { get: function () { return "application/json"; } },
        json: function () { return Promise.resolve(payload); }
      });
    };
    s.window = s; s.self = s;
    vm.createContext(s);
    for (const f of ["astro.js", "places.js", "session.js"]) {
      vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), s, { filename: f });
    }
    return { s, els, strong, doorBare };
  }

  console.log("session — page touches, signed in");
  const inPage = makePage({ signed_in: true,
    member: { id: 1, handle: "ada_session" }, email: "a@b.c", profile: full });
  await sleep(300);
  check("the account door shows the handle (rich door)",
    inPage.strong.textContent === "Account · ada_session");
  check("the account door shows the handle (bare door)",
    inPage.doorBare.textContent === "Account · ada_session");
  check("Today names the member and their sign",
    inPage.els["today-member"].hidden === false &&
    inPage.els["today-member"].textContent.indexOf("ada_session") >= 0 &&
    inPage.els["today-member"].textContent.indexOf("Gemini") >= 0);
  check("the chart form prefills date and time from the account",
    inPage.els["chart-date"].value === "1990-06-15" &&
    inPage.els["chart-time"].value === "08:30");
  check("the chart birthplace is the profile's place, change fired",
    inPage.els["chart-city"].value === String(Places.indexOfName("Fargo, ND")) &&
    inPage.els["chart-city"].dispatched.length === 1);
  check("the chart prefill is labeled as from the account",
    inPage.els["chart-profile-note"].hidden === false &&
    inPage.els["chart-profile-note"].textContent.indexOf("From your account") === 0);

  console.log("session — page touches, signed out: the guest path, untouched");
  const outPage = makePage({ signed_in: false });
  await sleep(300);
  check("door unchanged", outPage.strong.textContent === "Account" &&
    outPage.doorBare.textContent === "Account");
  check("no Today line", outPage.els["today-member"].hidden === true);
  check("chart form untouched", outPage.els["chart-date"].value === "" &&
    outPage.els["chart-profile-note"].hidden === true);

  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
