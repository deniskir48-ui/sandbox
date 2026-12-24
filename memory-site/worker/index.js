import IDS from "./ids.json";
import WAITING from "./waiting.json";
import { check, checkName, norm } from "../public/filter.js";
const BY_NAME = new Map(Object.entries(WAITING).map(([id, name]) => [norm(name), id]));
const PEOPLE = new Set(IDS), DAY = 864e5, HOUR = 36e5;
const json = (o, status = 200, cache = "no-store") => Response.json(o, { status, headers: { "cache-control": cache } });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");

// Each browser gets a random anonymous cookie, so people behind one address count separately.
// The address is stored only as a salted hash and only limits abuse.
const MAX_PER_ADDRESS = 40; // lights for one person from one address in a day
const browser = req => /(?:^|;\s*)v=([0-9a-f-]{36})(?:;|$)/.exec(req.headers.get("cookie") || "")?.[1];
const address = (req, env) => sha(env.VISITOR_SALT + (req.headers.get("cf-connecting-ip") || "local"));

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
      await env.DB.prepare("DELETE FROM reports WHERE word = ?").bind(b.id).run(); // a person has decided
      return json({ ok: true });
    }
    if (route === "GET /api/admin/asks") { // who is asked for most; those who have moved in are left out
      const r = (await env.DB.prepare("SELECT key, MIN(name) name, COUNT(*) n, MAX(at) at FROM asks GROUP BY key ORDER BY n DESC, at DESC LIMIT 300").all()).results;
      return json(r.filter(x => !PEOPLE.has(x.key)).map(x => ({ ...x, card: x.key in WAITING })));
    }
    if (route === "POST /api/admin/asks") {
      const b = await body(req);
      if (!b || typeof b.key !== "string") return json({ error: "Bad request." }, 400);
      await env.DB.prepare("DELETE FROM asks WHERE key = ?").bind(b.key).run();
      return json({ ok: true });
    }
    return json({ error: "Not found." }, 404);
  }

  if (route === "GET /api/lights") return json(await lightsNow(env, now), 200, "public, max-age=20");

  if (route === "GET /api/words") {
    const p = url.searchParams.get("person");
    if (!PEOPLE.has(p)) return json({ error: "Not found." }, 404);
    return json((await env.DB.prepare("SELECT id, name, text, at FROM words WHERE person = ? AND status = 'approved' ORDER BY at DESC LIMIT 50").bind(p).all()).results, 200, "public, max-age=30");
  }

  if (req.method === "POST" && ["/api/lights", "/api/words", "/api/report", "/api/ask"].includes(url.pathname)) {
    const from = req.headers.get("origin");
    if (from && from !== url.origin) return json({ error: "Not allowed." }, 403);
    const b = await body(req);
    if (!b) return json({ error: "Bad request." }, 400);
    const v = await address(req, env);
    if (url.pathname === "/api/report") { // three different addresses send a note back to review
      if (!Number.isInteger(b.id)) return json({ error: "Bad request." }, 400);
      await env.DB.prepare("INSERT OR IGNORE INTO reports (word, address, at) SELECT id, ?2, ?3 FROM words WHERE id = ?1").bind(b.id, v, now).run();
      await env.DB.prepare("UPDATE words SET status = 'pending' WHERE id = ?1 AND status = 'approved' AND (SELECT COUNT(*) FROM reports WHERE word = ?1) >= 3").bind(b.id).run();
      return json({ ok: true });
    }
    if (url.pathname === "/api/ask") { // a window for someone who is not in the city yet
      let key = b.person, name = String(b.name ?? "").trim().replace(/\s+/g, " ");
      if (key === undefined) { const why = checkName(name); if (why) return json({ error: why }, 422); key = BY_NAME.get(norm(name)) || "?" + norm(name); }
      if (typeof key !== "string" || key[0] !== "?" && !Object.hasOwn(WAITING, key) || b.person?.[0] === "?") return json({ error: "Bad request." }, 400);
      const c = await env.DB.prepare("SELECT COUNT(*) n FROM asks WHERE address = ? AND at > ?").bind(v, now - HOUR).first();
      if (c.n >= 20) return json({ error: "That is a lot of names. Try again in an hour." }, 429);
      const id = browser(req) || crypto.randomUUID();
      await env.DB.prepare("INSERT OR IGNORE INTO asks (key, name, visitor, address, at) VALUES (?, ?, ?, ?, ?)").bind(key, WAITING[key] || name, await sha(env.VISITOR_SALT + id), v, now).run();
      const res = json({ n: (await env.DB.prepare("SELECT COUNT(*) n FROM asks WHERE key = ?").bind(key).first()).n });
      res.headers.append("set-cookie", `v=${id}; Path=/api; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict`);
      return res;
    }
    if (!PEOPLE.has(b.person)) return json({ error: "Bad request." }, 400);

    if (url.pathname === "/api/lights") {
      if (b.on === false) { // the visitor put their own light out
        const mine = browser(req);
        if (mine) await env.DB.prepare("DELETE FROM lights WHERE person = ? AND visitor = ?").bind(b.person, await sha(env.VISITOR_SALT + mine)).run();
        return json({ n: (await env.DB.prepare("SELECT COUNT(*) n FROM lights WHERE person = ? AND at > ?").bind(b.person, now - DAY).first()).n });
      }
      // One light per person a day: a second one within 24 hours changes nothing.
      const id = browser(req) || crypto.randomUUID(), who = await sha(env.VISITOR_SALT + id);
      const same = await env.DB.prepare("SELECT COUNT(*) n FROM lights WHERE person = ? AND address = ? AND at > ?").bind(b.person, v, now - DAY).first();
      if (same.n < MAX_PER_ADDRESS) await env.DB.prepare("INSERT INTO lights (person, visitor, address, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (person, visitor) DO UPDATE SET at = ?4, address = ?3 WHERE at <= ?5").bind(b.person, who, v, now, now - DAY).run();
      const r = await env.DB.prepare("SELECT COUNT(*) n FROM lights WHERE person = ? AND at > ?").bind(b.person, now - DAY).first();
      const res = json({ n: r.n });
      res.headers.append("set-cookie", `v=${id}; Path=/api; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict`);
      return res;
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
  async scheduled(_, env) {
    await env.DB.prepare("DELETE FROM lights WHERE at < ?").bind(Date.now() - 2 * DAY).run();
    for (const { key } of (await env.DB.prepare("SELECT DISTINCT key FROM asks").all()).results) if (PEOPLE.has(key)) await env.DB.prepare("DELETE FROM asks WHERE key = ?").bind(key).run(); // they have moved in
  }
};
