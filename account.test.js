// account.js — the Account page's pure pieces (ACCOUNTS-BUILD.md):
// email validation for the sign-in form, and the disclosure-language
// summary that names what a saved reading was built from. The browser
// wiring is exercised end to end by worker/accounts.test.js and
// worker/forum/rehearse-accounts.js against the real Worker.
// Run: node account.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const A = require("./account.js");

assert.strictEqual(A.WORKER_URL, "https://fate-daily-services.fatedailyapp.workers.dev");
assert.strictEqual(A.TOKEN_KEY, undefined,
  "no session token is exposed to page storage — the session is the Worker's HttpOnly cookie, one identity, two doors");

/* email validation */
assert.deepStrictEqual(A.validateEmail("  Ada@Example.com "),
  { ok: true, email: "ada@example.com" });
assert.strictEqual(A.validateEmail("not-an-email").ok, false);
assert.strictEqual(A.validateEmail("").ok, false);
assert.strictEqual(A.validateEmail("a@b").ok, false);

/* dates render the house way, and bad dates render nothing */
assert.strictEqual(A.humanDate("2026-12-30"), "Dec 30, 2026");
assert.strictEqual(A.humanDate("2027-01-05T09:00:00.000Z"), "Jan 5, 2027");
assert.strictEqual(A.humanDate("2026-13-01"), "");
assert.strictEqual(A.humanDate(""), "");
assert.strictEqual(A.humanDate(null), "");

/* the summary names exactly what the record carries — the saved-details
 * disclosure's language (sign · about · person · card · drawn date) */
assert.strictEqual(A.readingSummary({
  sign: "aries", focusLabel: "The person on my mind", person: "Alex",
  cardName: "Nine of Pentacles", reversed: true, date: "2026-12-30"
}), "Aries · The person on my mind · re: Alex · Nine of Pentacles reversed · card drawn Dec 30, 2026");

/* since paid.js's date split, the draw date is cardDate — the
 * reading/purchase date in `date` is never dressed up as the draw
 * date; `date` stands in only for pre-split records (above) */
assert.strictEqual(A.readingSummary({
  sign: "aries", focusLabel: "The person on my mind",
  cardName: "Nine of Pentacles", reversed: false,
  cardDate: "2026-12-30", date: "2026-12-31"
}), "Aries · The person on my mind · Nine of Pentacles · card drawn Dec 30, 2026");

/* a card with no draw date is named without one — never invented */
assert.strictEqual(A.readingSummary({
  sign: "aries", focusLabel: "The person on my mind",
  cardName: "Nine of Pentacles", reversed: false
}), "Aries · The person on my mind · Nine of Pentacles");
assert.ok(!A.readingSummary({ cardName: "The Fool" }).includes("card drawn"));

/* the question stands in when there is no focus label */
assert.strictEqual(A.readingSummary({ sign: "leo", question: "Will they come back?" }),
  "Leo · Will they come back?");

/* the year-ahead product names itself */
assert.ok(A.readingSummary({ sign: "leo", yearAhead: true, year: 2027 })
  .includes("your 2027, month by month"));

/* an empty record summarizes to nothing, and an unknown sign is not named */
assert.strictEqual(A.readingSummary({}), "");
assert.strictEqual(A.readingSummary({ sign: "bogus", cardName: "The Fool" }), "The Fool");

/* The account page's empty-readings copy states the auto-save
 * plainly (Dec 31, 2026, 19:34 CST ruling: signed in, a verified
 * paid reading saves itself) — a copy check, since the wording is
 * the contract the member reads. */
const accountSrc = fs.readFileSync(path.join(__dirname, "account.js"), "utf8");
assert.ok(accountSrc.includes("saves itself here"),
  "empty-readings copy names the automatic save");

/* The surface entries route here with the flow in the hash (Mosaic,
 * Dec 31, 2026, 19:45 CST): #login opens on the sign-in box, #signup
 * on the create box — the two boxes carry the ids the router looks
 * for, and the router runs on render and on hashchange. */
assert.ok(accountSrc.includes('id="acct-login-box"'), "sign-in box carries its route id");
assert.ok(accountSrc.includes('id="acct-signup-box"'), "create box carries its route id");
assert.ok(accountSrc.includes("openFlowFromHash"), "the hash router exists");
assert.ok(accountSrc.includes('"#login"') && accountSrc.includes('"#signup"'),
  "the router knows both flows");

/* Sign up ASKS FOR THE BIRTHDAY (Mosaic, Dec 31, 2026, 19:46 CST),
 * with the entry copy as amended by item 15 (Perplexity's draft,
 * adopted Dec 31, 2026, 22:13 CST): the create box OPENS with the
 * age group ("First, choose your age group. Accounts are for ages
 * 13 and up."), and the birthday/privacy explanation lives at the
 * birthday step itself — the profile block — not in the opening
 * copy. The order is unchanged: age group, then handle + birthday,
 * then email for the code; the login path's set-once completion
 * asks for it too when a profile has none. */
assert.ok(accountSrc.includes("First, choose your age group. Accounts are for ages 13"),
  "create box opens with the age group (item 15 copy)");
assert.ok(accountSrc.includes("Your birthday sets the age"),
  "the birthday explanation stands at the birthday step (item 15 copy)");
