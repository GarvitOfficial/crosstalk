import { probePosition, ALPHABET } from './lib/timing.js';
import { USERS, loginAttempt, REAL_USERS } from './lib/oracle.js';
import { breachProbe, compressedLength, KNOWN_PREFIX, TOKEN, CHARS } from './lib/breach.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- hero trace ---------- */
(() => {
  const c = $('trace');
  const ctx = c.getContext('2d');
  const W = (c.width = 720), H = (c.height = 360);
  const rows = [];
  let t = 0;
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#1c2225';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 45) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 45) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    rows.forEach((row, i) => {
      const y0 = 60 + i * 60;
      ctx.beginPath();
      for (let x = 0; x < W; x++) {
        const phase = x / 46 + t / 22 + i * 1.7;
        const burst = Math.exp(-Math.pow((x - ((t * 2.4 + i * 220) % (W + 240)) + 60) / 90, 2));
        const y = y0 + Math.sin(phase) * 9 + burst * 26 * Math.sin(phase * 2.6);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i === 0 ? '#e8b04b' : i === 1 ? '#5fd2c4' : '#e2708a';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = 'rgba(239,236,228,.45)';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(['login()', 'lookup()', 'gzip()'][i], 14, y0 - 22);
    });
    t += 1;
    if (!reduced) requestAnimationFrame(draw);
  };
  for (let i = 0; i < 3; i++) rows.push(i);
  draw();
})();

