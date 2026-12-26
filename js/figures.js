// The charts on the page. Each function takes the numbers in data/figures.json and a width in pixels
// and returns an SVG. tools/figures.mjs uses them to write the charts into index.html, and script.js
// uses them again to redraw a chart when it is shown at a different width, so the labels stay readable.

import { light, wavelength, speed, star } from './colour.js';

const f = v => String(Math.round(v * 10) / 10);
const minus = v => String(v).replace('-', '\u2212');
const text = (x, y, s, cls = '', anchor = 'start', extra = '') =>
  `<text x="${f(x)}" y="${f(y)}"${cls ? ` class="${cls}"` : ''}${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}${extra}>${s}</text>`;
const svg = (W, H, body, name) =>
  `<svg viewBox="0 0 ${f(W)} ${f(H)}" width="${f(W)}" height="${f(H)}" data-w="${Math.round(W)}" class="p-${name}" aria-hidden="true">${body}</svg>`;

// A plot box with ticks on the inside of all four sides, as IDL and SuperMongo draw it
function box(x0, y0, x1, y1, xt, yt, xm = [], ym = []) {
  let d = `M${f(x0)} ${f(y0)}H${f(x1)}V${f(y1)}H${f(x0)}Z`;
  for (const [ts, l] of [[xt, 8], [xm, 4]]) for (const x of ts) d += `M${f(x)} ${f(y1)}v-${l}M${f(x)} ${f(y0)}v${l}`;
  for (const [ts, l] of [[yt, 8], [ym, 4]]) for (const y of ts) d += `M${f(x0)} ${f(y)}h${l}M${f(x1)} ${f(y)}h-${l}`;
  return `<path class="ax" d="${d}"/>`;
}
// A left-to-right gradient, in the units of the chart. Stops are [x, colour]
const ramp = (id, stops) => { const a = stops[0][0], b = stops[stops.length - 1][0]; return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(a)}" x2="${f(b)}" y1="0" y2="0">${stops.map(([x, c]) => `<stop offset="${((x - a) / (b - a)).toFixed(3)}" stop-color="${c}"/>`).join('')}</linearGradient>`; };
const range = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(Math.round(v * 1e6) / 1e6); return o; };

// H-alpha profiles of seven stars, stacked, each hiding what is behind it
export function ridge(d, W) {
  const stars = Object.keys(d.halpha), wide = W >= 470, L = wide ? 158 : 0, R = wide ? 58 : 0;
  const unit = wide ? 15 : 12.5, gap = wide ? 41 : 38, top = (12.4 - 1) * unit + 10, H = top + gap * (stars.length - 1) + 58;
  const x = v => L + (v + 400) / 800 * (W - L - R);
  let o = '';
  stars.forEach((s, i) => {
    const y0 = top + i * gap, p = d.halpha[s], line = p.map(([v, q]) => `${f(x(v))} ${f(y0 - (q - 1) * unit)}`).join('L');
    const last = i === stars.length - 1, peak = Math.max(...p.map(q => q[1]));
    o += `<path class="hide" d="M${f(x(p[0][0]))} ${f(y0 + 30)}L${line}L${f(x(p[p.length - 1][0]))} ${f(y0 + 30)}Z"/>`;
    if (!last) o += `<path class="fill" fill="url(#speed)" d="M${f(x(p[0][0]))} ${f(y0)}L${p.map(([v, q]) => `${f(x(v))} ${f(y0 - Math.max(0, q - 1) * unit)}`).join('L')}L${f(x(p[p.length - 1][0]))} ${f(y0)}Z"/>`;
    o += `<path class="ln${last ? ' red' : ''}" d="M${line}"/>`;
    if (wide) o += text(L - 14, y0 + 5, s, last ? 'redt' : '', 'end') + (last ? '' : text(W - R + 12, y0 + 5, '\u00d7' + peak.toFixed(1), 'dim'));
    else o += text(2, y0 - 6, s, 'halo' + (last ? ' redt' : '')) + (last ? '' : text(W - 2, y0 - 6, '\u00d7' + peak.toFixed(1), 'dim halo', 'end'));
  });
  const yb = H - 40, xs = range(-400, 400, 200);
  o += `<path class="ax" d="M${f(x(-400))} ${f(yb)}H${f(x(400))}${xs.map(v => `M${f(x(v))} ${f(yb)}v-7`).join('')}${range(-400, 400, 50).map(v => `M${f(x(v))} ${f(yb)}v-3.5`).join('')}"/>`;
  o += xs.map((v, i) => text(x(v), yb + 17, minus(v), '', wide ? 'middle' : i === 0 ? 'start' : i === xs.length - 1 ? 'end' : 'middle')).join('');
  o += text((x(-400) + x(400)) / 2, yb + 35, wide ? 'speed of the gas along our line of sight (km/s)' : 'speed along our line of sight (km/s)', '', 'middle');
  return svg(W, H, `<defs>${ramp('speed', [-400, -140, -25, 25, 140, 400].map(v => [x(v), speed(v)]))}</defs>${o}`, 'ridge');
}

