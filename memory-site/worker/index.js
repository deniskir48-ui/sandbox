import IDS from "./ids.json";
import { check } from "../public/filter.js";
const PEOPLE = new Set(IDS), DAY = 864e5, HOUR = 36e5;
const json = (o, status = 200, cache = "no-store") => Response.json(o, { status, headers: { "cache-control": cache } });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");

// The address itself is never stored, only a salted hash.
const visitor = (req, env) => sha(env.VISITOR_SALT + (req.headers.get("cf-connecting-ip") || "local"));

async function admin(req, env) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  return !!env.ADMIN_TOKEN && await sha(t) === await sha(env.ADMIN_TOKEN);
}
async function body(req) {
  if (!(req.headers.get("content-type") || "").startsWith("application/json")) return null;
  if (+req.headers.get("content-length") > 8000) return null;
  try { const b = await req.json(); return b && typeof b === "object" ? b : null; } catch { return null; }
}
const lightsNow = async (env, now) => Object.fromEntries((await env.DB.prepare("SELECT person, COUNT(*) n FROM lights WHERE at > ? GROUP BY person").bind(now - DAY).all()).results.map(r => [r.person, r.n]));

async function api(req, env, url) {
  if (!env.VISITOR_SALT) return json({ error: "The server is not set up: VISITOR_SALT is missing." }, 500);
  const now = Date.now(), route = `${req.method} ${url.pathname}`;

  if (url.pathname.startsWith("/api/admin/")) {
    if (!await admin(req, env)) return json({ error: "Wrong password." }, 401);
    if (route === "GET /api/admin/words") {
      const s = url.searchParams.get("status") === "approved" ? "approved" : "pending";
      return json((await env.DB.prepare("SELECT id, person, name, text, at FROM words WHERE status = ? ORDER BY at DESC LIMIT 200").bind(s).all()).results);
    }
    if (route === "POST /api/admin/words") {
      const b = await body(req);
      if (!b || !Number.isInteger(b.id) || !["approve", "delete"].includes(b.action)) return json({ error: "Bad request." }, 400);
      await env.DB.prepare(b.action === "approve" ? "UPDATE words SET status = 'approved' WHERE id = ?" : "DELETE FROM words WHERE id = ?").bind(b.id).run();
      return json({ ok: true });
    }
    return json({ error: "Not found." }, 404);
  }

  if (route === "GET /api/lights") return json(await lightsNow(env, now), 200, "public, max-age=20");

  if (route === "GET /api/words") {
    const p = url.searchParams.get("person");
    if (!PEOPLE.has(p)) return json({ error: "Not found." }, 404);
    return json((await env.DB.prepare("SELECT name, text, at FROM words WHERE person = ? AND status = 'approved' ORDER BY at DESC LIMIT 50").bind(p).all()).results, 200, "public, max-age=30");
  }

  if (req.method === "POST" && (route.endsWith("/lights") || route.endsWith("/words"))) {
    const from = req.headers.get("origin");
    if (from && from !== url.origin) return json({ error: "Not allowed." }, 403);
    const b = await body(req);
    if (!b || !PEOPLE.has(b.person)) return json({ error: "Bad request." }, 400);
    const v = await visitor(req, env);

    if (url.pathname === "/api/lights") {
      // One light per person a day: a second one within 24 hours changes nothing.
      await env.DB.prepare("INSERT INTO lights (person, visitor, at) VALUES (?1, ?2, ?3) ON CONFLICT (person, visitor) DO UPDATE SET at = ?3 WHERE at <= ?4").bind(b.person, v, now, now - DAY).run();
      const r = await env.DB.prepare("SELECT COUNT(*) n FROM lights WHERE person = ? AND at > ?").bind(b.person, now - DAY).first();
      return json({ n: r.n });
    }
    if (url.pathname === "/api/words") {
      const text = String(b.text ?? "").trim(), name = String(b.name ?? "").trim(), why = check(text, name);
      if (why) return json({ error: why }, 422);
      const c = await env.DB.prepare("SELECT COUNT(*) n FROM words WHERE visitor = ? AND at > ?").bind(v, now - HOUR).first();
      if (c.n >= 5) return json({ error: "That is a lot of messages. Try again in an hour." }, 429);
      await env.DB.prepare("INSERT INTO words (person, name, text, visitor, at) VALUES (?, ?, ?, ?, ?)").bind(b.person, name, text, v, now).run();
      return json({ ok: true }, 201);
    }
  }
  return json({ error: "Not found." }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try { return await api(req, env, url); }
    catch (e) { console.error(e); return json({ error: "Something broke on the server. Try again." }, 500); }
  },
  async scheduled(_, env) { await env.DB.prepare("DELETE FROM lights WHERE at < ?").bind(Date.now() - 2 * DAY).run(); }
};
