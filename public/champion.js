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
let busy = false;    // a fight is under way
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
function caption(text) { $('caption').textContent = text || $('caption').textContent; $('caption').classList.toggle('on', !!text); }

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
let oldest = 0; // number of the oldest fight shown
function logRow(x) {
  const kept = x.winner === 'champion', [won, lost] = kept ? [x.champion, x.challenger] : [x.challenger, x.champion];
  const when = new Date(x.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return el('details', {},
    el('summary', {}, el('span', { textContent: x.n }), el('strong', { textContent: won + (kept ? ' beat ' : ' took the title from ') + mid(lost), className: kept ? '' : 'best' }), el('time', { textContent: when, dateTime: new Date(x.at).toISOString() })),
    ...x.lines.map((l) => el('p', { textContent: l })),
    el('p', { className: 'fine', textContent: 'Odds: ' + x.champion + ' ' + x.chance + '%, ' + x.challenger + ' ' + (100 - x.chance) + '%.' }));
}
async function showLog(older) {
  $('log-more').disabled = true;
  try {
    const r = await (await fetch('/api/champion/fights' + (older ? '?before=' + oldest : ''))).json(), rows = r.fights.map(logRow);
    if (older) $('log').append(...rows); else $('log').replaceChildren(...rows);
    if (r.fights.length) oldest = r.fights.at(-1).n;
    $('log-more').hidden = !r.more; $('log-more').textContent = 'Show earlier fights';
    $('log-note').textContent = rows.length || older ? 'Every fight so far, newest first. Pick one to read how it went.' : 'No fights yet.';
  } catch { $('log-more').hidden = false; $('log-more').textContent = "Couldn't load the fights. Try again"; }
  $('log-more').disabled = false;
}
$('log-more').onclick = () => showLog(!!oldest);
// Loaded when it is about to scroll into view.
let logSeen = false;
new IntersectionObserver((seen, io) => { if (seen.some((e) => e.isIntersecting)) { io.disconnect(); logSeen = true; showLog(); } }, { rootMargin: '400px' }).observe($('log-part'));

async function bringBack(f) {
  if (busy) return;
  if (!$('after').hidden) await reset();
  picked = f; $('foe').value = f.name;
  showFoe(f, 'Back for another try'); ready();
  $('arena').scrollIntoView({ block: 'center' });
  const pic = f.image && (await cutout(f.image));
  if (picked === f && !busy) arena.put('b', f, pic);
}

// ---------- waiting for a challenger ----------
async function refresh() {
  const before = game && game.champion && game.champion.id;
  game = await (await fetch('/api/champion')).json();
  const c = game.champion;
  siteKey = game.siteKey;
  if (!c) { $('champ-name').textContent = 'No champion'; $('remaining').textContent = 'The ring is closed for now. Check back soon.'; $('fight').disabled = true; return; }
  showChampion(c);
  showWall();
  describe($('foe').value.trim());
  if (c.id !== before) arena.put('a', c, c.image && (await cutout(c.image)));
  const skip = [c.name, ...game.beaten].map((n) => n.toLowerCase()), open = IDEAS.filter((n) => !skip.includes(n.toLowerCase()));
  $('picks').replaceChildren(...open.sort(() => Math.random() - 0.5).slice(0, 4).map((n) => el('button', { type: 'button', textContent: n, onclick: () => { $('foe').value = n; preview(); } })));
  $('remaining').textContent = !game.enabled ? 'The ring is closed for now. Check back soon.'
    : game.remaining ? plural(game.remaining, 'fight') + ' left for you today.' : 'No fights left for you today. Come back tomorrow.';
  ready();
  mountTurnstile();
}
const ready = () => { $('fight').disabled = busy || !game || !game.enabled || !game.remaining || $('foe').value.trim().length < 2; };

let typing;
function preview() {
  const name = $('foe').value.trim();
  picked = null; ready();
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
      arena.put('a', r.champion, r.champion.image && (await cutout(r.champion.image)));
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

// Plays the fight, one move per line.
async function perform(r, first) {
  const kept = r.winner === 'champion', level = [100, 100], hurt = (who, to) => { level[who === 'champion' ? 0 : 1] = to; energy(...level); };
  energy(100, 100);
  if (arena.mq.matches || !r.script) { if (first) r.lines.forEach((l) => say(l)); hurt(kept ? 'challenger' : 'champion', 0); arena.set('over', r.winner); return; }
  $('arena').scrollIntoView({ block: 'nearest' });
  const other = (who) => (who === 'champion' ? 'challenger' : 'champion');
  await arena.play(r.script, r.winner, (i) => {
    caption(r.lines[i]);
    if (first) say(r.lines[i]);
    const by = r.script.beats[i].by;
    setTimeout(() => hurt(other(by), i === 0 ? 74 : i === 1 ? 34 : 0), 1150);
  });
  caption('');
}

function finish(r) {
  const kept = r.winner === 'champion', top = kept ? r.champion : r.challenger;
  showChampion(r.champion, kept ? streak(r.champion.wins + 1) : 'Out after ' + plural(r.champion.wins, 'win'));
  showFoe(r.challenger, kept ? 'Defeated' : 'New champion');
  $('calls').append(el('h2', { textContent: (kept ? 'Still champion: ' : 'New champion: ') + top.name }));
  const rows = [
    ['Prompt for the drawing', r.made.look],
    ['Drawing', { drawn: 'Drawn by Gemini and checked by Claude', reused: 'Reused from an earlier fight' }[r.made.drawing] || 'None this time, so it fought as emoji'],
    ['AI cost', '$' + r.made.cost.toFixed(4)], ['AI time', (r.made.ms / 1000).toFixed(1) + ' seconds']];
  $('made-list').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  $('made').hidden = false; $('after').hidden = false; $('replay').hidden = arena.mq.matches || !r.script;
  busy = false;
  $('again').onclick = async () => { await reset(); $('foe').focus({ preventScroll: true }); };
  $('replay').onclick = async () => {
    busy = true; $('again').disabled = $('replay').disabled = true;
    await Promise.all([['a', r.champion], ['b', r.challenger]].map(async ([k, f]) => arena.put(k, f, f.image && (await cutout(f.image)))));
    arena.set('idle'); await wait(1300);
    await perform(r, false);
    busy = false; $('again').disabled = $('replay').disabled = false;
  };
  // Update the wall without touching the ring.
  fetch('/api/champion').then((x) => x.json()).then((g) => { if (g.champion) { game = g; showWall(); } }).catch(() => {});
  if (logSeen) showLog();
}

async function reset() {
  $('after').hidden = true; $('made').hidden = true; $('calls').replaceChildren(); $('pick').hidden = false; $('foe').value = '';
  picked = null; busy = false;
  if (arena.winner === 'challenger') arena.a = arena.cloud(null, -1);
  game = null; // draw whoever holds the title now
  arena.set('idle'); showFoe(null); arena.b = arena.cloud(null, 1);
  await refresh().catch(() => {});
}

$('foe').addEventListener('input', preview);
$('fight-form').addEventListener('submit', start);
$('fight').disabled = true;
showFoe(null);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy && $('after').hidden) refresh().catch(() => {}); });
refresh().catch(() => { $('remaining').textContent = "Couldn't reach the server. Please refresh."; });
// The "?" is first drawn before the web font arrives; redraw it once it has.
document.fonts.ready.then(() => { if (!busy && !$('foe').value) arena.b = arena.cloud(null, 1); });
