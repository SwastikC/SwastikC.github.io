// The star chart: the targets listed in the observing table, and the sky over the telescope at this moment.
const RAD = Math.PI / 180, NS = 'http://www.w3.org/2000/svg';
const sites = {
  Paranal: { lat: -24.6275, lon: -70.4044, zone: 'America/Santiago', what: 'home of the VLT' },
  Hanle: { lat: 32.7794, lon: 78.9642, zone: 'Asia/Kolkata', what: 'home of the Himalayan Chandra Telescope' },
};
// The colour of the sky for each height of the Sun, in degrees: night, twilight, day
const dusk = [[-18, '#0b1033'], [-12, '#171a52'], [-7, '#3b2a78'], [-3, '#7b3f86'], [0, '#b0567a'], [4, '#8a6fae'], [10, '#3f7fc4'], [25, '#2b77c2']];
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
export const skyColour = sun => { let i = 0; while (i < dusk.length - 2 && sun > dusk[i + 1][0]) i++; const [[a, p], [b, q]] = [dusk[i], dusk[i + 1]]; return mix(p, q, Math.max(0, Math.min(1, (sun - a) / (b - a)))); };

const el = (n, a = {}, ...kids) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };

// Hammer projection with RA 12h in the middle and east to the left. Coordinates run from 0 to 1.
const place = (ra, dec) => { const l = -(((ra - 180 + 540) % 360 + 360) % 360 - 180) * RAD / 2, p = dec * RAD, k = Math.sqrt(1 + Math.cos(p) * Math.cos(l)); return [.5 + Math.cos(p) * Math.sin(l) / k / 2, .5 - Math.sin(p) / k / 2]; };
const unplace = (x, y) => { const X = (x - .5) * 4 * Math.SQRT2, Y = (.5 - y) * 2 * Math.SQRT2, q = 1 - X * X / 16 - Y * Y / 4; if (X * X / 8 + Y * Y / 2 >= 1) return null; const z = Math.sqrt(q); return [180 - 2 * Math.atan2(z * X, 2 * (2 * z * z - 1)) / RAD, Math.asin(z * Y) / RAD]; };

// Low-precision positions from the Astronomical Almanac: a hundredth of a degree for the Sun, a third for the Moon
const sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD);
const toEquatorial = (lon, lat, tilt) => [(Math.atan2(cos(tilt) * cos(lat) * sin(lon) - sin(tilt) * sin(lat), cos(lat) * cos(lon)) / RAD + 360) % 360, Math.asin(sin(tilt) * cos(lat) * sin(lon) + cos(tilt) * sin(lat)) / RAD];
export function heavens(ms) {
  const d = ms / 864e5 + 2440587.5 - 2451545, T = d / 36525, g = 357.529 + .98560028 * d, tilt = 23.439 - 3.6e-7 * d;
  const sun = toEquatorial(280.459 + .98564736 * d + 1.915 * sin(g) + .02 * sin(2 * g), 0, tilt);
  const moon = toEquatorial(218.32 + 481267.881 * T + 6.29 * sin(135 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + .66 * sin(235.7 + 890534.22 * T) + .21 * sin(269.9 + 954397.74 * T) - .19 * sin(357.5 + 35999.05 * T) - .11 * sin(186.5 + 966404.03 * T),
    5.13 * sin(93.3 + 483202.02 * T) + .28 * sin(228.2 + 960400.89 * T) - .28 * sin(318.3 + 6003.15 * T) - .17 * sin(217.6 - 407332.21 * T), tilt);
  return { sun, moon, gmst: ((280.46061837 + 360.98564736629 * d) % 360 + 360) % 360 };
}
export const altitude = (ra, dec, lst, lat) => Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(lst - ra)) / RAD;

