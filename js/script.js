// swastikc.github.io. The page reads fine without this file; it adds the sky chart, read-outs and the Invert button.
import figures from './figures.js';
import sky from './sky.js';
import { angle } from './colour.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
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
  const ring = $('.read .ring', star), out = $('output', star), AU = 1.923; // au per detector pixel at 157 pc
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

/* The polariser: the lobes are the measured Q and U of LkCa 15, combined for the angle you choose. Their colours are the two directions being compared */
const turn = $('.turn');
if (turn) {
  const slider = $('input', turn), needle = $('.needle', turn), N = 218, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const strength = Float32Array.from({ length: 1024 }, (_, i) => Math.min(1, Math.max(0, (Math.abs((i - 512) / 512) ** .5 - .13) / .87))), colours = new Uint32Array(1024), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  let q, u, ctx, picture, timer;
  const show = deg => {
    slider.value = deg; needle.setAttribute('transform', `rotate(${-deg} 54.5 54.5)`); turn.style.setProperty('--turn', angle(deg)); if (!ctx) return;
    const along = rgb(angle(deg)), across = rgb(angle(deg + 90)); for (let i = 0; i < 1024; i++) { const [r, g, b] = i > 512 ? along : across, k = strength[i], on = (v, dark) => Math.round(255 - (255 - v * k) * (1 - dark / 255)); colours[i] = 255 << 24 | on(b, 15) << 16 | on(g, 9) << 8 | on(r, 7); }
    const c = Math.cos(deg * Math.PI / 90), s = Math.sin(deg * Math.PI / 90), out = new Uint32Array(picture.data.buffer);
    for (let i = 0; i < out.length; i++) out[i] = colours[Math.max(0, Math.min(1023, 512 + (q[i] * c + u[i] * s) * 170 | 0))];
    ctx.putImageData(picture, 0, 0);
  };
  const load = async () => {
    const img = new Image(); img.src = 'images/research/lkca15-qu.webp'; await img.decode();
    const cv = document.createElement('canvas'); cv.width = cv.height = N; cv.setAttribute('aria-hidden', 'true'); ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, N, N).data, value = b => { const v = (b - 128) / 127; return Math.sign(v) * v * v * 3.4; }; // stored on a square-root scale
    q = new Float32Array(N * N); u = new Float32Array(N * N); for (let i = 0; i < q.length; i++) { q[i] = value(d[4 * i]); u[i] = value(d[4 * i + 1]); }
    picture = ctx.createImageData(N, N); $('img', turn).after(cv); turn.classList.add('on'); show(0);
    if (!calm) { let deg = 0; timer = setInterval(() => { deg += 1.5; show(deg % 180); if (deg >= 180) clearInterval(timer); }, 33); } // one slow turn, to show that it turns
  };
  const byHand = deg => { clearInterval(timer); show(deg); };
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); load().catch(() => {}); } }, { threshold: .45 }).observe(turn);
  const point = e => { if (e.target === slider) return; const b = turn.getBoundingClientRect(), a = Math.atan2(b.left + b.width / 2 - e.clientX, b.top + b.height / 2 - e.clientY) * 180 / Math.PI; byHand(Math.round((a + 360) % 180)); };
  turn.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) point(e); }); turn.addEventListener('pointerdown', point);
  slider.addEventListener('input', () => byHand(+slider.value));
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

/* Read off the wavelength under the pointer */
for (const p of plots.filter(p => p.dataset.plot === 'spectrum')) {
  const off = () => $$('.cursor, .reading', p).forEach(e => e.remove());
  const on = e => {
    off(); const s = $('svg', p), b = s.getBoundingClientRect(), k = s.viewBox.baseVal.width / b.width, x = (e.clientX - b.left) * k, y = (e.clientY - b.top) * k, W = s.viewBox.baseVal.width;
    const row = s.dataset.rows.split(';').map(r => r.split(' ').map(Number)).find(r => y >= r[2] && y <= r[3] + 20); if (!row || x < 0 || x > W) return;
    const right = x < W - 90, nm = (row[0] + x / W * (row[1] - row[0])).toFixed(1);
    s.insertAdjacentHTML('beforeend', `<path class="cursor" d="M${x} ${row[2] + 24}V${row[3]}"/><text class="reading redt halo" x="${right ? x + 7 : x - 7}" y="${row[3] - 10}"${right ? '' : ' text-anchor="end"'}>${nm} nm</text>`);
  };
  p.addEventListener('pointermove', on); p.addEventListener('pointerdown', on); p.addEventListener('pointerleave', off);
}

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

