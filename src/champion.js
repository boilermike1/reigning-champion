// Reigning Champion: visitors type a challenger, it fights the current champion,
// and the winner stays on for everyone.
//   enter: Claude screens and scores the challenger.
//   fight: Gemini draws it (first time only) while Claude referees, then the result is saved.
import { screenFighter, referee, draw } from "./champion-ai.js";

const MAX_INPUT = 60;
const TEXT_RESERVE = 0.005;  // held while Claude is working
const DRAW_RESERVE = 0.06;   // held while Gemini is drawing
const TEXT_ONLY_BELOW = 0.25; // the last of the daily budget goes to fights without new drawings
const WALL_WINS = 3;         // wins in one reign needed for the wall of champions
const LOG_PAGE = 20;         // fights per page of the log
const ENTRY_MINUTES = 15;    // how long an entered challenger can wait before its fight

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

// The day (fight limits and the budget) starts at midnight in Chicago, 5 or 6 hours after midnight UTC.
const CHICAGO = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric" });
const chicago = (t) => Object.fromEntries(CHICAGO.formatToParts(t).map((p) => [p.type, Number(p.value)]));
export const dayStart = (now = Date.now()) => {
  const { year, month, day } = chicago(now), summer = Date.UTC(year, month - 1, day, 5);
  return chicago(summer).hour === 0 ? summer : summer + 3_600_000;
};
// The day's AI budget. CHAMPION_BOOST_USD replaces the usual amount until CHAMPION_BOOST_UNTIL, then stops by itself.
export const dailyBudget = (env, now = Date.now()) =>
  Number(now < Date.parse(env.CHAMPION_BOOST_UNTIL || "") ? env.CHAMPION_BOOST_USD : env.CHAMPION_DAILY_BUDGET_USD);
const round = (n) => Math.round(n * 1e5) / 1e5;
const say = (status, message, code = 200, extra = {}) => json({ status, message, ...extra }, code);

// "The Moon!" and "moon" are the same fighter.
const keyOf = (name) =>
  name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^(a|an|the) (?=.)/, "");

const publicFighter = (f) => ({
  id: f.id, name: f.name, stats: [f.strength, f.cunning, f.chaos], image: f.image_key ? `/img/fighter/${f.id}` : null, art: f.art ? JSON.parse(f.art) : null,
});

const currentReign = (env) =>
  env.DB.prepare(`SELECT f.*, r.id AS reign_id, r.wins FROM champ_reigns r JOIN champ_fighters f ON f.id = r.fighter_id WHERE r.ended_at IS NULL`).first();

const COUNTED = "status NOT IN ('error', 'repeat')"; // what uses up a visitor's fights for the day
const SPENT = "(SELECT COALESCE(SUM(cost_usd), 0) FROM champ_fights WHERE created_at >= ?)";

async function usedToday(env, visitor) {
  return (await env.DB.prepare(`SELECT COUNT(*) AS n FROM champ_fights WHERE visitor = ? AND created_at >= ? AND ${COUNTED}`).bind(visitor, dayStart()).first()).n;
}

