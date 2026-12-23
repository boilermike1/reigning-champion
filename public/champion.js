// Reigning Champion: the page flow. arena.js draws; the server (src/champion.js) does the AI work and
// keeps the champion.
import { Arena, cutout, standIn } from './arena.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const streak = (n) => plural(n, 'win') + (n > 1 ? ' in a row' : '');
const mid = (name) => name.replace(/^(A|An|The|Two|Three|Some|Ten) /, (x) => x.toLowerCase()); // "A mop" inside a sentence

const IDEAS = ['Ten thousand bees', 'T. rex on roller skates', 'Octopus with eight swords', 'The Moon', 'The concept of Mondays', 'A shark in a bow tie', 'A tax audit', 'A revolving door', 'A very patient snail', 'A slightly damp sock', 'A haunted vending machine', 'A knight made of cheese', 'A raccoon with a plan', 'A runaway shopping cart', 'An angry thundercloud', 'A cactus that wants a hug'];

const arena = new Arena($('arena'));
arena.set('idle');
const stats = ['Strength', 'Cunning', 'Chaos'].map((label) => {
  const s = { a: el('span'), aw: el('b'), b: el('span'), bw: el('b') };
  $('tape').append(el('div', { className: 'stat' }, s.a, el('i', {}, s.aw), el('em', { textContent: label }), el('i', {}, s.bw), s.b));
  return s;
});

let game = null;     // the latest answer from /api/champion
let busy = false;    // your own fight, or a replay, is under way
let inRing = null;   // id of the fighter drawn on the champion's side
let watching = null; // id of another visitor's fight being shown
let showing = 0;     // goes up whenever something new takes over the arena
let picked = null;   // a past champion chosen from the wall
let siteKey = '', widget = null;
let asking = false;  // the bot check is showing a box to tick

// ---------- who is in the ring ----------
function describe(foe) { // the arena, for screen readers
  const champ = $('champ-name').textContent || 'The champion';
  $('arena').setAttribute('aria-label', foe ? champ + ' against ' + foe : champ + ', waiting for a challenger');
}
function saver(button, f) {
  button.hidden = !f || !f.image;
  button.onclick = () => save(f, button);
}
function showChampion(c, line) {
  $('champ-name').textContent = c.name;
  $('champ-line').textContent = line || (c.wins ? streak(c.wins) : 'Waiting for its first challenger');
  stats.forEach((s, i) => { s.a.textContent = c.stats[i]; s.aw.style.width = c.stats[i] + '%'; });
  saver($('champ-save'), c);
}
function showFoe(f, line) {
  $('foe-name').textContent = f ? f.name : 'Your challenger';
  $('foe-line').textContent = line || (f ? 'Challenger' : 'Type a name below');
  stats.forEach((s, i) => { const v = f && f.stats ? f.stats[i] : 0; s.b.textContent = v || '?'; s.bw.style.width = v + '%'; });
  saver($('foe-save'), f);
  describe(f && f.name);
}
const energy = (a, b) => { $('champ-energy').style.width = a + '%'; $('foe-energy').style.width = b + '%'; };
const say = (text, className) => $('calls').append(el('p', { textContent: text, className: className || '' }));
function working(text) { $('wait').hidden = !text; $('wait').textContent = text || ''; }
function caption(text) { $('caption').textContent = text || $('caption').textContent; $('caption').classList.toggle('on', !!text); document.body.classList.toggle('captioned', !!text); }

