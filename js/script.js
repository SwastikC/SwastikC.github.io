// swastikc.github.io. The page reads fine without this file; it adds the sky chart, read-outs and the Invert button.
import figures from './figures.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
root.classList.add('js');

/* Invert: astronomers flip their images to see faint things */
const button = $('.invert');
const show = on => { root.classList.toggle('inverted', on); button.setAttribute('aria-pressed', on); $('meta[name="theme-color"]').content = on ? '#060708' : '#ffffff'; };
show(root.classList.contains('inverted'));
button.addEventListener('click', () => { const on = !root.classList.contains('inverted'); show(on); try { localStorage.setItem('view', on ? 'inverted' : 'normal'); } catch { /* private window */ } });

/* Mark the section being read in the bar */
const links = new Map($$('.bar nav a[href^="#"]:not(.home)').map(a => [a.hash.slice(1), a]));
const spy = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) links.forEach((a, id) => a.classList.toggle('here', id === e.target.id)); }, { rootMargin: '-20% 0px -75% 0px' });
$$('main > section').forEach(s => spy.observe(s));

/* How far from the star is the pointer, and how long does light take to get there? */
const star = $('.star');
if (star) {
  const ring = $('.read circle', star), out = $('output', star), AU = 1.923; // au per detector pixel at 157 pc
  const move = e => {
    const b = star.getBoundingClientRect(), k = b.width / 141, x = (e.clientX - b.left) / k - 71, y = (e.clientY - b.top) / k - 47, r = Math.hypot(x, y);
    if (r > 74) return leave();
    ring.setAttribute('r', r);
    const au = r * AU, h = au * 499.005 / 3600;
    out.textContent = `${Math.round(au)} au, ${h < 1 ? Math.round(h * 60) + ' light-minutes' : h.toFixed(1) + ' light-hours'}`;
    const left = x > 12; out.style.top = `${(y + 47) * k - 30}px`; out.style.left = left ? 'auto' : `${(x + 71) * k + 12}px`; out.style.right = left ? `${b.width - (x + 71) * k + 12}px` : 'auto';
  };
  const leave = () => { ring.setAttribute('r', 0); out.textContent = ''; };
  star.addEventListener('pointermove', move); star.addEventListener('pointerdown', move); star.addEventListener('pointerleave', leave);
}

/* Charts: redraw at the width they are shown at, so the lettering keeps its size */
const plots = $$('.plot[data-plot]');
let numbers;
const draw = async el => {
  const W = Math.round(el.clientWidth), s = $('svg', el);
  if (!W || (s && Math.abs(s.dataset.w - W) < 6)) return;
  numbers ??= fetch('data/figures.json').then(r => r.json());
  const d = await numbers.catch(() => null);
  if (d) { el.innerHTML = figures[el.dataset.plot](d, W); }
};
const sized = new ResizeObserver(es => es.forEach(e => draw(e.target)));
const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); sized.observe(e.target); } }), { rootMargin: '900px 0px' });
plots.forEach(p => near.observe(p));

for (const p of plots.filter(p => p.dataset.plot === 'hosts')) {
  let tip = null;
  const off = () => { tip?.remove(); tip = null; $$('.on', p).forEach(g => g.classList.remove('on')); };
  const on = e => {
    const b = p.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, d0 = 26;
    for (const g of $$('.pt', p)) { const d = Math.hypot(g.dataset.x - x, g.dataset.y - y); if (d < d0) { d0 = d; best = g; } }
    if (!best) return off();
    if (best.classList.contains('on')) return;
    off(); best.classList.add('on'); tip = document.createElement('div'); tip.className = 'tip'; tip.textContent = best.dataset.tip; p.append(tip);
    const X = +best.dataset.x, w = tip.offsetWidth; tip.style.left = `${Math.max(0, Math.min(b.width - w, X - w / 2))}px`; tip.style.top = `${best.dataset.y - 40}px`;
  };
  p.addEventListener('pointermove', on); p.addEventListener('pointerdown', on); p.addEventListener('pointerleave', off);
}

/* The sky: every star in the observing table that carries data-ra and data-dec (degrees) gets a red circle */
const chart = $('.chart');
if (chart) {
  const el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  // Hammer projection, RA 12h in the middle, east to the left
  const hammer = (ra, dec) => { const l = -(((ra - 180 + 540) % 360) - 180) * Math.PI / 360, p = dec * Math.PI / 180, k = Math.sqrt(1 + Math.cos(p) * Math.cos(l)); return [.5 + Math.cos(p) * Math.sin(l) / k / 2, .5 - Math.sin(p) / k / 2]; };
  const cells = $$('.log [data-ra]').map(c => ({ c, xy: hammer(+c.dataset.ra, +c.dataset.dec), label: c.dataset.label ?? c.textContent.trim() }));
  const plot = () => {
    const W = chart.clientWidth, k = W / 2012, H = 1012 * k; $('svg', chart)?.remove();
    const s = el('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }), boxes = [], r = W < 700 ? 5 : 7; chart.append(s);
    const at = cells.map(t => [(6 + t.xy[0] * 2000) * k, (6 + t.xy[1] * 1000) * k]);
    at.forEach(([x, y]) => boxes.push([x - r, y - r, x + r, y + r]));
    cells.forEach((t, i) => {
      const [x, y] = at[i], R = t.c.dataset.area ? t.c.dataset.area * 5.5 * k : r, g = el('g'), side = t.c.dataset.side || 'r';
      g.append(el('circle', { cx: x, cy: y, r: R, class: t.c.dataset.area ? 'area' : '' }));
      if (t.label) {
        const q = el('text', { y: y + 5 }); q.textContent = t.label; g.append(q); s.append(g); const w = q.getComputedTextLength() || t.label.length * 8;
        const hit = b => boxes.some((o, j) => j !== i && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) || b[0] < 0 || b[2] > W;
        const opts = [side, side === 'r' ? 'l' : 'r'].flatMap(sd => [0, 11, -11].map(dy => [sd, dy]));
        const fit = opts.map(([sd, dy]) => [sd === 'r' ? x + R + 6 : x - R - 6 - w, dy]).find(([lx, dy]) => !hit([lx, y - 9 + dy, lx + w, y + 9 + dy]));
        if (fit) { q.setAttribute('x', fit[0]); q.setAttribute('y', y + 5 + fit[1]); boxes.push([fit[0], y - 9 + fit[1], fit[0] + w, y + 9 + fit[1]]); } else { q.setAttribute('x', Math.min(Math.max(0, x - w / 2), W - w)); q.setAttribute('y', y - R - 8); q.classList.add('later'); }
      }
      s.append(g); t.g = g;
      const lit = on => { g.classList.toggle('on', on); t.c.classList.toggle('on', on); };
      g.onpointerenter = () => lit(true); g.onpointerleave = () => lit(false); t.c.onpointerenter = () => lit(true); t.c.onpointerleave = () => lit(false);
      g.onclick = () => { t.c.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); t.c.classList.add('found'); setTimeout(() => t.c.classList.remove('found'), 4000); };
    });
  };
  let last = 0; new ResizeObserver(() => { if (Math.abs(chart.clientWidth - last) > 4) { last = chart.clientWidth; plot(); } }).observe(chart); document.fonts?.ready.then(plot);
}