const update = (env, id, cols) => {
  const keys = Object.keys(cols);
  return env.DB.prepare(`UPDATE champ_fights SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).bind(...keys.map((k) => cols[k]), id).run();
};

// ---------- public ----------

export async function state(env, { visitor }) {
  const limit = Number(env.CHAMPION_DAILY_FIGHTS);
  const [champ, wall, recent, lost, total, used] = await Promise.all([
    currentReign(env),
    // One place on the wall per fighter, for its best reign.
    env.DB.prepare(
      `SELECT f.*, MAX(r.wins) AS best, COUNT(*) AS reigns FROM champ_reigns r JOIN champ_fighters f ON f.id = r.fighter_id
        WHERE r.ended_at IS NOT NULL AND f.removed = 0 GROUP BY f.id HAVING best >= ? ORDER BY best DESC, MAX(r.ended_at) DESC LIMIT 48`).bind(WALL_WINS).all(),
    env.DB.prepare(
      `SELECT f.*, r.wins, CASE WHEN b.removed = 0 THEN b.name END AS lost_to
         FROM champ_reigns r JOIN champ_fighters f ON f.id = r.fighter_id LEFT JOIN champ_fighters b ON b.id = r.ended_by
        WHERE r.ended_at IS NOT NULL AND f.removed = 0
          AND r.id = (SELECT MAX(id) FROM champ_reigns WHERE fighter_id = f.id AND ended_at IS NOT NULL)
          AND NOT EXISTS (SELECT 1 FROM champ_reigns WHERE fighter_id = f.id AND ended_at IS NOT NULL AND wins >= ?)
        ORDER BY r.ended_at DESC LIMIT 6`).bind(WALL_WINS).all(),
    env.DB.prepare(
      `SELECT DISTINCT f.name FROM champ_fights x JOIN champ_fighters f ON f.id = x.challenger_id
        WHERE x.status = 'done' AND x.winner = 'champion' AND f.removed = 0 AND x.reign_id = (SELECT id FROM champ_reigns WHERE ended_at IS NULL) LIMIT 200`).all(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM champ_fights WHERE status = 'done'").first(),
    usedToday(env, visitor),
  ]);
  return json({
    enabled: env.CHAMPION_ENABLED === "true" && !!champ,
    siteKey: env.TURNSTILE_SITE_KEY || "",
    champion: champ && { ...publicFighter(champ), wins: champ.wins },
    wallWins: WALL_WINS,
    wall: wall.results.map((r) => ({ ...publicFighter(r), wins: r.best, reigns: r.reigns })),
    recent: recent.results.map((r) => ({ ...publicFighter(r), wins: r.wins, lostTo: r.lost_to })),
    beaten: lost.results.map((r) => r.name), // lost to this champion already, so no rematch
    fights: total.n,
    limit,
    remaining: Math.max(0, limit - used),
  });
}

// Adds both fighters to each fight row. Fights with a removed fighter are dropped.
async function withFighters(env, rows) {
  const ids = [...new Set(rows.flatMap((x) => [x.champion_id, x.challenger_id]))];
  if (!ids.length) return [];
  const { results } = await env.DB.prepare(`SELECT * FROM champ_fighters WHERE removed = 0 AND id IN (${ids.map(() => "?").join(", ")})`).bind(...ids).all();
  const who = new Map(results.map((f) => [f.id, publicFighter(f)]));
  return rows.filter((x) => who.has(x.champion_id) && who.has(x.challenger_id)).map((x) => ({
    id: x.id, n: x.n, at: x.created_at, status: x.status, champion: who.get(x.champion_id), challenger: who.get(x.challenger_id),
    entrance: x.entrance, winner: x.winner, chance: x.chance, lines: JSON.parse(x.lines || "[]"), script: JSON.parse(x.script || "null"),
  }));
}

// The fight log, newest first, a page at a time.
export async function fights(env, url) {
  const before = Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
  const { results } = await env.DB.prepare(
    `SELECT x.*
       FROM (SELECT ROW_NUMBER() OVER (ORDER BY COALESCE(done_at, created_at), id) AS n, id, created_at, status, champion_id, challenger_id, winner, chance, lines, script FROM champ_fights WHERE status = 'done') x
       JOIN champ_fighters c ON c.id = x.champion_id JOIN champ_fighters f ON f.id = x.challenger_id
      WHERE x.n < ? AND c.removed = 0 AND f.removed = 0 ORDER BY x.n DESC LIMIT ?`).bind(before, LOG_PAGE + 1).all();
  return json({ fights: await withFighters(env, results.slice(0, LOG_PAGE)), more: results.length > LOG_PAGE });
}

// What is happening right now: fights under way, and those finished after "since". Open pages ask every few seconds.
export async function live(env, url) {
  const now = Date.now(), since = Math.max(Number(url.searchParams.get("since")) || now, now - 120_000);
  const [champ, { results }] = await Promise.all([
    currentReign(env),
    env.DB.prepare(
      `SELECT id, created_at, status, champion_id, challenger_id, entrance, winner, chance, lines, script FROM champ_fights
        WHERE created_at > ? AND ((status = 'fighting' AND created_at > ?) OR (status = 'done' AND done_at > ?)) ORDER BY created_at DESC LIMIT 10`)
      .bind(now - (ENTRY_MINUTES + 5) * 60_000, now - 180_000, since).all(),
  ]);
  // A fight under way is against whoever holds the title now.
  const rows = results.map((x) => (x.status === "fighting" ? { ...x, champion_id: champ?.id } : x)).filter((x) => x.champion_id && x.champion_id !== x.challenger_id);
  return json({ now, title: champ ? `${champ.id}:${champ.wins}` : "", fights: await withFighters(env, rows) });
}

const comeback = (name) => {
  const lines = [`${name} is back and has not said where it went.`, `${name} returns. The crowd remembers.`, `${name} walks back in as if nothing happened.`];
  return lines[Math.floor(Math.random() * lines.length)];
};

export async function enter(request, env, { visitor, verifyTurnstile }) {
  if (env.CHAMPION_ENABLED !== "true") return say("paused", "The ring is closed for now. Check back soon.", 503);
  let body;
  try { body = await request.json(); } catch { return say("invalid", "Bad request.", 400); }
  // A past champion can be brought back by its id, with no new screening.
  const back = body?.back
    ? await env.DB.prepare("SELECT * FROM champ_fighters f WHERE id = ? AND EXISTS (SELECT 1 FROM champ_reigns WHERE fighter_id = f.id)").bind(String(body.back)).first()
    : null;
  const input = String(back?.name || body?.name || "").replace(/[<>{}\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
  if (input.length < 2 || input.length > MAX_INPUT) return say("invalid", `Please enter a challenger between 2 and ${MAX_INPUT} characters.`, 400);
  if (!(await verifyTurnstile(body.token))) return say("invalid", "The bot check didn't go through. Please refresh the page and try again.", 403);

  // One statement checks both limits and holds the money, so simultaneous requests can't slip past.
  const id = crypto.randomUUID(), started = Date.now(), day = dayStart(), limit = Number(env.CHAMPION_DAILY_FIGHTS);
  const held = await env.DB.prepare(
    `INSERT INTO champ_fights (id, created_at, visitor, input, status, cost_usd)
     SELECT ?, ?, ?, ?, 'screening', ?
      WHERE (SELECT COUNT(*) FROM champ_fights WHERE visitor = ? AND created_at >= ? AND ${COUNTED}) < ? AND ${SPENT} + ? <= ?`
  ).bind(id, started, visitor, input, TEXT_RESERVE, visitor, day, limit, day, TEXT_RESERVE, dailyBudget(env)).run();
  if (!held.meta.changes) {
    return (await usedToday(env, visitor)) >= limit
      ? say("limit", `That's ${limit} fights for today. Come back tomorrow for more.`, 429)
      : say("budget", "The ring has closed for the day. Please come back tomorrow.", 503);
  }

  try {
    const { result: s, cost } = back ? { result: { allowed: true, name: back.name, entrance: comeback(back.name) }, cost: 0 } : await screenFighter(env, input);
    const done = (cols) => update(env, id, { ...cols, cost_usd: round(cost), ms: Date.now() - started });
    if (!s.allowed) {
      await done({ status: "blocked", category: s.category, reason: s.reason });
      return say("blocked", s.reason);
    }
    // Someone may have entered this fighter before; if so its scores and drawing stand.
    if (!back) await env.DB.prepare(
      `INSERT INTO champ_fighters (id, key, name, look, strength, cunning, chaos, art, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (key) DO UPDATE SET art = COALESCE(art, excluded.art)`
    ).bind(crypto.randomUUID(), keyOf(s.name) || s.name, s.name, s.look, s.strength, s.cunning, s.chaos, s.art && JSON.stringify(s.art), started).run();
    const f = back || (await env.DB.prepare("SELECT * FROM champ_fighters WHERE key = ?").bind(keyOf(s.name) || s.name).first());
    if (f.removed) {
      const message = "That one isn't allowed back in the ring. Try something else.";
      await done({ status: "blocked", category: "other", reason: message, challenger_id: f.id });
      return say("blocked", message);
    }
    const champ = await currentReign(env);
    const lost = champ && (await env.DB.prepare("SELECT 1 FROM champ_fights WHERE reign_id = ? AND challenger_id = ? AND status = 'done' LIMIT 1").bind(champ.reign_id, f.id).first());
    if (!champ || champ.id === f.id || lost) {
      await done({ status: "repeat", challenger_id: f.id });
      if (!champ) return say("paused", "The ring is closed for now. Check back soon.", 503);
      return say("repeat", lost ? `${f.name} already lost to this champion. Send something new.` : `${f.name} already holds the title. Send something to beat it.`);
    }
    await done({ status: "entered", category: "ok", challenger_id: f.id, entrance: s.entrance });
    return json({ status: "entered", fight: id, fighter: publicFighter(f), entrance: s.entrance, look: f.look, drawn: !!f.image_key || !!f.no_drawing });
  } catch (e) {
    console.error("champion enter failed", id, e?.stack || e);
    await update(env, id, { status: "error", note: String(e?.message || e).slice(0, 300) });
    return say("error", "Something went wrong on my end. Please try again in a minute.", 502);
  }
}