// The part of the Moon that is in shadow, as an outline of radius R. The lit side faces the Sun; east is to the left.
function moonShadow(sun, moon, R) {
  const lit = (1 - (sin(sun[1]) * sin(moon[1]) + cos(sun[1]) * cos(moon[1]) * cos(sun[0] - moon[0]))) / 2, side = (sun[0] - moon[0] + 360) % 360 < 180 ? 1 : -1, a = [], b = [];
  for (let t = -90; t <= 90; t += 10) { a.push([side * R * cos(t), R * sin(t)]); b.unshift([side * R * (2 * lit - 1) * cos(t), R * sin(t)]); }
  return 'M' + [...a, ...b].map(p => p.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z';
}

export default function sky(chart, line, cells) {
  let site = 'Paranal', width = 0;
  const targets = cells.map(c => ({ c, ra: +c.dataset.ra, dec: +c.dataset.dec, xy: place(+c.dataset.ra, +c.dataset.dec), label: c.dataset.label ?? c.textContent.trim() }));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function draw() {
    const W = chart.clientWidth, k = W / 2012, H = 1012 * k, at = ([x, y]) => [(6 + x * 2000) * k, (6 + y * 1000) * k], here = sites[site];
    const now = heavens(Date.now()), lst = now.gmst + here.lon, up = (ra, dec) => altitude(ra, dec, lst, here.lat);
    const s = el('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }); chart.querySelector('svg')?.remove(); chart.append(s);

    chart.style.setProperty('--sky', skyColour(up(...now.sun)));
    // darken and hatch what is below the horizon, then draw the horizon itself
    let hatch = '';
    for (let c = -H; c < W; c += W < 700 ? 6 : 9) { let from = null; for (let t = 0; t <= H; t += 4) { const p = unplace(((c + t) / k - 6) / 2000, (t / k - 6) / 1000), low = p && up(p[0], p[1]) < 0; if (low && from === null) from = t; if (from !== null && (!low || t + 4 > H)) { if (t - from > 4) hatch += `M${(c + from).toFixed(1)} ${from}L${(c + t - 4).toFixed(1)} ${t - 4}`; from = null; } } }
    let edge = '', last = null;
    for (let az = 0; az <= 360; az += 2) { const dec = Math.asin(cos(here.lat) * cos(az)) / RAD, ha = Math.atan2(-sin(az), -sin(here.lat) * cos(az)) / RAD, [x, y] = at(place(lst - ha + 720, dec)); edge += `${!last || Math.hypot(x - last[0], y - last[1]) > W / 8 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`; last = [x, y]; }
    s.append(el('clipPath', { id: 'sky-edge' }, el('ellipse', { cx: W / 2, cy: H / 2, rx: 1000 * k, ry: 500 * k })), el('path', { class: 'ground', d: hatch, 'clip-path': 'url(#sky-edge)', 'stroke-width': W < 700 ? 4.7 : 6.9 }), el('path', { class: 'below', d: hatch }), el('path', { class: 'horizon', d: edge }));

    const boxes = [], r = W < 700 ? 5 : 7, clash = (b, i) => boxes.some((o, j) => j !== i && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) || b[0] < 0 || b[2] > W;
    targets.forEach(t => { const [x, y] = at(t.xy); boxes.push([x - r, y - r, x + r, y + r]); });
    const bodies = [['Sun', now.sun], ['Moon', now.moon]].map(([name, p]) => { const [x, y] = at(place(...p)), R = W < 700 ? 6 : 9; return { name, x, y, R, i: boxes.push([x - R, y - R, x + R, y + R]) - 1 }; });
    const write = (g, x, y, R, words, side, i) => {
      const q = el('text', { y: y + 5 }, words); g.append(q); s.append(g); const w = q.getComputedTextLength() || words.length * 8;
      const spot = [side, side === 'r' ? 'l' : 'r'].flatMap(d => [0, 11, -11].map(dy => [d === 'r' ? x + R + 6 : x - R - 6 - w, dy])).find(([lx, dy]) => !clash([lx, y - 9 + dy, lx + w, y + 9 + dy], i));
      if (spot) { q.setAttribute('x', spot[0]); q.setAttribute('y', y + 5 + spot[1]); boxes.push([spot[0], y - 9 + spot[1], spot[0] + w, y + 9 + spot[1]]); }
      else { q.setAttribute('x', Math.min(Math.max(0, x - w / 2), W - w)); q.setAttribute('y', y - R - 8); q.classList.add('later'); }
    };
    [...targets.keys()].sort((i, j) => !!targets[j].c.dataset.area - !!targets[i].c.dataset.area).forEach(i => {
      const t = targets[i];
      const [x, y] = at(t.xy), area = t.c.dataset.area, R = area ? area * 5.5 * k : r, g = el('g', {}, el('circle', { cx: x, cy: y, r: R, class: area ? 'area' : '' })); t.up = up(t.ra, t.dec);
      if (t.up > 0 && !area) g.append(el('circle', { cx: x, cy: y, r: 1.6, class: 'lit' }));
      if (t.label) write(g, x, y, R, t.label, t.c.dataset.side || 'r', i); s.append(g);
      const lit = on => { g.classList.toggle('on', on); t.c.classList.toggle('on', on); };
      g.onpointerenter = t.c.onpointerenter = () => lit(true); g.onpointerleave = t.c.onpointerleave = () => lit(false);
      g.onclick = () => { t.c.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); t.c.classList.add('found'); setTimeout(() => t.c.classList.remove('found'), 4000); };
    });
    for (const { name, x, y, R, i } of bodies) {
      const g = el('g', { class: name === 'Moon' ? 'body moon' : 'body' }, el('circle', { cx: x, cy: y, r: R }));
      if (name === 'Moon') g.append(el('path', { class: 'lit', transform: `translate(${x} ${y})`, d: moonShadow(now.sun, now.moon, R) }));
      write(g, x, y, R, name, 'r', i);
    }

    const time = new Intl.DateTimeFormat('en-GB', { timeZone: here.zone, hour: '2-digit', minute: '2-digit' }).format(Date.now()), sun = up(...now.sun), light = sun > -.8 ? 'and the Sun is up' : sun > -18 ? 'in twilight' : 'and dark';
    const high = targets.filter(t => t.label && !t.c.dataset.area && t.up > 20).sort((a, b) => b.up - a.up).slice(0, 4).map(t => t.label.replace(/ /g, '\u00a0')), list = high.length > 1 ? high.slice(0, -1).join(', ') + ' and ' + high.at(-1) : high[0];
    const other = Object.keys(sites).find(n => n !== site), button = Object.assign(document.createElement('button'), { type: 'button', textContent: `Show ${other}` }); button.onclick = () => { site = other; draw(); line.querySelector('button').focus({ preventScroll: true }); };
    line.replaceChildren(`It’s ${time} at ${site}, ${here.what}, ${light}. ${list ? `High in the sky right now: ${list}.` : 'None of these is high in the sky right now.'} The dark part is below the horizon. `, button);
  }
  // nothing is worked out until the chart is about to be seen; after that it keeps time with the sky
  new IntersectionObserver((es, o) => {
    if (!es.some(e => e.isIntersecting)) return;
    o.disconnect(); new ResizeObserver(() => { if (Math.abs(chart.clientWidth - width) > 4) { width = chart.clientWidth; draw(); } }).observe(chart);
    setInterval(() => { const b = chart.getBoundingClientRect(); if (!document.hidden && b.bottom > 0 && b.top < innerHeight && !chart.querySelector('.on')) draw(); }, 60000);
  }, { rootMargin: '500px 0px' }).observe(chart);
}
