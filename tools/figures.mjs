// Redraws the charts in index.html from data/figures.json. Run it from anywhere: node tools/figures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import figures from '../js/figures.js';

const page = new URL('../index.html', import.meta.url), data = JSON.parse(readFileSync(new URL('../data/figures.json', import.meta.url)));
let n = 0;
const html = readFileSync(page, 'utf8').replace(/(<div class="plot" data-plot="(\w+)"[^>]*>)(<svg[\s\S]*?<\/svg>)?(<\/div>)/g, (_, open, name, old, close) => { n++; return open + figures[name](data, name === 'spectrum' ? 1200 : 560, true) + close; });
writeFileSync(page, html);
console.log(`${n} charts drawn`);