export async function fight(request, env, { visitor }) {
  let body;
  try { body = await request.json(); } catch { return say("invalid", "Bad request.", 400); }
  const id = String(body?.fight || ""), started = Date.now();
  const row = await env.DB.prepare("SELECT * FROM champ_fights WHERE id = ? AND visitor = ? AND status = 'entered' AND created_at > ?")
    .bind(id, visitor, started - ENTRY_MINUTES * 60_000).first();
  if (!row) return say("invalid", "That fight has already happened. Send in a new challenger.", 409);
  const foe = await env.DB.prepare("SELECT * FROM champ_fighters WHERE id = ? AND removed = 0").bind(row.challenger_id).first();
  if (!foe) return say("blocked", "That one isn't allowed back in the ring. Try something else.");

  // Claim the fight (so it runs once) and hold the money, with a new drawing if the budget allows one.
  const budget = dailyBudget(env), day = dayStart();
  const claim = async (hold, cap) =>
    (await env.DB.prepare(`UPDATE champ_fights SET status = 'fighting', cost_usd = cost_usd + ? WHERE id = ? AND status = 'entered' AND ${SPENT} + ? <= ?`)
      .bind(hold, id, day, hold, cap).run()).meta.changes === 1;
  const drawing = !foe.image_key && !foe.no_drawing && (await claim(DRAW_RESERVE, budget - TEXT_ONLY_BELOW));
  if (!drawing && !(await claim(TEXT_RESERVE, budget))) return say("budget", "The ring has closed for the day. Please come back tomorrow.", 503);

  let spent = row.cost_usd, note = null, drew = null;
  const finish = (cols) => update(env, id, { ...cols, note, cost_usd: round(spent), ms: (row.ms || 0) + Date.now() - started });

  // A failed drawing never stops the fight: the challenger goes in as its emoji stand-in.
  // A rejected one gets a second try from a safer description, if the budget allows.
  const holdMore = async () =>
    (await env.DB.prepare(`UPDATE champ_fights SET cost_usd = cost_usd + ? WHERE id = ? AND ${SPENT} + ? <= ?`)
      .bind(DRAW_RESERVE, id, day, DRAW_RESERVE, budget - TEXT_ONLY_BELOW).run()).meta.changes === 1;
  const drawFighter = async () => {
    let look = foe.look;
    try {
      for (let attempt = 1; attempt <= 2; attempt++) {
        const d = await draw(env, look);
        spent += d.cost;
        note = [note, d.note].filter(Boolean).join(" Second try: ");
        if (d.b64) {
          // Keep rejected drawings too, for /admin.
          const key = `champion/${id}${attempt > 1 ? "-2" : ""}.${d.type.includes("png") ? "png" : "jpg"}`;
          await env.IMAGES.put(key, Buffer.from(d.b64, "base64"), { httpMetadata: { contentType: d.type } });
          if (d.ok) {
            await env.DB.prepare("UPDATE champ_fighters SET image_key = ?, image_type = ?, look = ? WHERE id = ? AND image_key IS NULL").bind(key, d.type, look, foe.id).run();
            foe.image_key = key;
            foe.look = look;
            drew = "drawn";
            return;
          }
          note += ` Kept at ${key}.`;
        }
        look = d.retry || look;
        if (attempt === 1 && !(await holdMore())) break;
      }
      await env.DB.prepare("UPDATE champ_fighters SET no_drawing = 1 WHERE id = ?").bind(foe.id).run();
      drew = "declined";
    } catch (e) {
      console.error("champion drawing failed", id, e?.stack || e);
      note = `${note ? note + " Then drawing" : "Drawing"} failed: ${String(e?.message || e).slice(0, 200)}`;
      spent += DRAW_RESERVE; // unknown, so count it as if it had been charged
      drew = "failed";
    }
  };
  const call = async (champ) => {
    const r = await referee(env, champ, foe);
    spent += r.cost;
    return r;
  };

  try {
    let champ = await currentReign(env), verdict;
    const drawn = drawing ? drawFighter() : null;
    try {
      verdict = champ && champ.id !== foe.id ? await call(champ) : null;
    } finally {
      await drawn; // settle its cost before anything is saved
    }

    // Save the result. If the title changed hands while this was running, fight the new champion instead.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!champ || champ.id === foe.id) {
        await finish({ status: "repeat" });
        return say("repeat", champ ? `${foe.name} just took the title for someone else. Send something to beat it.` : "The ring is closed for now. Check back soon.");
      }
      const now = Date.now(), won = verdict.winner === "challenger";
      const [saved] = won
        ? await env.DB.batch([
          env.DB.prepare("UPDATE champ_reigns SET ended_at = ?, ended_by = ? WHERE id = ? AND ended_at IS NULL").bind(now, foe.id, champ.reign_id),
          env.DB.prepare("INSERT INTO champ_reigns (fighter_id, started_at, wins) SELECT ?, ?, 1 WHERE NOT EXISTS (SELECT 1 FROM champ_reigns WHERE ended_at IS NULL)").bind(foe.id, now),
        ])
        : [await env.DB.prepare("UPDATE champ_reigns SET wins = wins + 1 WHERE id = ? AND ended_at IS NULL").bind(champ.reign_id).run()];
      if (saved.meta.changes) {
        const count = env.DB.prepare("UPDATE champ_fighters SET edge_sum = edge_sum + ?, edge_n = edge_n + 1 WHERE id = ?");
        await env.DB.batch([count.bind(verdict.edge, champ.id), count.bind(-verdict.edge, foe.id)]);
        await finish({ status: "done", champion_id: champ.id, reign_id: champ.reign_id, winner: verdict.winner, chance: verdict.chance, lines: JSON.stringify(verdict.lines), script: JSON.stringify(verdict.script), done_at: Date.now() });
        return json({
          status: "done", winner: verdict.winner, chance: verdict.chance, lines: verdict.lines, script: verdict.script,
          champion: { ...publicFighter(champ), wins: champ.wins }, challenger: publicFighter(foe),
          made: { way: verdict.way, look: foe.look, drawing: drew || (foe.image_key ? "reused" : foe.no_drawing ? "declined" : "skipped"), cost: round(spent), ms: (row.ms || 0) + Date.now() - started },
        });
      }
      champ = await currentReign(env);
      if (champ && champ.id !== foe.id) verdict = await call(champ);
    }
    throw new Error("The title kept changing hands");
  } catch (e) {
    console.error("champion fight failed", id, e?.stack || e);
    note = `${String(e?.message || e).slice(0, 300)}${note ? ` (${note})` : ""}`;
    await finish({ status: "error" });
    return say("error", "The referee lost track of that one. It doesn't count, so please try again.", 502);
  }
}

