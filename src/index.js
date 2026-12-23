// Reigning Champion Worker. Static files are served from public/; this handles the game's API
// (/api/champion*, /img/fighter/*) and the takedown page behind Cloudflare Access (/admin, /api/admin/*).
import * as champion from "./champion.js";
import { isAdmin } from "./access.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

// Devices on a modern (IPv6) connection change address through the day, but the first half stays the
// same for the whole home, so that half is what counts.
const homeNetwork = (ip) => {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::").map((part) => (part ? part.split(":") : []));
  const groups = tail ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail] : head;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":") + "::/64";
};

// Visitors are counted by a salted hash of their IP address; the address itself is never stored.
async function visitorId(request, env) {
  const ip = homeNetwork(request.headers.get("CF-Connecting-IP") || "local");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${env.VISITOR_SALT}|${ip}`));
  return Buffer.from(digest).toString("hex").slice(0, 32);
}

async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET || !token) return false;
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  return (await res.json()).success === true;
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname, method = request.method;

    let m = path.match(/^\/img\/fighter\/([0-9a-f-]{36})$/);
    if (m && method === "GET") return champion.image(env, m[1]);

    if (path === "/api/champion" || path.startsWith("/api/champion/")) {
      const deps = {
        visitor: await visitorId(request, env),
        verifyTurnstile: (token) => verifyTurnstile(env, token, request.headers.get("CF-Connecting-IP")),
      };
      try {
        if (path === "/api/champion" && method === "GET") return await champion.state(env, deps);
        if (path === "/api/champion/live" && method === "GET") return await champion.live(env, new URL(request.url));
        if (path === "/api/champion/fights" && method === "GET") return await champion.fights(env, new URL(request.url));
        if (path === "/api/champion/enter" && method === "POST") return await champion.enter(request, env, deps);
        if (path === "/api/champion/fight" && method === "POST") return await champion.fight(request, env, deps);
      } catch (e) {
        console.error("champion failed", path, e?.stack || e);
        return json({ status: "error", message: "Something went wrong. Please try again in a minute." }, 500);
      }
    }

    if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/")) {
      if (!(await isAdmin(request, env))) return new Response("Forbidden", { status: 403 });
      if (path === "/api/admin/champion" && method === "GET") return champion.adminList(env);
      m = path.match(/^\/api\/admin\/champion\/([0-9a-f-]{36})$/);
      if (m && method === "GET") return champion.image(env, m[1], { admin: true });
      if (m && method === "POST") return champion.adminSetRemoved(request, env, m[1]);
      if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    }

    if (path.startsWith("/api/") || path.startsWith("/img/")) return json({ error: "Not found" }, 404);
    return env.ASSETS.fetch(request);
  },
};