// The whole optical spectrum of WISPIT 2, cut into as many rows as the width asks for
export function spectrum(d, W, coarse) {
  const rows = W >= 900 ? [[451.5, 870.5]] : W >= 560 ? [[451.5, 672], [650, 870.5]] : [[451.5, 600], [590, 738.5], [722, 870.5]];
  const u = W >= 900 ? 300 : 200, top = 62, h = top + .74 * u, pitch = h + 40, H = rows.length * pitch + 12, small = W < 900, y = (y0, v) => y0 + top + (1.035 - v) * u;
  const marks = [['magnesium', [517.3]], ['sodium', [589.3]], ['hydrogen', [656.28], 'red'], ['lithium', [670.8], '', 1], ['oxygen', [688.5]], ['oxygen, in our own air', [762]], ['calcium', [849.8, 854.2, 866.2]]];
  const seen = new Set();
  let o = '', defs = '';
  rows.forEach(([a, b], r) => {
    const y0 = r * pitch, x = l => (l - a) / (b - a) * W, yb = y0 + h + 4;
    let last = null; const P = d.wispit2.full.filter(p => p[0] >= a && p[0] <= b).filter((p, i, q) => { const keep = !last || i === q.length - 1 || Math.abs(p[1] - last[1]) * u > (coarse ? 1.6 : .4) || x(p[0]) - x(last[0]) > (coarse ? 5 : 1.5); if (keep) last = p; return keep; });
    const line = P.map(([l, v]) => `${f(x(l))} ${f(y(y0, v))}`).join('L'), stops = [a, ...light.map(q => q[0]).filter(l => l > a && l < b), b].map(l => [x(l), wavelength(l)]);
    defs += ramp(`light-${r}`, stops);
    o += `<path class="fill" fill="url(#light-${r})" d="M${f(x(P[0][0]))} ${f(yb)}L${line}L${f(x(P[P.length - 1][0]))} ${f(yb)}Z"/><path class="ln" d="M${line}"/>`;
    for (const [n, ls, c, low] of marks) {
      const m = ls.reduce((s, v) => s + v, 0) / ls.length, half = n.length * 4.6; if (seen.has(n + m) || ls[0] < a + 3 || ls[ls.length - 1] > b - 2) continue; seen.add(n + m);
      const X = x(m), tx = Math.max(half, Math.min(W - half, X)), ty = y0 + (low ? 35 : 14);
      o += `<path class="ln thin${c ? ' red' : ''}" d="${ls.map(l => `M${f(x(l))} ${f(ty + 6)}V${f(y(y0, 1.05))}`).join('')}"/>` + text(tx, ty, n, (c ? 'redt ' : '') + 'halo', 'middle');
    }
    const step10 = range(Math.ceil(a / 10) * 10, b, 10), lab = step10.filter(l => l % (small ? 20 : 50) === 0);
    o += `<path class="ax" d="M0 ${f(yb)}H${f(W)}${step10.map(l => `M${f(x(l))} ${f(yb)}v${lab.includes(l) ? 7 : 4}`).join('')}"/>` + lab.filter(l => x(l) > 12 && x(l) < W - 12).map(l => text(x(l), yb + 22, l, '', 'middle')).join('');
  });
  o += text(W / 2, H - 1, 'wavelength (nm)', '', 'middle');
  return svg(W, H, `<defs>${defs}</defs>${o}`, 'spectrum').replace('<svg ', `<svg data-rows="${rows.map(([a, b], r) => [a, b, f(r * pitch), f(r * pitch + h + 4)].join(' ')).join(';')}" `);
}