export async function image(env, id, { admin = false } = {}) {
  const f = await env.DB.prepare("SELECT image_key, image_type, removed FROM champ_fighters WHERE id = ?").bind(id).first();
  const obj = f?.image_key && (admin || !f.removed) ? await env.IMAGES.get(f.image_key) : null;
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(obj.body, { headers: { "Content-Type": f.image_type || "image/jpeg", "Cache-Control": admin ? "private, no-store" : "public, max-age=3600" } });
}

// ---------- admin ----------

export async function adminList(env) {
  const [fighters, fights, today] = await Promise.all([
    env.DB.prepare(
      `SELECT f.id, f.name, f.strength, f.cunning, f.chaos, f.removed, f.created_at, f.image_key IS NOT NULL AS drawn,
              EXISTS (SELECT 1 FROM champ_reigns r WHERE r.fighter_id = f.id AND r.ended_at IS NULL) AS champion,
              (SELECT COUNT(*) FROM champ_reigns r WHERE r.fighter_id = f.id) AS reigns
         FROM champ_fighters f ORDER BY champion DESC, f.created_at DESC LIMIT 60`).all(),
    env.DB.prepare(
      `SELECT x.id, x.created_at, x.input, x.status, x.category, x.reason, x.winner, x.chance, x.lines, x.note, x.cost_usd, x.ms, c.name AS champion, f.name AS challenger
         FROM champ_fights x LEFT JOIN champ_fighters c ON c.id = x.champion_id LEFT JOIN champ_fighters f ON f.id = x.challenger_id
        ORDER BY x.created_at DESC LIMIT 60`).all(),
    env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(cost_usd), 0) AS spend FROM champ_fights WHERE created_at >= ?").bind(dayStart()).first(),
  ]);
  return json({ fighters: fighters.results, fights: fights.results, today, budget: dailyBudget(env) });
}

// Taking down the reigning champion gives the title back to the most recent champion still standing.
export async function adminSetRemoved(request, env, id) {
  if (!(request.headers.get("Content-Type") || "").includes("application/json")) return json({ error: "JSON only" }, 415);
  const removed = (await request.json()).removed ? 1 : 0;
  const steps = [env.DB.prepare("UPDATE champ_fighters SET removed = ? WHERE id = ?").bind(removed, id)];
  if (removed) steps.push(env.DB.prepare("UPDATE champ_reigns SET ended_at = ? WHERE fighter_id = ? AND ended_at IS NULL").bind(Date.now(), id));
  steps.push(env.DB.prepare(
    `UPDATE champ_reigns SET ended_at = NULL, ended_by = NULL
      WHERE NOT EXISTS (SELECT 1 FROM champ_reigns WHERE ended_at IS NULL)
        AND id = (SELECT r.id FROM champ_reigns r JOIN champ_fighters f ON f.id = r.fighter_id WHERE f.removed = 0 ORDER BY r.ended_at DESC LIMIT 1)`));
  const [res] = await env.DB.batch(steps);
  return json({ ok: res.meta.changes === 1 });
}