assert.ok(!accountSrc.includes("Sign up asks for your birthday"),
  "the superseded opening copy is gone (item 15)");
assert.ok(accountSrc.includes('<label>Birthday (date of birth) <input id="acct-dob" type="date"></label>'),
  "signup carries the visible, labeled birthday field");
assert.ok(accountSrc.includes('<label>Birthday (date of birth) <input id="prof-dob" type="date"></label>'),
  "the set-once completion asks for the birthday too");
assert.ok(accountSrc.indexOf('id="acct-age-block"') < accountSrc.indexOf('id="acct-dob"'),
  "the age step comes before the birthday field");
assert.ok(accountSrc.indexOf('id="acct-dob"') < accountSrc.indexOf('id="acct-create"'),
  "the birthday is collected before the email step");

/* The entry page leads with Create (Mosaic, Dec 31, 2026, 20:16 CST:
 * the page the link lands on "directs you to creating a account"):
 * the create box renders BEFORE the sign-in box, and completing
 * either flow lands the member in the app — the entry page is a
 * door, not a room. The one-shot bypass it sets is the landing
 * gate's loop-breaker (gate.js). */
assert.ok(accountSrc.includes("app.innerHTML = guestLine + signupBox + loginBox"),
  "the signed-out render composes guest-door-first (item 15: the full-width " +
  "guest button at the top), then create, then sign-in");

/* The create flow is ONE box (Perplexity's catch, Dec 31, 2026:
 * the flow used to hand the new person off to the separate
 * sign-in box to enter their email). The email and code steps
 * live inside the create box — its own email field, its own code
 * field, the code request carrying the creation grant — and the
 * flow never points at the sign-in box. The standalone sign-in
 * box keeps email → code for returning members. */
assert.ok(accountSrc.includes('id="acct-email-block"'),
  "the create box carries its own email step");
assert.ok(accountSrc.includes('id="acct-su-email"') && accountSrc.includes('id="acct-su-code"'),
  "the create box carries its own email and code fields");
assert.ok(accountSrc.includes('id="acct-su-verify"'),
  "the create box finishes the account in place");
assert.ok(accountSrc.includes("signup_grant: signup.grant"),
  "the create box's code request carries the creation grant");
assert.ok(!accountSrc.includes("in the sign-in box"),
  "the create flow never hands off to the sign-in box");
assert.ok(accountSrc.indexOf('id="acct-dob"') < accountSrc.indexOf('id="acct-su-email"'),
  "in the create box, the birthday is collected before the email step");
assert.ok(accountSrc.includes('id="acct-email"') && accountSrc.includes('id="acct-code"'),
  "the sign-in box keeps its own email and code fields for returning members");

/* The guest door (Mosaic's ruling, Dec 31, 2026, 20:49 CST): the
 * entry page carries a small "Look around first" link into the
 * app as a guest, and the footer's "Back to Fate Daily" is a
 * working guest path — both marked data-guest-door, both wired
 * to record the choice in the fd_guest session cookie the two
 * gate layers honor, so the trip in never loops back to sign-up. */
assert.ok(accountSrc.includes("Look around first"),
  "the entry page offers the look-around link");
assert.ok(accountSrc.includes("data-guest-door") && accountSrc.includes("wireGuestDoor"),
  "guest-door links are marked and wired");
assert.ok(accountSrc.includes('document.cookie = "fd_guest=1; Path=/; SameSite=Lax"'),
  "the guest choice is recorded in the fd_guest session cookie");
const accountHtml = fs.readFileSync(path.join(__dirname, "account.html"), "utf8");
assert.ok(accountHtml.includes('<a href="index.html" data-guest-door>Back to Fate Daily</a>'),
  "the footer's Back to Fate Daily is a guest-door link to the front door");
assert.ok(accountSrc.includes("function enterApp()"), "the into-the-app landing exists");
assert.ok(accountSrc.includes('location.replace("index.html")'),
  "completing a flow lands the member in the app");
assert.ok(accountSrc.includes('sessionStorage.setItem("fd_gate_pass", "1")'),
  "the fresh sign-in sets the gate's one-shot bypass");

/* The two flows keep separate state (Astra's successor check,
 * Dec 31, 2026, 21:02 CST): signup and login each carry their own
 * email, a login never attaches a creation grant, and switching
 * flows clears the competing flow's state. The behavior itself is
 * driven end to end in account-flow.test.js; these are the source
 * guards for the shape of the fix. */
assert.ok(accountSrc.includes("var signup = { grant: null, agePass: null, email: \"\" }") &&
          accountSrc.includes("var login = { email: \"\" }"),
  "signup and login state are separate objects, each with its own email");
assert.ok(accountSrc.includes("function clearSignup()") && accountSrc.includes("function clearLogin()"),
  "each flow has a clear for the switch");
assert.ok(!accountSrc.includes("if (signup.grant) body.signup_grant"),
  "the sign-in request never attaches a pending creation grant");
assert.ok(!accountSrc.includes("email: state.email"),
  "no verify call reads a shared flow email");
assert.ok(accountSrc.includes("body: { email: signup.email, code: val(\"acct-su-code\") }"),
  "the create verify uses the signup flow's own email");
assert.ok(accountSrc.includes("body: { email: login.email, code: val(\"acct-code\") }"),
  "the login verify uses the login flow's own email");

console.log("account.test.js OK");