// WISPIT 2 up close: the observed spectrum over a model of a bare star
export function line(d, W) {
  const wide = W >= 470, H = Math.min(350, W * .78) + 46, L = wide ? 52 : 44, R = 1, T = 1, B = H - 46, { observed, model } = d.wispit2;
  const x = v => L + (v - 651) / 11 * (W - L - R), y = v => B - (v - .884) / .136 * (B - T), xt = range(652, 660, 2), yt = [.9, .92, .94, .96, .98, 1];
  let o = box(L, T, W - R, B, xt.map(x), yt.map(y), range(651.5, 661.5, .5).map(x), range(.89, 1.01, .01).map(y));
  const gx = range(655.5, 657, .05), at = (P, l) => { const i = P.findIndex(p => p[0] >= l), a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (l - a[0]) / (b[0] - a[0]); };
  o += `<path class="fill" fill="${wavelength(656.28)}" opacity=".2" d="M${gx.map(l => `${f(x(l))} ${f(y(at(observed, l)))}`).join('L')}L${[...gx].reverse().map(l => `${f(x(l))} ${f(y(Math.min(at(observed, l), at(model, l))))}`).join('L')}Z"/>`;
  o += `<path class="ln thin hatch" d="${model.map(([l, , a, b]) => `M${f(x(l))} ${f(y(a))}V${f(y(b))}`).join('')}"/>`;
  o += `<path class="ln dots" d="M${f(x(656.28))} ${T + 30}V${f(B - 10)}"/>` + text(x(656.28), T + 23, 'H\u03b1', '', 'middle');
  o += `<path class="ln" d="M${model.map(([l, m]) => `${f(x(l))} ${f(y(m))}`).join('L')}"/><path class="ln red mid" d="M${observed.map(([l, v]) => `${f(x(l))} ${f(y(v))}`).join('L')}"/>`;
  o += text(x(wide ? 654.35 : 651.3), y(wide ? 1.0065 : 1.009), 'WISPIT 2', 'redt halo') + text(x(655.35), y(.9075), 'a bare star', 'halo', 'end') + text(x(655.35), y(.9075) + 18, 'of its type', 'halo', 'end');
  o += xt.map(v => text(x(v), B + 18, v, '', 'middle')).join('') + yt.map(v => text(L - 8, y(v) + 5, v.toFixed(2), '', 'end')).join('') + text((L + W - R) / 2, B + 37, 'wavelength (nm)', '', 'middle');
  return svg(W, H, o, 'line');
}

// Distances from the star, to scale, with the orbits as quarter circles
export function ruler(d, W) {
  const H = Math.min(250, W * .44) + 44, x0 = 7, k = (W - 22) / 102, y0 = H - 44, top = 6;
  const arc = (r, cls, colour) => { const R = r * k, h = Math.min(R, y0 - top), xe = x0 + Math.sqrt(R * R - h * h); return `<path class="${cls}"${colour ? ` style="stroke:${colour}"` : ''} d="M${f(x0 + R)} ${f(y0)}A${f(R)} ${f(R)} 0 0 0 ${f(xe)} ${f(y0 - h)}"/>`; };
  let o = `<circle class="dot" cx="${x0}" cy="${f(y0)}" r="3.2"/>`;
  const rows = [['Jupiter', 5.2, '#c4742e'], ['Saturn', 9.58, '#d1a02c'], ['Uranus', 19.2, '#2fa9b8'], ['Neptune', 30.05, '#2f5fe0']];
  for (const [, r, c] of rows) o += arc(r, 'ln mid', c);
  o += arc(94, 'ln red thick');
  o += `<path class="ln red planet" d="M${f(x0 + 15 * k)} ${f(y0)}H${f(x0 + 20 * k)}"/>`;
  rows.forEach(([n, r], i) => { const a = (W >= 470 ? [.62, 1.02, 1, 1.02] : [1.15, 1.35, 1.12, 1.02])[i], R = r * k; o += text(x0 + R * Math.cos(a) + 6, y0 - R * Math.sin(a) + (i ? 0 : 4), n, 'halo'); });
  const yl = y0 - (y0 - top) * .55, xl = x0 + Math.sqrt((94 * k) ** 2 - (y0 - yl) ** 2);
  o += text(xl - 12, yl - 4, 'dust belt of', 'redt halo', 'end') + text(xl - 12, yl + 14, 'HD 135344 A', 'redt halo', 'end');
  o += text(x0 + 33 * k, y0 - 14, 'planet, 15 to 20 au', 'redt halo') + `<path class="ln red thin" d="M${f(x0 + 20.6 * k)} ${f(y0 - 8)}L${f(x0 + 24 * k)} ${f(y0 - 19)}H${f(x0 + 32 * k)}"/>`;
  const xs = range(0, 100, 20);
  o += `<path class="ax" d="M${x0} ${f(y0)}H${f(x0 + 102 * k)}${xs.map(v => `M${f(x0 + v * k)} ${f(y0)}v-7`).join('')}${range(0, 100, 5).map(v => `M${f(x0 + v * k)} ${f(y0)}v-3.5`).join('')}"/>`;
  o += xs.map((v, i) => text(x0 + v * k, y0 + 17, v, '', i ? 'middle' : 'start')).join('') + text(x0 + 51 * k, y0 + 36, 'distance from the star (au)', '', 'middle');
  return svg(W, H, o, 'ruler');
}

