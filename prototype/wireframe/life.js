// The life of a plant: picture, rings, and the settings day by day. Used when finishing and in the diary.
// A try is { key, days, r letter or '', live, len days so far, end 'dead' or 'gone', seed }
const tryOf = c => ({ key: c.key, un: c.un, days: c.days, live: c.s !== 'dead', len: c.s === 'dead' ? c.days.length : age(c), full: spec(c.key).days, end: c.s === 'dead' ? 'dead' : '', r: '', seed: c.seed, done: c.s === 'done' });
const len = y => y.live ? y.len : y.days.length;
const cond = (y, x) => { const D = y.days, n = D.length, i = Math.max(0, Math.min(n - 1, x - .5)), a = Math.floor(i), b = Math.min(n - 1, a + 1); return mix(D[a].c, D[b].c, i - a); };
const look = (y, x) => ({ g: Math.max(.04, x / (y.live || y.end ? spec(y.key).days : y.days.length)), dr: Math.max(0, .75 - cond(y, x)) });
const pic = (y, x = len(y)) => picture(y.key, look(y, x));
const dayAt = x => Math.max(0, Math.ceil(x - 1e-6) - 1);

// Rings uneven like a tree. The middle (33) and the outer edge (95) stay free.
const nz = (t, s, k) => .4 * Math.sin(2 * t + s * 1.7 + k) + .3 * Math.sin(3 * t + s * 2.3 + k * 2) + .2 * Math.sin(4 * t + s * 3.1) + .1 * Math.sin(7 * t + s * 4.3 + k);
const rad = (r, t, s) => { const a = 33 + 6 * (1 + nz(t, s, 0)) / 2, b = 95 - 11 * (1 + nz(t, s, .8)) / 2; return a + (b - a) * (r - 33) / 62; };
function arc(r, p, col, w, s) {
  const full = p >= .999, n = Math.max(2, Math.ceil(72 * p)), side = (q, back) => { const o = []; for (let i = 0; i <= n; i++) { const t = 2 * Math.PI * p * (back ? n - i : i) / n, R = rad(q, t, s); o.push(F(96 + R * Math.sin(t)) + ' ' + F(96 - R * Math.cos(t))); } return o.join('L'); };
  return `<path d="M${side(r + w / 2)}${full ? 'ZM' : 'L'}${side(r - w / 2, 1)}Z" fill="${col}"/>`;
}
// small: in a list. playing: while the life plays for the first time, the rings fill one after the other
function rings(y, x, small, playing) {
  const m = dayAt(x) + 1, n = y.days.length, s = 1 + y.seed * 1.9; let o = '';
  const mid = (a, b) => `<text x="96" y="${small ? 84 : 86}" text-anchor="middle" font-size="${small ? 22 : 14}" fill="#5a5a5a">${a}</text><text x="96" y="${small ? 118 : 112}" text-anchor="middle" font-size="${small ? 34 : 26}" font-weight="500" fill="#111">${b}</text>`;
  if (y.live) {
    const fr = x - (m - 1), e = m === 1 ? 1 : cl(fr / .12), mc = m - 1 + e * (2 - e), sp = Math.min(13, 50 / Math.max(1, m - 1));
    for (let i = 0; i < m; i++) { const r = Math.min(89, 89 - sp * (mc - 1 - i)), last = i === m - 1; if (last) o += arc(r, 1, '#e4e4e4', 9, s); o += arc(r, last ? Math.max(.01, fr) : 1, last ? '#111' : '#aaa', 9, s); }
    o += mid('Day', m);
  } else {
    const W = 62 / n;
    y.days.forEach((q, i) => { const r = 33 + W * (i + .5), p = playing ? cl(x - i) : 1; o += arc(r, 1, '#e4e4e4', W - 1.5, s); if (p > 0) o += arc(r, p, playing || small || i === m - 1 ? '#111' : '#aaa', Math.max(small ? 2.5 : 1.2, q.c * (W - 1.5)), s); });
    if (!playing) o += x >= n - .01 && y.r ? `<text x="96" y="${small ? 111 : 108}" text-anchor="middle" font-size="${small ? 44 : 34}" font-weight="500" fill="#111">${y.r}</text>` : mid('Day', m);
  }
  return `<svg viewBox="0 0 192 192" role="img" aria-label="${y.live ? 'Growing, day ' + m : y.r ? `Result ${y.r}, ${n} days` : `Stopped on day ${n}`}">${o}</svg>`;
}

// The settings of one day. Those that were changed open and list their edits.
const ROWS = [['Temperature', 't', v => v + '°'], ['Light', 'l', v => v + ' %'], ['Humidity', 'h', v => v + ' %'], ['Soil', 's', v => SOIL[v]], ['Water', 'w', v => v]];
function dayInfo(e, y, x, stop) {
  const i = dayAt(x), v = y.days[i];
  e.innerHTML = `<div class="dh">Day ${i + 1}</div>` + ROWS.map(([n, k, f]) => {
    const b = stop && v.e[k], t = b ? 'button' : 'div', txt = (k !== 'w' && v.b[k] !== v[k] ? f(v.b[k]) + ' → ' : '') + f(v[k]);
    return `<${t} class="st" ${b ? `data-e="${k}"` : ''}><span>${n}</span><b>${txt}${b ? icon('chevron-right') : ''}</b></${t}>`;
  }).join('');
  many(e, '[data-e]').forEach(b => b.onclick = () => {
    stop(); const k = b.dataset.e, back = () => { dayInfo(e, y, x, stop); one(e, `[data-e="${k}"]`).focus({ preventScroll: true }); };
    e.innerHTML = `<div class="dh">Day ${i + 1}</div><button class="st cl" aria-label="Back to all settings"><b>${icon('chevron-left')}${ROWS.find(r => r[1] === k)[0]}</b></button><div class="ls">${v.e[k].map(([h, w]) => `<div class="st"><span>${h}</span><b>${w}</b></div>`).join('')}</div>`;
    one(e, '.cl').onclick = back; one(e, '.cl').focus({ preventScroll: true });
  });
}