/* The star chart. Every star in the observing table that carries data-ra and data-dec (degrees) is on it */
const chart = $('.chart');
if (chart) sky(chart, $('.now'), $$('.log [data-ra]'));

/* Pick a topic and the other papers step back */
const papers = $('.papers');
$$('.topics span').forEach(t => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t.textContent }); b.dataset.topic = t.dataset.topic; b.setAttribute('aria-pressed', false); t.replaceWith(b);
  b.addEventListener('click', () => { const on = !papers.classList.contains(b.dataset.topic); $$('.topics button').forEach(o => { papers.classList.toggle(o.dataset.topic, on && o === b); o.setAttribute('aria-pressed', on && o === b); }); });
});

/* BibTeX for the published papers, made from what the page says about them */
const journals = { 'A&A': '\\aap', AJ: '\\aj', ApJ: '\\apj', 'Rep. Adv. Phys. Sci.': 'Reports in Advances of Physical Sciences' };
for (const li of $$('.refs li')) {
  const jr = $('.jr', li), words = jr?.textContent.replace(/\u00a0/g, ' ') ?? '', arxiv = jr && $('a[href*="arxiv.org"]', jr)?.href.split('/').pop(), doi = jr && $('a[href*="doi.org"]', jr)?.href.split('doi.org/')[1];
  const out = doi && words.match(/^(.+?) (\d+), (\w+) \((\d{4})\)/), early = !out && arxiv && words.match(/^(.+?)(, accepted)? \((\d{4})\)/); if (!out && !early) continue; // early: accepted or in proceedings, no page numbers yet
  const names = $('.au', li).cloneNode(true); $$('i', names).forEach(i => i.remove());
  const authors = names.textContent.replace(/\u00a0/g, ' ').trim().replace(/\.$/, '').split(/,\s+/).map(n => { const q = n.match(/^((?:[A-Z]\.\s?)+)(.+)$/); return q ? `{${q[2]}}, ${q[1].trim()}` : `{${n.replace(/ K$/, ' K.')}}`; });
  const where = (out || early)[1], year = out ? out[4] : early[3], meeting = /proceedings/i.test(where), key = authors[0].match(/{(.+?)}/)[1].normalize('NFD').replace(/[^A-Za-z]/g, '') + year + (out ? out[3] : 'arXiv' + arxiv.replace('.', ''));
  const lines = [['author', `{${authors.join(' and ')}}`], ['title', `"{${$('.ti', li).textContent.replace(/\u00a0/g, ' ').replace(/\.$/, '')}}"`], [meeting ? 'booktitle' : 'journal', `{${journals[where] ?? where}}`], ['year', year]];
  if (out) lines.push(['volume', `{${out[2]}}`], ['eid', `{${out[3]}}`], ['doi', `{${doi}}`]); else { if (early[2]) lines.push(['note', '{accepted}']); lines.push(['doi', `{10.48550/arXiv.${arxiv}}`]); }
  if (arxiv) lines.push(['archivePrefix', '{arXiv}'], ['eprint', `{${arxiv}}`]);
  const bib = `@${meeting ? 'INPROCEEDINGS' : 'ARTICLE'}{${key},\n${lines.map(([k, v]) => `${k.padStart(14)} = ${v}`).join(',\n')}\n}`, b = Object.assign(document.createElement('button'), { type: 'button', className: 'bib', textContent: 'BibTeX' });
  b.addEventListener('click', async () => {
    const open = $('pre', li); if (open) return open.remove();
    const pre = Object.assign(document.createElement('pre'), { textContent: bib }); li.append(pre);
    try { await navigator.clipboard.writeText(bib); b.textContent = 'BibTeX copied'; setTimeout(() => { b.textContent = 'BibTeX'; }, 2500); } catch { getSelection().selectAllChildren(pre); }
  });
  $('.jr', li).append(', ', b);
}