// Velocity dispersion of the host stars on either side of 23 Jupiter masses
export function step(d, W) {
  const { below, above, at } = d.dr4, H = Math.min(270, W * .5) + 46, L = 46, R = 1, T = 1, B = H - 46;
  const y = v => B - (v - 36) / 26 * (B - T), xb = L + (W - L - R) * .5, yt = [40, 50, 60];
  let o = box(L, T, W - R, B, [xb], yt.map(y), [], range(38, 60, 2).map(y));
  o += yt.map(v => text(L - 8, y(v) + 5, v, '', 'end')).join('');
  o += `<path class="ln dots" d="M${f(xb)} ${T + 36}V${f(B - 10)}"/>`;
  o += `<path class="ln thick giant" d="M${L + 12} ${f(y(below))}H${f(xb)}"/><path class="ln thick dwarf" d="M${f(xb)} ${f(y(above))}H${f(W - R - 12)}"/>`;
  o += text((L + xb) / 2, y(below) - 12, below.toFixed(1) + ' km/s', 'big giant', 'middle') + text((W - R + xb) / 2, y(above) + 28, above.toFixed(1) + ' km/s', 'big dwarf', 'middle');
  o += text(xb, B + 18, at, '', 'middle') + text((L + W - R) / 2, B + 37, W >= 470 ? 'mass of the companion (Jupiter masses)' : 'companion mass (Jupiter masses)', '', 'middle');
  o += text(L + 14, T + 24, 'spread in velocity (km/s)', '');
  return svg(W, H, o, 'step');
}

// Median ages of giant-planet hosts and small-planet hosts, one line per stellar model
export function ages(d, W) {
  const wide = W >= 560, L = wide ? 244 : 1, R = 1, g = wide ? 32 : 46, T = 30, B = T + g * d.ages.length + (wide ? 2 : 8), H = B + 44;
  const x = v => L + (v - 2) / 4 * (W - L - R), xs = range(2, 6, 1);
  let o = box(L, T, W - R, B, xs.slice(1, -1).map(x), [], range(2.25, 5.75, .25).map(x));
  d.ages.forEach(([n, a, b], i) => {
    const y0 = T + g * (i + .5) + (wide ? 1 : 14);
    o += `<path class="ln thin" d="M${f(x(a) + 5)} ${f(y0)}H${f(x(b) - 5)}"/><circle class="dot giant" cx="${f(x(a))}" cy="${f(y0)}" r="5.4"/><circle class="dot small" cx="${f(x(b))}" cy="${f(y0)}" r="5.4"/>`;
    o += wide ? text(L - 12, y0 + 5, n, '', 'end') : text(L + 12, y0 - 12, n, 'halo');
  });
  const [, a0, b0] = d.ages[0];
  o += text(x(a0), T - 10, 'giant planets', 'giant', 'middle') + text(x(b0), T - 10, 'small planets', 'small', 'middle');
  o += xs.map((v, i) => text(x(v), B + 18, v, '', !wide && i === 0 ? 'start' : i === xs.length - 1 ? 'end' : 'middle')).join('') + text((L + W - R) / 2, B + 37, 'median age of the stars (billion years)', '', 'middle');
  return svg(W, H, o, 'ages');
}