/* ---------- chart helper ---------- */
function drawBars(canvas, rows, { label, best, invert = false }) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = (canvas.width = canvas.clientWidth * dpr);
  const H = (canvas.height = 220 * dpr);
  ctx.clearRect(0, 0, W, H);
  if (!rows.length) return;
  const pad = { l: 54 * dpr, r: 12 * dpr, t: 14 * dpr, b: 22 * dpr };
  const values = rows.map((r) => r.value);
  const lo = Math.min(...values), hi = Math.max(...values);
  const span = hi - lo || 1;
  const bw = (W - pad.l - pad.r) / rows.length;
  rows.forEach((r, i) => {
    const norm = (r.value - lo) / span;
    const h = 6 * dpr + norm * (H - pad.t - pad.b - 10 * dpr);
    const x = pad.l + i * bw + bw * 0.16;
    const w = bw * 0.68;
    ctx.fillStyle = r.ch === best ? (invert ? '#5fd2c4' : '#e8b04b') : 'rgba(239,236,228,.16)';
    ctx.fillRect(x, H - pad.b - h, w, h);
    if (r.ch === best) {
      ctx.fillStyle = invert ? '#5fd2c4' : '#e8b04b';
      ctx.fillRect(x, H - pad.b - h - 4 * dpr, w, 2 * dpr);
    }
    if (rows.length <= 40) {
      ctx.save();
      ctx.translate(x + w / 2, H - pad.b + 12 * dpr);
      ctx.fillStyle = r.ch === best ? '#e8b04b' : 'rgba(239,236,228,.5)';
      ctx.font = `${10 * dpr}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(r.ch, 0, 0);
      ctx.restore();
    }
  });
  ctx.fillStyle = 'rgba(239,236,228,.4)';
  ctx.font = `${10 * dpr}px "JetBrains Mono", monospace`;
  ctx.fillText(label(hi), 4 * dpr, pad.t + 8 * dpr);
  ctx.fillText(label(lo), 4 * dpr, H - pad.b);
}

function logLine(list, html, bad = false) {
  const li = document.createElement('li');
  if (bad) li.className = 'bad';
  li.innerHTML = html;
  list.prepend(li);
  while (list.children.length > 40) list.lastChild.remove();
}

/* ---------- lab 01: timing ---------- */
const SECRET = 'kangaroo';
let tBusy = false, tFixed = false;

async function runTiming() {
  if (tBusy) return;
  tBusy = true;
  const btn = $('run-timing');
  btn.disabled = true;
  $('t-log').innerHTML = '';
  $('t-req').textContent = '0';
  let prefix = '', requests = 0;
  for (let pos = 0; pos < SECRET.length; pos++) {
    const r = probePosition({ secret: SECRET, prefix, alphabet: ALPHABET, samples: 24, constantTime: tFixed });
    requests += ALPHABET.length * 24;
    $('t-req').textContent = requests.toLocaleString();
    const rows = r.ranked.map((x) => ({ ch: x.ch, value: x.meanMs }));
    const best = tFixed ? null : r.best;
    drawBars($('t-chart'), [...rows].sort((a, b) => b.value - a.value), { label: (v) => v.toFixed(1) + ' ms', best });
    if (tFixed) {
      logLine($('t-log'), `position ${pos + 1}: no candidate stands out (margin ${r.margin.toFixed(2)} ms, noise ${r.noise.toFixed(2)} ms) — the attack learns nothing`, true);
      $('t-note').textContent = 'Constant-time comparison: every candidate costs the same, so the ranking is pure noise.';
      await wait(420);
      break;
    }
    prefix += r.best;
    $('t-recovered').textContent = prefix.padEnd(SECRET.length, '·');
    logLine($('t-log'), `position ${pos + 1}: slowest candidate <b>${r.best}</b> at ${r.ranked[0].meanMs.toFixed(2)} ms (next ${r.ranked[1].meanMs.toFixed(2)} ms)`);
    await wait(360);
  }
  if (!tFixed) {
    const ok = prefix === SECRET;
    logLine($('t-log'), ok ? `password recovered: <b>${prefix}</b> in ${requests.toLocaleString()} logins` : 'attack failed to converge', !ok);
    $('t-note').textContent = ok
      ? `Recovered the full password in ${requests.toLocaleString()} login attempts. No guessing, just timing.`
      : 'The signal was too weak this run; run it again.';
  }
  btn.disabled = false;
  tBusy = false;
}

function resetTiming() {
  if (tBusy) return;
  $('t-log').innerHTML = '';
  $('t-recovered').textContent = '—';
  $('t-req').textContent = '0';
  $('t-note').textContent = 'Candidate characters at the next position, sorted by mean response time over 24 samples.';
  const ctx = $('t-chart').getContext('2d');
  ctx.clearRect(0, 0, $('t-chart').width, $('t-chart').height);
}

/* ---------- lab 02: oracle ---------- */
let oBusy = false, oFixed = false;

function buildRows() {
  const list = $('o-list');
  list.innerHTML = '';
  USERS.forEach((email, i) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.dataset.i = i;
    row.innerHTML = `<span>${email}</span><span class="tag">—</span>`;
    list.appendChild(row);
  });
}

async function runOracle() {
  if (oBusy) return;
  oBusy = true;
  $('run-oracle').disabled = true;
  $('o-log').innerHTML = '';
  buildRows();
  const rows = [...document.querySelectorAll('#o-list .row')];
  let found = 0, req = 0;
  for (let i = 0; i < USERS.length; i++) {
    const r = loginAttempt(USERS[i], 'guess-one', { leaky: !oFixed });
    req += r.requests;
    const row = rows[i];
    const tag = row.querySelector('.tag');
    if (oFixed) {
      row.classList.add('miss');
      tag.textContent = 'same error';
    } else if (REAL_USERS.has(USERS[i])) {
      row.classList.add('hit');
      tag.textContent = 'exists';
      found++;
    } else {
      row.classList.add('miss');
      tag.textContent = 'absent';
    }
    $('o-tried').textContent = i + 1;
    $('o-found').textContent = found;
    $('o-req').textContent = req;
    await wait(oFixed ? 90 : 150);
  }
  if (oFixed) {
    logLine($('o-log'), 'every address got the identical error — the list tells the attacker nothing', true);
  } else {
    logLine($('o-log'), `<b>${found}</b> of ${USERS.length} addresses are real accounts, learned in ${req} requests`);
  }
  $('run-oracle').disabled = false;
  oBusy = false;
}

function resetOracle() {
  if (oBusy) return;
  buildRows();
  $('o-log').innerHTML = '';
  $('o-tried').textContent = '0';
  $('o-found').textContent = '0';
  $('o-req').textContent = '0';
}

/* ---------- lab 03: compression ---------- */
let bBusy = false, bFixed = false;

async function runBreach() {
  if (bBusy) return;
  bBusy = true;
  $('run-breach').disabled = true;
  $('b-log').innerHTML = '';
  let prefix = KNOWN_PREFIX, requests = 0;
  $('b-token').textContent = prefix.padEnd(TOKEN.length, '·');
  for (let pos = KNOWN_PREFIX.length; pos < TOKEN.length; pos++) {
    let rows, best;
    if (bFixed) {
      // The secret is no longer in the compressed body, so every guess returns
      // the same length and there is nothing to rank.
      rows = CHARS.map((ch) => ({ ch, length: compressedLength('', TOKEN) }));
      best = null;
    } else {
      const r = breachProbe({ secret: TOKEN, prefix });
      rows = r.ranked;
      best = r.best;
    }
    requests += CHARS.length * 8;
    $('b-req').textContent = requests.toLocaleString();
    drawBars($('b-chart'), rows.map((x) => ({ ch: x.ch, value: x.length })).sort((a, b) => a.value - b.value), { label: (v) => v.toFixed(1) + ' B', best, invert: true });
    $('b-bytes').textContent = rows[0].length.toFixed(0) + ' B';
    if (bFixed) {
      logLine($('b-log'), `position ${pos + 1}: every candidate returns the same length — the token is not in the compressed body`, true);
      $('b-note').textContent = 'The secret is outside the compressed body, so the wire length carries no information about it.';
      await wait(420);
      break;
    }
    prefix += best;
    $('b-token').textContent = prefix.padEnd(TOKEN.length, '·');
    logLine($('b-log'), `position ${pos + 1}: <b>${best}</b> — ${rows[0].length.toFixed(1)} B against ${rows[1].length.toFixed(1)} B for the next best`);
    await wait(320);
  }
  if (!bFixed) {
    const ok = prefix === TOKEN;
    logLine($('b-log'), ok ? `token recovered: <b>${prefix}</b> in ${requests.toLocaleString()} responses` : 'attack failed to converge', !ok);
    $('b-note').textContent = ok
      ? `Recovered the full token from wire length alone, in ${requests.toLocaleString()} responses.`
      : 'The margin collapsed this run; run it again.';
  }
  $('run-breach').disabled = false;
  bBusy = false;
}

function resetBreach() {
  if (bBusy) return;
  $('b-log').innerHTML = '';
  $('b-token').textContent = KNOWN_PREFIX.padEnd(TOKEN.length, '·');
  $('b-bytes').textContent = '—';
  $('b-req').textContent = '0';
  $('b-note').textContent = 'Compressed length of the response for each candidate character. Shorter means the guess matched the secret.';
  const c = $('b-chart');
  c.getContext('2d').clearRect(0, 0, c.width, c.height);
}

/* ---------- wiring ---------- */
buildRows();
$('run-timing').addEventListener('click', runTiming);
$('reset-timing').addEventListener('click', resetTiming);
$('run-oracle').addEventListener('click', runOracle);
$('reset-oracle').addEventListener('click', resetOracle);
$('run-breach').addEventListener('click', runBreach);
$('reset-breach').addEventListener('click', resetBreach);

document.querySelectorAll('.fix').forEach((btn) => {
  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') === 'true';
    btn.setAttribute('aria-pressed', String(!on));
    const which = btn.dataset.fix;
    if (which === 'timing') { tFixed = !on; resetTiming(); $('t-note').textContent = tFixed ? 'Fixed: the comparison runs over the whole secret, so every guess costs the same.' : 'Candidate characters at the next position, sorted by mean response time over 24 samples.'; }
    if (which === 'oracle') { oFixed = !on; resetOracle(); }
    if (which === 'breach') { bFixed = !on; resetBreach(); }
  });
});
