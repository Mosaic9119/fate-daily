/* Fate Daily services — Cloudflare Worker (free tier).
 * DEPLOYED at https://fate-daily-services.fatedailyapp.workers.dev
 * Split from fate-daily-verify on 2026-12-28: the payment Worker's Stripe
 * secrets live in its deployed version and must never be disturbed by a
 * redeploy, so the endpoints that need no secrets live here instead.
 *
 * Routes:
 *   POST /subscribe     -> validates the address, stores {email, sign,
 *                          focus, at} in KV binding SUBSCRIBERS; without
 *                          the binding, 501 {stored:false} — never a fake
 *                          "you're on the list".
 *   GET  /circle        -> the Inner Circle commons board (KV CIRCLE).
 *   POST /circle        -> post a message (pseudonymous, max 500 chars).
 *   POST /circle/report -> report a message; 3 reports hide it pending
 *                          review (moderation rule, 2026-12-28).
 *   /forum/*            -> the Inner Circle Commons forum (FORUM-BUILD.md),
 *                          handled by forum/forum.js against the D1 binding
 *                          FORUM_DB. Without the binding every /forum route
 *                          answers an honest 501. The legacy /circle board
 *                          above keeps working until the forum flip.
 * No secrets, no personal data beyond what a route states.
 */
import { handleForum } from "./forum/forum.js";
const SITE = "https://fatedaily.app";

function json(body, status) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json", "access-control-allow-origin": SITE,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type" }
  });
}

function validateEmail(email) {
  return typeof email === "string" && email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/forum" || url.pathname.startsWith("/forum/")) {
      return handleForum(request, env);
    }
    if (request.method === "OPTIONS") return json({}, 204);
    try {
      if (url.pathname === "/circle" && request.method === "GET") {
        if (!env.CIRCLE || typeof env.CIRCLE.get !== "function") {
          return json({ configured: false, error: "circle store not configured" }, 501);
        }
        let ids = [];
        try { ids = JSON.parse((await env.CIRCLE.get("circle:index")) || "[]"); } catch (e) { ids = []; }
        const messages = [];
        for (const id of ids.slice(-50)) {
          try {
            const m = JSON.parse((await env.CIRCLE.get("circle:msg:" + id)) || "null");
            if (m && !m.hidden) messages.push({ id: m.id, name: m.name, text: m.text, at: m.at });
          } catch (e) { /* skip unreadable entries */ }
        }
        return json({ configured: true, messages: messages });
      }
      if (url.pathname === "/circle" && request.method === "POST") {
        if (!env.CIRCLE || typeof env.CIRCLE.put !== "function") {
          return json({ posted: false, error: "circle store not configured" }, 501);
        }
        let body = {};
        try { body = JSON.parse((await request.text()).slice(0, 2000)); } catch (e) { /* handled below */ }
        const text = typeof body.text === "string" ? body.text.trim().slice(0, 500) : "";
        if (text.length < 2) return json({ posted: false, error: "message too short" }, 400);
        const name = (typeof body.name === "string" && body.name.trim())
          ? body.name.trim().slice(0, 40) : "Anonymous reader";
        const id = "m" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
        const msg = { id: id, name: name, text: text, at: new Date().toISOString(), reports: 0, hidden: false };
        await env.CIRCLE.put("circle:msg:" + id, JSON.stringify(msg));
        let ids = [];
        try { ids = JSON.parse((await env.CIRCLE.get("circle:index")) || "[]"); } catch (e) { ids = []; }
        ids.push(id);
        await env.CIRCLE.put("circle:index", JSON.stringify(ids.slice(-200)));
        return json({ posted: true, id: id });
      }
      if (url.pathname === "/circle/report" && request.method === "POST") {
        if (!env.CIRCLE || typeof env.CIRCLE.get !== "function") {
          return json({ reported: false, error: "circle store not configured" }, 501);
        }
        let body = {};
        try { body = JSON.parse((await request.text()).slice(0, 200)); } catch (e) { /* handled below */ }
        const id = typeof body.id === "string" ? body.id : "";
        const raw = id ? await env.CIRCLE.get("circle:msg:" + id) : null;
        if (!raw) return json({ reported: false, error: "no such message" }, 404);
        const msg = JSON.parse(raw);
        msg.reports = (msg.reports || 0) + 1;
        if (msg.reports >= 3) msg.hidden = true; /* moderation: 3 reports hide pending review */
        await env.CIRCLE.put("circle:msg:" + id, JSON.stringify(msg));
        return json({ reported: true, hidden: !!msg.hidden });
      }
      if (url.pathname === "/subscribe" && request.method === "POST") {
        let body = {};
        try { body = JSON.parse((await request.text()).slice(0, 1000)); } catch (e) { /* handled below */ }
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        if (!validateEmail(email)) return json({ stored: false, error: "invalid email" }, 400);
        if (!env.SUBSCRIBERS || typeof env.SUBSCRIBERS.put !== "function") {
          return json({ stored: false, error: "subscriber store not configured" }, 501);
        }
        const clean = (v) => typeof v === "string" ? v.slice(0, 40) : "";
        await env.SUBSCRIBERS.put("sub:" + email, JSON.stringify({
          email: email, sign: clean(body.sign), focus: clean(body.focus),
          at: new Date().toISOString()
        }));
        return json({ stored: true });
      }
      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: "service unavailable" }, 502);
    }
  }
};
export { validateEmail };