// Metallicity of the hosts of directly imaged companions
export function hosts(d, W) {
  const H = Math.min(420, W * .8) + 46, L = 48, R = 1, T = 1, B = H - 46, lx = Math.log(1.6), hx = Math.log(45);
  const x = m => L + (Math.log(m) - lx) / (hx - lx) * (W - L - R), y = v => B - (v + .82) / 1.46 * (B - T);
  const xt = [2, 5, 10, 20, 40], yt = [-.8, -.6, -.4, -.2, 0, .2, .4, .6];
  let o = box(L, T, W - R, B, xt.map(x), yt.map(y), [3, 4, 6, 7, 8, 9, 30].map(x), range(-.75, .6, .05).map(y));
  o += `<path class="ln dots" d="M${L + 10} ${f(y(0))}H${f(W - R - 10)}"/>` + text(W - R - 14, y(0) - 7, 'the Sun', 'dim halo', 'end');
  const lab = W >= 470 ? { 'HR 8799': [0, 24, 'middle'], '51 Eri': [0, 26, 'middle'], 'Fomalhaut': [0, -19, 'middle'], 'β Pic': [-11, 5, 'end'], 'HD 203030': [0, -14, 'middle'], 'HIP 78530': [11, 5], 'CT Cha': [-11, 5, 'end'], 'GJ 504': [-11, 5, 'end'], 'GQ Lup': [11, 5], 'κ And': [-11, 5, 'end'], 'HR 2562': [0, 24, 'middle'], 'Ross 458': [11, 5], 'PDS 70': [-11, 5, 'end'] }
    : { 'HR 8799': [0, 22, 'middle'], '51 Eri': [-6, 24], 'β Pic': [-10, 5, 'end'], 'HD 203030': [0, -12, 'middle'], 'CT Cha': [-10, 5, 'end'] };
  let marks = '', names = '';
  for (const s of d.hosts) {
    if (!s.m.length) continue;
    const [v, up, dn] = s.fe, yy = y(v), xs = s.m.map(p => x(p[0]));
    let g = `<path class="ln thin" d="M${f(xs[0])} ${f(y(v + up))}V${f(y(v - dn))}${xs.length > 1 ? `M${f(Math.min(...xs))} ${f(yy)}H${f(Math.max(...xs))}` : ''}"/>`;
    g += [...new Set(xs.map(f))].map(q => `<circle class="${s.lit ? 'ring' : 'dot'}" style="${s.lit ? 'stroke' : 'fill'}:${star(s.t)}" cx="${q}" cy="${f(yy)}" r="5.6"/>`).join('');
    const ms = [...new Set(s.m.map(p => Math.round(p[0] * 10) / 10))].join(' and ');
    marks += `<g class="pt" data-x="${f(xs[0])}" data-y="${f(yy)}" data-tip="${s.n}: [Fe/H] ${(v > 0 ? '+' : '') + minus(v.toFixed(2))}, ${ms} Jupiter masses, ${Math.round(s.t / 100) * 100} K">${g}</g>`;
    const l = lab[s.n]; if (l) names += text((l[2] === 'end' ? Math.min(...xs) : l[2] === 'middle' ? (Math.min(...xs) + Math.max(...xs)) / 2 : Math.max(...xs)) + l[0], yy + l[1], s.n, 'halo', l[2] || 'start');
  }
  o += names + marks;
  o += xt.map(v => text(x(v), B + 18, v, '', 'middle')).join('') + yt.map(v => text(L - 8, y(v) + 5, v === 0 ? '0' : minus(v.toFixed(1)), '', 'end')).join('');
  o += text((L + W - R) / 2, B + 37, W >= 470 ? 'mass of the companion (Jupiter masses)' : 'companion mass (Jupiter masses)', '', 'middle') + text(L + 14, T + 24, 'heavy elements in the star, [Fe/H]', '');
  return svg(W, H, o, 'hosts');
}

export default { spectrum, ridge, line, ruler, step, ages, hosts };