// Saves a fighter as a PNG with a transparent background.
async function save(f, button) {
  const label = button.textContent;
  button.textContent = 'Saving'; button.disabled = true;
  try {
    const pic = await cutout(f.image, 1024), blob = pic && (await new Promise((r) => pic.toBlob(r, 'image/png')));
    if (!blob) throw new Error('no drawing');
    const url = URL.createObjectURL(blob), a = el('a', { href: url, download: f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    button.textContent = label;
  } catch { button.textContent = "Couldn't save it. Try again"; }
  button.disabled = false;
}

// ---------- the wall ----------
const pics = new IntersectionObserver((seen) => seen.forEach(async (e) => {
  if (!e.isIntersecting) return;
  pics.unobserve(e.target);
  const pic = await cutout(e.target.dataset.src);
  if (pic) e.target.getContext('2d').drawImage(pic, 0, 0, 480, 480);
}), { rootMargin: '300px' });

function plate(f, line, lineClass) {
  const pic = f.image ? el('canvas', { width: 480, height: 480 }) : standIn(f, 480); // emoji when there is no drawing
  if (f.image) { pic.dataset.src = f.image; pics.observe(pic); }
  const isChamp = f.id === game.champion.id, lost = game.beaten.includes(f.name);
  const back = el('button', { type: 'button', textContent: isChamp ? 'Champion now' : lost ? 'Lost to this champion' : 'Bring it back', disabled: isChamp || lost, onclick: () => bringBack(f) });
  const keep = f.image && el('button', { type: 'button', textContent: 'Save drawing', onclick: () => save(f, keep) });
  return el('div', {}, pic, el('strong', { textContent: f.name }), el('span', { className: lineClass || '', textContent: line }), el('div', { className: 'acts' }, back, keep));
}
function showWall() {
  const n = game.wallWins, c = game.champion, left = n - c.wins;
  $('wall-note').textContent = `Win ${n} in a row and a fighter stays up here for good.` +
    (game.wall.length ? '' : ' Nobody has done it yet.') +
    (game.wall.some((f) => f.id === c.id) ? '' : left > 0 ? ` ${c.name} needs ${left} more.` : ` ${c.name} has earned a place, and goes up when it loses.`);
  $('wall').replaceChildren(...game.wall.map((f) => plate(f, streak(f.wins) + (f.reigns > 1 ? ', champion ' + (f.reigns === 2 ? 'twice' : f.reigns + ' times') : ''), 'best')));
  $('recent-part').hidden = !game.recent.length;
  $('recent').replaceChildren(...game.recent.map((f) => plate(f, (f.wins ? plural(f.wins, 'win') : 'No wins') + (f.lostTo ? ', lost to ' + mid(f.lostTo) : ''))));
}

// ---------- the fight log ----------
let oldest = 0, newest = 0; // numbers of the fights shown
function logRow(x) {
  const kept = x.winner === 'champion', a = x.champion.name, b = x.challenger.name, [won, lost] = kept ? [a, b] : [b, a];
  const when = new Date(x.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return el('details', {},
    el('summary', {}, el('span', { textContent: x.n }), el('strong', { textContent: won + (kept ? ' beat ' : ' took the title from ') + mid(lost), className: kept ? '' : 'best' }), el('time', { textContent: when, dateTime: new Date(x.at).toISOString() })),
    ...x.lines.map((l) => el('p', { textContent: l })),
    el('p', { className: 'fine', textContent: 'Odds: ' + a + ' ' + x.chance + '%, ' + b + ' ' + (100 - x.chance) + '%.' }),
    el('button', { type: 'button', className: 'watch', textContent: 'Watch this fight', disabled: busy, onclick: () => replay(x) }));
}
async function showLog(older) {
  $('log-more').disabled = true;
  try {
    const r = await (await fetch('/api/champion/fights' + (older ? '?before=' + oldest : ''))).json(), rows = r.fights.map(logRow);
    if (older) $('log').append(...rows); else $('log').replaceChildren(...rows);
    if (r.fights.length) { oldest = r.fights.at(-1).n; if (!older) newest = r.fights[0].n; }
    $('log-more').hidden = !r.more; $('log-more').textContent = 'Show earlier fights';
    $('log-note').textContent = rows.length || older ? 'Every fight so far, newest first. Pick one to read how it went or watch it again.' : 'No fights yet.';
  } catch { $('log-more').hidden = false; $('log-more').textContent = "Couldn't load the fights. Try again"; }
  $('log-more').disabled = false;
}
$('log-more').onclick = () => showLog(!!oldest);
// Adds new fights on top, leaving anything you have opened as it is.
async function updateLog() {
  if (!logSeen) return;
  try {
    const { fights } = await (await fetch('/api/champion/fights')).json(), fresh = fights.filter((x) => x.n > newest);
    if (!fresh.length) return;
    if (!newest || fresh.length === fights.length && fights.at(-1).n > newest + 1) return showLog();
    newest = fresh[0].n; $('log').prepend(...fresh.map(logRow));
  } catch { /* the next fight will bring it up to date */ }
}
// Loaded when it is about to scroll into view.
let logSeen = false;
new IntersectionObserver((seen, io) => { if (seen.some((e) => e.isIntersecting)) { io.disconnect(); logSeen = true; showLog(); } }, { rootMargin: '400px' }).observe($('log-part'));

async function bringBack(f) {
  if (busy) return;
  leave();
  if (!$('after').hidden) await reset();
  picked = f; $('foe').value = f.name;
  showFoe(f, 'Back for another try'); ready();
  $('arena').scrollIntoView({ block: 'center' });
  const pic = f.image && (await cutout(f.image));
  if (picked === f && !busy) arena.put('b', f, pic);
}

// ---------- waiting for a challenger ----------
async function putChampion(c) {
  inRing = c.id;
  const pic = c.image && (await cutout(c.image));
  if (inRing === c.id) arena.put('a', c, pic);
}
async function refresh() {
  game = await (await fetch('/api/champion')).json();
  const c = game.champion;
  siteKey = game.siteKey;
  if (!c) { $('champ-name').textContent = 'No champion'; $('remaining').textContent = 'The ring is closed for now. Check back soon.'; $('fight').disabled = true; return; }
  showChampion(c);
  showWall();
  describe($('foe').value.trim());
  if (c.id !== inRing) await putChampion(c);
  const skip = [c.name, ...game.beaten].map((n) => n.toLowerCase()), open = IDEAS.filter((n) => !skip.includes(n.toLowerCase()));
  $('picks').replaceChildren(...open.sort(() => Math.random() - 0.5).slice(0, 4).map((n) => el('button', { type: 'button', textContent: n, onclick: () => { $('foe').value = n; preview(); } })));
  $('remaining').textContent = !game.enabled ? 'The ring is closed for now. Check back soon.'
    : game.remaining ? plural(game.remaining, 'fight') + ' left for you today.' : 'No fights left for you today. Come back tomorrow.';
  ready();
  mountTurnstile();
}
const ready = () => { document.querySelectorAll('#log .watch').forEach((b) => { b.disabled = busy; }); $('fight').disabled = busy || !game || !game.enabled || !game.remaining || $('foe').value.trim().length < 2; };

let typing;
function preview() {
  const name = $('foe').value.trim();
  leave(); picked = null; ready();
  clearTimeout(typing);
  typing = setTimeout(() => { if (!busy) { const f = name ? { name } : null; showFoe(f); arena.put('b', f); } }, 120);
}

// ---------- bot check ----------
window.onTurnstileLoad = () => mountTurnstile();
function mountTurnstile() {
  if (!siteKey || !window.turnstile || widget !== null) return;
  try {
    widget = turnstile.render('#turnstile', { sitekey: siteKey, appearance: 'interaction-only', action: 'champion',
      'before-interactive-callback': () => { asking = true; }, 'after-interactive-callback': () => { asking = false; } });
  } catch (e) { console.error('Turnstile failed to load', e); }
}
async function token() {
  // Usually silent. If it shows a box to tick, say so and allow a minute.
  for (const start = Date.now(); Date.now() - start < (asking ? 60000 : 15000); await wait(250)) {
    if (asking) working('Please tick the box above to show you are human');
    const t = widget !== null && turnstile.getResponse(widget);
    if (t) return t;
  }
  return '';
}

// ---------- the fight ----------
const post = async (path, body) => (await fetch('/api/champion/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();

// The wait for a drawing: a bar that keeps moving, and what Gemini was asked to draw.
let bar;
function making(look) {
  clearInterval(bar);
  $('making').hidden = !look;
  if (!look) return;
  $('making-look').textContent = look;
  const start = Date.now();
  bar = setInterval(() => { if (Date.now() - start > 35000) working('Still drawing. Some fighters take a second try'); $('making-bar').style.width = 96 * (1 - Math.exp(-(Date.now() - start) / 11000)) + '%'; }, 100);
}

async function start(e) {
  e.preventDefault();
  const typed = $('foe').value.trim(), back = picked;
  if (busy || typed.length < 2) return;
  busy = true; ready(); clearTimeout(typing);
  await leave(); note('');
  $('calls').replaceChildren(); $('made').hidden = true;
  if (!back) { showFoe({ name: typed }); arena.put('b', { name: typed }); arena.pending(true); }
  working(back ? 'Letting it back in' : 'Claude is checking your challenger');
  const stop = (message) => {
    working(''); making(''); say(message || 'Something went wrong. Please try again.', 'stop');
    $('pick').hidden = false; busy = false; arena.pending(false); arena.set('idle');
    refresh().catch(() => {});
  };
  try {
    const pass = await token();
    if (!pass) return stop('The bot check above needs an answer first. Then press Fight again.');
    working(back ? 'Letting it back in' : 'Claude is checking your challenger');
    const entry = await post('enter', back ? { back: back.id, token: pass } : { name: typed, token: pass });
    if (widget !== null) turnstile.reset(widget);
    if (entry.status !== 'entered') return stop(entry.message);
    seen.add(entry.fight);
    $('pick').hidden = true;
    const foe = entry.fighter;
    showFoe(foe);
    say(entry.entrance);
    if (foe.image) { if (!back) cutout(foe.image).then((pic) => { if (pic) { arena.pending(false); arena.put('b', foe, pic); } }); }
    else { arena.put('b', foe); arena.pending(!entry.drawn); } // now with the emoji Claude picked
    working(entry.drawn ? 'Claude is setting the odds' : 'Gemini is drawing it. This can take 30 seconds');
    if (!entry.drawn) making(entry.look);

    const r = await post('fight', { fight: entry.fight });
    if (r.status !== 'done') return stop(r.message);
    if (r.champion.id !== game.champion.id) { // someone else's fight finished first
      await putChampion(r.champion);
      say('The title changed hands while you waited. ' + r.champion.name + ' is the champion now.');
    }
    const calm = arena.mq.matches ? 0 : 1, pic = r.challenger.image && !foe.image ? await cutout(r.challenger.image) : null;
    working(''); making(''); arena.pending(false);
    showChampion(r.champion);
    showFoe(r.challenger);
    if (pic) { arena.put('b', r.challenger, pic); await wait(2200 * calm); }
    say('Odds: ' + r.champion.name + ' ' + r.chance + '%, ' + r.challenger.name + ' ' + (100 - r.chance) + '%.', 'odds');
    await wait(1500 * calm);
    await perform(r, true);
    finish(r);
  } catch (err) {
    console.error(err);
    stop("Couldn't reach the server. Please try again.");
  }
}

// Plays the fight, one move per line. first: also list the lines under the ring. quiet: someone else's
// fight, so leave the rest of the page where it is. Returns false if it was cut short.
async function perform(r, first, quiet) {
  const turn = showing, kept = r.winner === 'champion', level = [100, 100], hurt = (who, to) => { if (turn !== showing) return; level[who === 'champion' ? 0 : 1] = to; energy(...level); };
  energy(100, 100);
  if (arena.mq.matches || !r.script) {
    if (first) r.lines.forEach((l) => say(l));
    if (quiet) for (const l of r.lines) { caption(l); await wait(2600); if (turn !== showing) return false; }
    caption(''); hurt(kept ? 'challenger' : 'champion', 0); arena.set('over', r.winner);
    return true;
  }
  if (!quiet) $('arena').scrollIntoView({ block: 'nearest' });
  const other = (who) => (who === 'champion' ? 'challenger' : 'champion');
  const whole = await arena.play(r.script, r.winner, (i) => {
    caption(r.lines[i]);
    if (first) say(r.lines[i]);
    const by = r.script.beats[i].by;
    setTimeout(() => hurt(other(by), i === 0 ? 74 : i === 1 ? 34 : 0), 1150);
  });
  if (whole) caption('');
  return whole;
}

// The end of a fight: the result, and buttons to watch it again or go back to the ring.
function result(r, champLine) {
  const kept = r.winner === 'champion', top = kept ? r.champion : r.challenger;
  showChampion(r.champion, champLine);
  showFoe(r.challenger, kept ? 'Defeated' : 'New champion');
  $('calls').append(el('h2', { textContent: (kept ? 'Still champion: ' : 'New champion: ') + top.name }));
  $('after').hidden = false; $('replay').hidden = arena.mq.matches || !r.script;
  busy = false; ready();
  $('again').onclick = async () => { await reset(); $('foe').focus({ preventScroll: true }); };
  $('replay').onclick = async () => {
    busy = true; ready(); note(''); $('again').disabled = $('replay').disabled = true;
    await enterRing(r);
    arena.set('idle'); await wait(1300);
    await perform(r, false);
    busy = false; ready(); $('again').disabled = $('replay').disabled = false;
  };
}
const enterRing = (r) => Promise.all([putChampion(r.champion), (async () => arena.put('b', r.challenger, r.challenger.image && (await cutout(r.challenger.image))))()]);

function finish(r) {
  result(r, r.winner === 'champion' ? streak(r.champion.wins + 1) : 'Out after ' + plural(r.champion.wins, 'win'));
  const rows = [
    ...(r.made.way ? [["Champion's best answer", r.made.way.champion], ["Challenger's best answer", r.made.way.challenger]] : []),
    ['Prompt for the drawing', r.made.look],
    ['Drawing', { drawn: 'Drawn by Gemini and checked by Claude', reused: 'Reused from an earlier fight' }[r.made.drawing] || 'None this time, so it fought as emoji'],
    ['AI cost', '$' + r.made.cost.toFixed(4)], ['AI time', (r.made.ms / 1000).toFixed(1) + ' seconds']];
  $('made-list').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  $('made').hidden = false;
  // Update the wall without touching the ring.
  fetch('/api/champion').then((x) => x.json()).then((g) => { if (g.champion) { game = g; showWall(); } }).catch(() => {});
  updateLog();
}

// ---------- replays ----------
async function replay(r) {
  if (busy) return;
  busy = true; ready(); await leave(); note('');
  $('after').hidden = true; $('made').hidden = true; $('pick').hidden = true; $('calls').replaceChildren();
  $('arena').scrollIntoView({ block: 'center' });
  arena.set('idle');
  showChampion(r.champion, 'Champion at the time'); showFoe(r.challenger);
  await enterRing(r);
  say('Fight ' + r.n + '. Odds: ' + r.champion.name + ' ' + r.chance + '%, ' + r.challenger.name + ' ' + (100 - r.chance) + '%.', 'odds');
  await wait(arena.mq.matches ? 0 : 1600);
  await perform(r, true);
  result(r, r.winner === 'champion' ? 'Held the title' : 'Lost the title');
}

// ---------- watching other visitors ----------
// The page asks what is happening every few seconds. If you aren't doing anything, someone else's fight
// plays in the ring; if you are, a line above the form offers it.
const live = new Map(), seen = new Set(); // other visitors' fights by id; ids already shown or not wanted
let since = 0, lastFight = 0, lastTouch = Date.now(), timer;
const free = () => !busy && !watching && $('after').hidden && !$('foe').value.trim();
function note(text, fight) {
  if ($('live').textContent !== (text || '')) $('live').textContent = text || '';
  $('live-watch').hidden = !fight; $('live-watch').onclick = () => watch(fight);
}
async function poll() {
  clearTimeout(timer);
  if (document.hidden || Date.now() - lastTouch > 30 * 60000) { since = 0; return; } // picks up again when you come back
  try {
    const r = await (await fetch('/api/champion/live' + (since ? '?since=' + since : ''))).json(), now = new Map(r.fights.map((f) => [f.id, f]));
    since = r.now - 10000; // overlap, so a result saved during the last check isn't missed
    for (const [id, f] of live) if (f.status === 'fighting' && !now.has(id)) live.delete(id); // called off
    for (const [id, f] of now) if (!seen.has(id)) { live.set(id, { ...f, got: Date.now() }); lastFight = Date.now(); }
    offer();
    // The title moved on without a fight to show for it.
    if (r.title !== game.champion.id + ':' + game.champion.wins && !live.size && !busy && !watching && $('after').hidden) refresh().then(updateLog).catch(() => {});
  } catch { /* try again next time */ }
  clearTimeout(timer);
  timer = setTimeout(poll, Date.now() - lastFight < 120000 ? 3000 : 7000);
}
function offer() {
  for (const [id, f] of live) if (seen.has(id) || Date.now() - f.got > 90000 && f.status === 'done') live.delete(id);
  if (busy || watching) return;
  const next = [...live.values()].sort((a, b) => b.at - a.at)[0];
  if (!next) return note('');
  if (free()) return watch(next);
  note(next.status === 'done' ? next.challenger.name + ' just fought ' + mid(next.champion.name) + '.' : 'Another visitor sent in ' + mid(next.challenger.name) + '.', next);
}
async function watch(f) {
  if (busy || watching) return;
  const turn = ++showing, start = Date.now(), here = () => turn === showing;
  let drawn; // whether the challenger's drawing is up
  watching = f.id;
  if (!$('after').hidden) { $('foe').value = ''; picked = null; } // your last fight is over
  $('after').hidden = true; $('made').hidden = true; $('pick').hidden = false; $('calls').replaceChildren();
  arena.set('idle');
  const names = () => f.challenger.name + ' against ' + mid(f.champion.name);
  note('Live from another visitor: ' + names());
  showChampion(f.champion, 'Champion'); showFoe(f.challenger, 'Sent in by another visitor');
  if (f.champion.id !== inRing) putChampion(f.champion);
  if (f.status === 'fighting') {
    const pic = f.challenger.image && (await cutout(f.challenger.image));
    if (!here()) return;
    arena.put('b', f.challenger, pic); drawn = !!pic;
    arena.pending(!f.challenger.image);
    if (f.entrance) caption(f.entrance);
    while (f && f.status === 'fighting' && Date.now() - start < 120000) { await wait(250); if (!here()) return; f = live.get(f.id); }
  }
  seen.add(watching);
  if (f && f.status === 'done') {
    caption(''); live.delete(f.id);
    if (f.champion.id !== inRing) showChampion(f.champion, 'Champion');
    showFoe(f.challenger, 'Sent in by another visitor');
    note('Live from another visitor: ' + names());
    const pic = !drawn && f.challenger.image && (await cutout(f.challenger.image));
    if (f.champion.id !== inRing) await putChampion(f.champion);
    if (!here()) return;
    if (!drawn) arena.put('b', f.challenger, pic);
    arena.pending(false);
    await wait(arena.mq.matches ? 0 : 2200);
    if (!here() || !(await perform(f, false, true)) || !here()) return;
    const kept = f.winner === 'champion';
    note((kept ? 'Still champion: ' : 'New champion: ') + (kept ? f.champion : f.challenger).name);
    showFoe(f.challenger, kept ? 'Defeated' : 'New champion');
    await wait(4000);
  } else { caption(''); note('That fight was called off.'); await wait(2500); }
  if (!here()) return;
  const back = picked;
  await leave(); updateLog();
  if (busy || watching) return;
  if (back) bringBack(back); else if ($('foe').value.trim()) preview();
  offer();
}
// Stops showing someone else's fight and puts the ring back.
function leave() {
  if (!watching) return;
  seen.add(watching); watching = null; showing++;
  caption(''); note(''); arena.pending(false);
  if (arena.winner === 'challenger') arena.a = arena.cloud(null, -1);
  arena.set('idle'); inRing = null; showFoe(null); arena.b = arena.cloud(null, 1);
  return refresh().catch(() => {});
}
for (const e of ['pointermove', 'pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { const away = Date.now() - lastTouch > 30 * 60000; lastTouch = Date.now(); if (away) poll(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastTouch = Date.now(); poll(); } });

async function reset() {
  $('after').hidden = true; $('made').hidden = true; $('calls').replaceChildren(); $('pick').hidden = false; $('foe').value = '';
  picked = null; busy = false;
  if (arena.winner === 'challenger') arena.a = arena.cloud(null, -1);
  inRing = null; // draw whoever holds the title now
  arena.set('idle'); showFoe(null); arena.b = arena.cloud(null, 1);
  await refresh().catch(() => {});
}

$('foe').addEventListener('input', preview);
$('fight-form').addEventListener('submit', start);
$('fight').disabled = true;
showFoe(null);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy && !watching && $('after').hidden) refresh().catch(() => {}); });
refresh().then(poll).catch(() => { $('remaining').textContent = "Couldn't reach the server. Please refresh."; });
// The "?" is first drawn before the web font arrives; redraw it once it has.
document.fonts.ready.then(() => { if (!busy && !watching && !$('foe').value) arena.b = arena.cloud(null, 1); });
