import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as si from 'simple-icons';

const cfg = JSON.parse(await readFile('profile/config.json', 'utf8'));
const login = cfg.username || process.env.GITHUB_REPOSITORY_OWNER || '';
const fontFile = await readFile('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2');

// ---------- data ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function sample() {
  const start = Date.UTC(2025, 11, 27);
  const days = Array.from({ length: 364 }, (_, i) => ({
    date: new Date(start + i * 864e5).toISOString().slice(0, 10),
    count: (i > 200 && i < 213) ? 3 + (i % 5) : rnd() < 0.45 ? 0 : Math.ceil(rnd() ** 2 * 9),
  }));
  return { days, total: days.reduce((s, d) => s + d.count, 0), commits: 640, prs: 38, issues: 12, stars: 21, repos: 24, followers: 9,
    languages: { JavaScript: 52, HTML: 21, CSS: 14, Python: 9, Other: 4 } };
}
const isSample = !existsSync('profile/data/github.json');
const data = isSample ? sample() : JSON.parse(await readFile('profile/data/github.json', 'utf8'));
const projectList = data.projects?.length ? data.projects : cfg.projects;

// ---------- helpers ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f = n => +n.toFixed(2);
const rect = (x, y, s, fill, cls = '', delay = 0, h = s, r = Math.min(s, h) * 0.22) =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(s)}" height="${f(h)}" rx="${f(r)}" fill="${fill}"${cls ? ` class="${cls}" style="animation-delay:${f(delay)}s"` : ''}/>`;
const text = (x, y, str, size, fill, extra = '') =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="${fill}" ${extra}>${esc(str)}</text>`;
const group = (inner, cls, delay) => `<g class="${cls}" style="animation-delay:${f(delay)}s">${inner}</g>`;
const wrap = (s, max, lines = 2) => s.split(' ').reduce((a, w) => {
  if (a.length && (a.at(-1) + ' ' + w).length <= max) a[a.length - 1] += ' ' + w; else a.push(w);
  return a;
}, []).slice(0, lines);

const CSS = `
.pop,.drop,.flip,.fade{transform-box:fill-box;transform-origin:center}
.pop{animation:pop 12s ease-out infinite both}
.drop{animation:drop 12s cubic-bezier(.3,1.4,.6,1) infinite both}
.flip{animation:flip 12s ease-out infinite both}
.fade{animation:fade 12s ease-out infinite both}
.draw{stroke-dasharray:1;animation:draw 12s ease-in-out infinite both}
.sweep{opacity:0;animation:sweep 12s ease-in-out infinite both}
.lit{opacity:0;animation:lit 12s ease-out infinite both}
@keyframes pop{0%{opacity:0;transform:scale(.2)}4%{opacity:1;transform:scale(1.12)}6%,84%{opacity:1;transform:scale(1)}89%,100%{opacity:0;transform:scale(.2)}}
@keyframes drop{0%{opacity:0;transform:translateY(-60px)}6%,84%{opacity:1;transform:translateY(0)}89%,100%{opacity:0}}
@keyframes flip{0%{opacity:0;transform:scaleY(0)}5%,84%{opacity:1;transform:scaleY(1)}89%,100%{opacity:0;transform:scaleY(0)}}
@keyframes fade{0%{opacity:0}5%,84%{opacity:1}89%,100%{opacity:0}}
@keyframes draw{0%{stroke-dashoffset:1}22%,84%{stroke-dashoffset:0}89%,100%{stroke-dashoffset:1}}
@keyframes sweep{0%,3%{opacity:0}6%{opacity:.55}11%,100%{opacity:0}}
@keyframes lit{0%{opacity:0}3%,70%{opacity:1}76%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

async function svg(w, h, c, body, label) {
  const chars = [...new Set([...body.matchAll(/<text[^>]*>([^<]*)<\/text>/g)]
    .map(m => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')).join('') + ' ')].join('');
  const font = (await subsetFont(fontFile, chars, { targetFormat: 'woff2' })).toString('base64');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">
<style>@font-face{font-family:J;src:url(data:font/woff2;base64,${font}) format("woff2")}text{font-family:J,monospace}${CSS}</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${c.card}" stroke="${c.border}" stroke-width="2"/>${body}</svg>`;
}
const title = (c, str, w, sampled) => text(36, 52, str, 22, c.text) +
  (sampled && isSample ? text(w - 36, 52, 'Sample data', 14, c.muted, 'text-anchor="end"') : '');

// ---------- icons ----------
const LINE = {
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c6 6 6 12 0 18M12 3c-6 6-6 12 0 18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 10v7M7.5 7v.1M11.5 17v-7M11.5 13c0-4 5-4 5 0v4"/>',
  code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5"/>',
};
const norm = s => s.toLowerCase().replace(/\./g, 'dot').replace(/[^a-z0-9]/g, '');
const ALIAS = { webgl: 'webgl', lottie: 'lottiefiles', reactnative: 'react' };
function icon(name, x, y, size, color) {
  const key = ALIAS[norm(name)] ?? norm(name);
  const found = Object.values(si).find(i => i?.slug === key);
  const t = `transform="translate(${f(x)} ${f(y)}) scale(${f(size / 24)})"`;
  return found ? `<g ${t}><path d="${found.path}" fill="${color}"/></g>`
    : `<g ${t} fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${LINE[name.toLowerCase()] ?? LINE.code}</g>`;
}

// ---------- pixel font ----------
const G = {
  A:'01110 10001 10001 11111 10001 10001 10001', B:'11110 10001 10001 11110 10001 10001 11110', C:'01111 10000 10000 10000 10000 10000 01111',
  D:'11110 10001 10001 10001 10001 10001 11110', E:'11111 10000 10000 11110 10000 10000 11111', F:'11111 10000 10000 11110 10000 10000 10000',
  G:'01111 10000 10000 10011 10001 10001 01111', H:'10001 10001 10001 11111 10001 10001 10001', I:'11111 00100 00100 00100 00100 00100 11111',
  J:'00111 00010 00010 00010 00010 10010 01100', K:'10001 10010 10100 11000 10100 10010 10001', L:'10000 10000 10000 10000 10000 10000 11111',
  M:'10001 11011 10101 10101 10001 10001 10001', N:'10001 11001 10101 10011 10001 10001 10001', O:'01110 10001 10001 10001 10001 10001 01110',
  P:'11110 10001 10001 11110 10000 10000 10000', Q:'01110 10001 10001 10001 10101 10010 01101', R:'11110 10001 10001 11110 10100 10010 10001',
  S:'01111 10000 10000 01110 00001 00001 11110', T:'11111 00100 00100 00100 00100 00100 00100', U:'10001 10001 10001 10001 10001 10001 01110',
  V:'10001 10001 10001 10001 10001 01010 00100', W:'10001 10001 10001 10101 10101 11011 10001', X:'10001 10001 01010 00100 01010 10001 10001',
  Y:'10001 10001 01010 00100 00100 00100 00100', Z:'11111 00001 00010 00100 01000 10000 11111', ' ':'000 000 000 000 000 000 000',
  '<':'00100 01000 10000 01000 00100 00000 00000', '>':'00100 00010 00001 00010 00100 00000 00000',
  '/':'00001 00010 00100 01000 10000 00000 00000',
};

// ---------- portrait ----------
async function portrait() {
  const photo = [cfg.photo, 'profile/data/avatar.png'].find(p => existsSync(p));
  if (!photo) return null;
  let img = sharp(photo).rotate();
  if (cfg.crop) img = sharp(await img.toBuffer()).extract({ left: cfg.crop.left, top: cfg.crop.top, width: cfg.crop.size, height: cfg.crop.size });
  const { data: px } = await img.resize(40, 40, { fit: 'cover', position: sharp.strategy.attention })
    .flatten({ background: '#ffffff' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => [0, 1, 2].map(k => px[(y * 40 + x) * 3 + k]);
  const corners = [at(0, 0), at(39, 0), at(1, 1), at(38, 1)];
  const bg = [0, 1, 2].map(k => corners.reduce((s, p) => s + p[k], 0) / 4);
  const cells = [];
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const p = at(x, y);
    const empty = Math.hypot(...p.map((v, k) => v - bg[k])) < (cfg.backgroundTolerance ?? 38);
    cells.push({ x, y, l: empty ? null : (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255 });
  }
  const ls = cells.filter(c => c.l !== null).map(c => c.l);
  const lo = Math.min(...ls), hi = Math.max(...ls);
  for (const c of cells) if (c.l !== null) c.l = (c.l - lo) / (hi - lo || 1);
  return cells;
}
const face = await portrait();
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// ---------- cards ----------
function header(c, mode) {
  seed = 11;
  const R = c.ramp;
  let b = '';
  const shades = [R[1], mix(R[1], R[2], .5), R[2], mix(R[2], R[3], .5), R[3], mix(R[3], R[4], .5), R[4]];
  const mark = () => {
    const glyphs = ['<', 'M', 'S', '/', '>'].map(ch => G[ch].split(' '));
    const width = glyphs.reduce((sum, g) => sum + g[0].length + 1, -1);
    const ox = Math.floor((40 - width) / 2), oy = 16;
    const lit = new Set();
    let x = ox;
    glyphs.forEach(g => {
      g.forEach((row, y) => [...row].forEach((v, dx) => v === '1' && lit.add(`${x + dx},${oy + y}`)));
      x += g[0].length + 1;
    });
    return Array.from({ length: 1600 }, (_, i) => {
      const px = i % 40, py = Math.floor(i / 40);
      return { x: px, y: py, l: lit.has(`${px},${py}`) ? (mode === 'dark' ? .4 + py / 70 : .6 - py / 70) : null };
    });
  };
  for (const p of mark()) {
    let fill = R[0];
    if (p.l !== null) fill = shades[Math.min(6, Math.floor((mode === 'dark' ? p.l : 1 - p.l) * 7))];
    b += rect(30 + p.x * 9, 30 + p.y * 9, 7.6, fill, 'pop', (p.x + p.y) * 0.025);
  }
  // each word of the name gets its own line, so long names stay large
  const lines = cfg.name.toUpperCase().split(/[\s-]+/).map(word => [...word].map(ch => (G[ch] ?? G[' ']).split(' ')));
  const widths = lines.map(l => l.reduce((s, g) => s + g[0].length + 1, -1));
  const gridCols = Math.max(Math.max(...widths) + 4, 30), gridRows = lines.length * 8 + 3;
  const step = Math.min(806 / gridCols, 270 / gridRows), size = step - 3, gx = 436, gy = 40;
  const lit = new Set();
  lines.forEach((glyphs, n) => {
    let cx = Math.floor((gridCols - widths[n]) / 2);
    for (const g of glyphs) { g.forEach((row, y) => [...row].forEach((v, x) => v === '1' && lit.add(`${cx + x},${y + 2 + n * 8}`))); cx += g[0].length + 1; }
  });
  for (let x = 0; x < gridCols; x++) for (let y = 0; y < gridRows; y++) {
    const px = gx + x * step, py = gy + y * step, r = rnd();
    b += rect(px, py, size, R[r < .6 ? 0 : r < .85 ? 1 : 2]);
    if (lit.has(`${x},${y}`)) {
      // contribution noise clears to empty, then the letter lights up
      b += rect(px, py, size, R[4], 'pop', 0.8 + x * 0.06);
      b += rect(px, py, size, c.text, 'sweep', 3.2 + x * 0.05);
    } else b += rect(px, py, size, R[0], 'fade', 0.8 + x * 0.06);
  }
  b += text(gx, 340, cfg.role, 22, c.text) + text(gx, 376, cfg.location, 18, c.muted);
  return svg(1280, 420, c, b, `${cfg.name}. ${cfg.role} ${cfg.location}`);
}

function about(c) {
  const rows = cfg.about, h = 110 + rows.length * 58;
  let b = title(c, '$ git log --graph', 1280);
  b += `<path d="M54 96V${96 + (rows.length - 1) * 58}" stroke="${c.ramp[2]}" stroke-width="4" fill="none" pathLength="1" class="draw"/>`;
  rows.forEach((r, i) => {
    const y = 96 + i * 58, hash = createHash('sha1').update(r.message).digest('hex').slice(0, 7);
    let row = rect(45, y - 9, 18, c.ramp[i === 0 ? 4 : 3]);
    row += text(90, y + 7, hash, 20, c.ramp[3]);
    let x = 200;
    if (i === 0) { row += text(x, y + 7, '(HEAD -> main)', 18, c.ramp[4]); x += 170; }
    row += text(x, y + 7, r.message, 20, c.text) + text(1244, y + 7, r.when, 17, c.muted, 'text-anchor="end"');
    b += group(row, 'fade', 0.3 + i * 0.55);
  });
  return svg(1280, h, c, b, 'About: ' + rows.map(r => r.message).join('; '));
}

function stack(c) {
  const list = cfg.stack.slice(0, 16), tw = 144, gap = 8, h = 90 + Math.ceil(list.length / 8) * 116;
  let b = title(c, 'Stack', 1280);
  list.forEach((name, i) => {
    const x = 36 + (i % 8) * (tw + gap + 0.6), y = 76 + Math.floor(i / 8) * 116;
    b += group(rect(x, y, tw, c.ramp[0], '', 0, 104, 14) + icon(name, x + tw / 2 - 20, y + 18, 40, c.ramp[4]) +
      text(x + tw / 2, y + 86, name, 16, c.text, 'text-anchor="middle"'), 'flip', 0.2 + i * 0.12);
  });
  return svg(1280, h, c, b, 'Stack: ' + list.join(', '));
}

function stats(c) {
  const items = [['Commits', data.commits], ['PRs', data.prs], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];
  const max = Math.log10(Math.max(...items.map(i => i[1]), 1) + 1);
  let b = title(c, 'Stats', 630, true);
  items.forEach(([label, v], i) => {
    const x = 54 + i * 112, n = v ? Math.max(1, Math.round(Math.log10(v + 1) / max * 10)) : 0;
    b += rect(x, 348, 74, c.ramp[0], '', 0, 8);
    for (let k = 0; k < n; k++) b += rect(x + 12, 326 - k * 22, 50, c.ramp[Math.min(4, 1 + Math.floor(k / 2.5))], 'drop', 0.2 + i * 0.25 + k * 0.12, 19, 4);
    b += group(text(x + 37, 316 - n * 22 + 4, v.toLocaleString('en-US'), 22, c.text, 'text-anchor="middle"'), 'fade', 1 + i * 0.25);
    b += text(x + 37, 382, label, 15, c.muted, 'text-anchor="middle"');
  });
  b += text(36, 412, 'Commits, PRs and issues: past year', 12, c.muted);
  return svg(630, 430, c, b, 'Stats: ' + items.map(([l, v]) => `${v} ${l}`).join(', '));
}

function languages(c) {
  let entries = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  if (entries.length > 5) entries = [...entries.slice(0, 4), ['Other', entries.slice(4).reduce((s, e) => s + e[1], 0)]];
  const total = entries.reduce((s, e) => s + e[1], 0);
  let b = title(c, 'Languages', 630, true);
  if (!total) return svg(630, 430, c, b + text(36, 120, 'No public code yet', 18, c.muted), 'Languages: none yet');
  // largest remainder, so the squares always add up to 100
  const parts = entries.map(([n, v]) => ({ n, exact: v / total * 100, q: Math.floor(v / total * 100) }));
  let left = 100 - parts.reduce((s, p) => s + p.q, 0);
  [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1)).forEach(p => left-- > 0 && p.q++);
  const R = c.ramp, fills = [R[4], R[3], R[2], R[1], c.muted];
  let k = 0;
  parts.forEach((p, i) => {
    for (let j = 0; j < p.q; j++, k++) b += rect(36 + (k % 10) * 33, 78 + Math.floor(k / 10) * 33, 28, fills[i], 'pop', k * 0.035);
    const y = 108 + i * 52;
    b += group(rect(394, y - 17, 20, fills[i]) + text(426, y, p.n, 18, c.text) + text(594, y, p.q + '%', 18, c.muted, 'text-anchor="end"'), 'fade', 0.5 + i * 0.4);
  });
  return svg(630, 430, c, b, 'Languages: ' + parts.map(p => `${p.n} ${p.q}%`).join(', '));
}

function streaks() {
  let best = { len: 0, a: 0 }, run = 0;
  data.days.forEach((d, i) => { run = d.count ? run + 1 : 0; if (run > best.len) best = { len: run, a: i - run + 1 }; });
  let end = data.days.length - 1;
  if (!data.days[end]?.count) end--; // today may still be empty
  let start = end;
  while (start >= 0 && data.days[start].count) start--;
  return { best, cur: { len: end - start, a: start + 1, end } };
}
const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
function streak(c) {
  const { best, cur } = streaks(), R = c.ramp;
  const offset = new Date(data.days[0].date + 'T00:00:00Z').getUTCDay();
  const max = Math.max(...data.days.map(d => d.count), 1);
  let b = title(c, 'Streak', 1280, true);
  data.days.forEach((d, i) => {
    const k = i + offset, w = Math.floor(k / 7), x = 36 + w * 17, y = 88 + (k % 7) * 17;
    b += rect(x, y, 13.5, R[d.count ? Math.min(4, Math.ceil(d.count / max * 4)) : 0], 'pop', w * 0.035);
    if (i >= best.a && i < best.a + best.len) b += rect(x, y, 13.5, c.text, 'lit', 2.4 + (i - best.a) * Math.min(.18, 3 / best.len));
  });
  const range = (s, e) => s <= e ? `${day(data.days[s].date)} to ${day(data.days[e].date)}` : 'none yet';
  [['Total contributions', data.total, 'past year'],
   ['Current streak', `${cur.len} days`, cur.len ? range(cur.a, cur.end) : 'none right now'],
   ['Longest streak', `${best.len} days`, best.len ? range(best.a, best.a + best.len - 1) : 'none yet']]
    .forEach(([l, v, s], i) => {
      const y = 70 + i * 72;
      b += group(text(970, y + 12, l, 14, c.muted) + text(970, y + 42, v.toLocaleString('en-US'), 28, c.text) + text(1244, y + 42, s, 13, c.muted, 'text-anchor="end"'), 'fade', 0.4 + i * 0.4);
    });
  return svg(1280, 290, c, b, `${data.total} contributions in the past year, current streak ${cur.len} days, longest ${best.len} days`);
}

function heading(c) {
  let b = '';
  for (let i = 0; i < 4; i++) b += rect(36 + i * 28, 31, 22, c.ramp[i + 1], 'pop', i * 0.2);
  b += text(164, 52, 'Projects', 26, c.text);
  return svg(1280, 84, c, b, 'Projects');
}

function project(c, p, idx) {
  let b = '';
  for (let i = 0; i < 6; i++) b += rect(594 - (i % 3) * 20 - 14, 24 + Math.floor(i / 3) * 20, 14, c.ramp[1 + (i + idx) % 4], 'pop', i * 0.15);
  b += group(text(32, 58, p.name, 30, c.text), 'fade', 0.3);
  wrap(p.description, 48).forEach((l, i) => b += group(text(32, 102 + i * 28, l, 18, c.muted), 'fade', 0.7 + i * 0.3));
  let x = 32;
  if (p.language) { b += group(rect(x, 188, 14, c.ramp[3]) + text(x + 22, 200, p.language, 15, c.text), 'fade', 1.3); x += 40 + p.language.length * 9.2; }
  p.tags.forEach((t, i) => {
    const w = t.length * 9 + 24;
    b += group(rect(x, 180, w, c.ramp[0], '', 0, 30, 8) + text(x + w / 2, 200, t, 15, c.text, 'text-anchor="middle"'), 'flip', 1.5 + i * 0.2);
    x += w + 10;
  });
  return svg(630, 236, c, b, `${p.name}: ${p.description}`);
}

function link(c, l) {
  const b = group(icon(l.icon, 40, 29, 34, c.ramp[4]), 'pop', 0.2) + group(text(92, 54, l.label, 24, c.text), 'fade', 0.5) +
    [0, 1, 2].map(i => rect(252 + i * 16, 40, 11, c.ramp[i + 2], 'pop', 0.8 + i * 0.2)).join('');
  return svg(316, 92, c, b, l.label);
}

function footer(c) {
  let b = text(36, 54, '$ git push origin main', 22, c.text);
  for (let i = 0; i < 40; i++) b += rect(36 + i * 30.2, 76, 24, c.ramp[0]) + rect(36 + i * 30.2, 76, 24, c.ramp[1 + Math.floor(i / 10)], 'pop', 0.4 + i * 0.09);
  b += group(text(36, 138, 'Everything up-to-date', 18, c.muted), 'fade', 4.3);
  return svg(1280, 164, c, b, 'git push origin main. Everything up-to-date');
}

// ---------- write ----------
const links = cfg.links.map(l => l.icon === 'GitHub' && !l.url ? { ...l, url: login ? `https://github.com/${login}` : 'https://github.com' } : l);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const cards = {
  header, about, stack, stats, languages, streak, 'projects-heading': heading,
  ...Object.fromEntries(projectList.map((p, i) => [`project-${slug(p.name)}`, c => project(c, p, i)])),
  ...Object.fromEntries(links.map(l => [`link-${slug(l.label)}`, c => link(c, l)])),
  footer,
};
await mkdir('profile/cards', { recursive: true });
for (const [name, fn] of Object.entries(cards)) for (const mode of ['light', 'dark'])
  await writeFile(`profile/cards/${name}-${mode}.svg`, await fn(cfg.colors[mode], mode));

const pic = (n, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${n}-dark.svg"><img alt="${esc(alt)}" src="profile/cards/${n}-light.svg" width="${width}"></picture>`;
const a = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;
const pj = projectList.map(p => a(p.link, pic(`project-${slug(p.name)}`, `${p.name}: ${p.description}`, '49%')));
const readme = `<!-- Made by profile/render.mjs. Edit profile/config.json, not this file. -->
<p align="center">
${pic('header', `${cfg.name}, ${cfg.role} ${cfg.location}`, '100%')}
${pic('about', 'About: ' + cfg.about.map(r => r.message).join('; '), '100%')}
${pic('stack', 'Stack: ' + cfg.stack.join(', '), '100%')}
${pic('stats', 'GitHub stats', '49%')} ${pic('languages', 'Most used languages', '49%')}
${pic('streak', 'Contribution graph and streaks', '100%')}
${pic('projects-heading', 'Projects', '100%')}
${[pj.slice(0, 2), pj.slice(2, 4)].map(r => r.join(' ')).join('\n')}
${links.map(l => a(l.url, pic(`link-${slug(l.label)}`, l.label, '23%'))).join(' ')}
${pic('footer', 'git push origin main: Everything up-to-date', '100%')}
</p>
`;
await writeFile('README.md', readme);
console.log(`Rendered ${Object.keys(cards).length * 2} cards${isSample ? ' with sample data' : ''}${face ? '' : ' (no photo yet)'}.`);
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as si from 'simple-icons';

const cfg = JSON.parse(await readFile('profile/config.json', 'utf8'));
const login = cfg.username || process.env.GITHUB_REPOSITORY_OWNER || '';
const fontFile = await readFile('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2');

// ---------- data ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function sample() {
  const start = Date.UTC(2025, 11, 27);
  const days = Array.from({ length: 364 }, (_, i) => ({
    date: new Date(start + i * 864e5).toISOString().slice(0, 10),
    count: (i > 200 && i < 213) ? 3 + (i % 5) : rnd() < 0.45 ? 0 : Math.ceil(rnd() ** 2 * 9),
  }));
  return { days, total: days.reduce((s, d) => s + d.count, 0), commits: 640, prs: 38, issues: 12, stars: 21, repos: 24, followers: 9,
    languages: { JavaScript: 52, HTML: 21, CSS: 14, Python: 9, Other: 4 } };
}
const isSample = !existsSync('profile/data/github.json');
const data = isSample ? sample() : JSON.parse(await readFile('profile/data/github.json', 'utf8'));

// ---------- helpers ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f = n => +n.toFixed(2);
const rect = (x, y, s, fill, cls = '', delay = 0, h = s, r = Math.min(s, h) * 0.22) =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(s)}" height="${f(h)}" rx="${f(r)}" fill="${fill}"${cls ? ` class="${cls}" style="animation-delay:${f(delay)}s"` : ''}/>`;
const text = (x, y, str, size, fill, extra = '') =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="${fill}" ${extra}>${esc(str)}</text>`;
const group = (inner, cls, delay) => `<g class="${cls}" style="animation-delay:${f(delay)}s">${inner}</g>`;
const wrap = (s, max, lines = 2) => s.split(' ').reduce((a, w) => {
  if (a.length && (a.at(-1) + ' ' + w).length <= max) a[a.length - 1] += ' ' + w; else a.push(w);
  return a;
}, []).slice(0, lines);

const CSS = `
.pop,.drop,.flip,.fade{transform-box:fill-box;transform-origin:center}
.pop{animation:pop 12s ease-out infinite both}
.drop{animation:drop 12s cubic-bezier(.3,1.4,.6,1) infinite both}
.flip{animation:flip 12s ease-out infinite both}
.fade{animation:fade 12s ease-out infinite both}
.draw{stroke-dasharray:1;animation:draw 12s ease-in-out infinite both}
.sweep{opacity:0;animation:sweep 12s ease-in-out infinite both}
.lit{opacity:0;animation:lit 12s ease-out infinite both}
@keyframes pop{0%{opacity:0;transform:scale(.2)}4%{opacity:1;transform:scale(1.12)}6%,84%{opacity:1;transform:scale(1)}89%,100%{opacity:0;transform:scale(.2)}}
@keyframes drop{0%{opacity:0;transform:translateY(-60px)}6%,84%{opacity:1;transform:translateY(0)}89%,100%{opacity:0}}
@keyframes flip{0%{opacity:0;transform:scaleY(0)}5%,84%{opacity:1;transform:scaleY(1)}89%,100%{opacity:0;transform:scaleY(0)}}
@keyframes fade{0%{opacity:0}5%,84%{opacity:1}89%,100%{opacity:0}}
@keyframes draw{0%{stroke-dashoffset:1}22%,84%{stroke-dashoffset:0}89%,100%{stroke-dashoffset:1}}
@keyframes sweep{0%,3%{opacity:0}6%{opacity:.55}11%,100%{opacity:0}}
@keyframes lit{0%{opacity:0}3%,70%{opacity:1}76%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

async function svg(w, h, c, body, label) {
  const chars = [...new Set([...body.matchAll(/<text[^>]*>([^<]*)<\/text>/g)]
    .map(m => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')).join('') + ' ')].join('');
  const font = (await subsetFont(fontFile, chars, { targetFormat: 'woff2' })).toString('base64');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">
<style>@font-face{font-family:J;src:url(data:font/woff2;base64,${font}) format("woff2")}text{font-family:J,monospace}${CSS}</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${c.card}" stroke="${c.border}" stroke-width="2"/>${body}</svg>`;
}
const title = (c, str, w, sampled) => text(36, 52, str, 22, c.text) +
  (sampled && isSample ? text(w - 36, 52, 'Sample data', 14, c.muted, 'text-anchor="end"') : '');

// ---------- icons ----------
const LINE = {
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c6 6 6 12 0 18M12 3c-6 6-6 12 0 18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 10v7M7.5 7v.1M11.5 17v-7M11.5 13c0-4 5-4 5 0v4"/>',
  code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5"/>',
};
const norm = s => s.toLowerCase().replace(/\./g, 'dot').replace(/[^a-z0-9]/g, '');
const ALIAS = { webgl: 'webgl', lottie: 'lottiefiles', reactnative: 'react' };
function icon(name, x, y, size, color) {
  const key = ALIAS[norm(name)] ?? norm(name);
  const found = Object.values(si).find(i => i?.slug === key);
  const t = `transform="translate(${f(x)} ${f(y)}) scale(${f(size / 24)})"`;
  return found ? `<g ${t}><path d="${found.path}" fill="${color}"/></g>`
    : `<g ${t} fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${LINE[name.toLowerCase()] ?? LINE.code}</g>`;
}

// ---------- pixel font ----------
const G = {
  A:'01110 10001 10001 11111 10001 10001 10001', B:'11110 10001 10001 11110 10001 10001 11110', C:'01111 10000 10000 10000 10000 10000 01111',
  D:'11110 10001 10001 10001 10001 10001 11110', E:'11111 10000 10000 11110 10000 10000 11111', F:'11111 10000 10000 11110 10000 10000 10000',
  G:'01111 10000 10000 10011 10001 10001 01111', H:'10001 10001 10001 11111 10001 10001 10001', I:'11111 00100 00100 00100 00100 00100 11111',
  J:'00111 00010 00010 00010 00010 10010 01100', K:'10001 10010 10100 11000 10100 10010 10001', L:'10000 10000 10000 10000 10000 10000 11111',
  M:'10001 11011 10101 10101 10001 10001 10001', N:'10001 11001 10101 10011 10001 10001 10001', O:'01110 10001 10001 10001 10001 10001 01110',
  P:'11110 10001 10001 11110 10000 10000 10000', Q:'01110 10001 10001 10001 10101 10010 01101', R:'11110 10001 10001 11110 10100 10010 10001',
  S:'01111 10000 10000 01110 00001 00001 11110', T:'11111 00100 00100 00100 00100 00100 00100', U:'10001 10001 10001 10001 10001 10001 01110',
  V:'10001 10001 10001 10001 10001 01010 00100', W:'10001 10001 10001 10101 10101 11011 10001', X:'10001 10001 01010 00100 01010 10001 10001',
  Y:'10001 10001 01010 00100 00100 00100 00100', Z:'11111 00001 00010 00100 01000 10000 11111', ' ':'000 000 000 000 000 000 000',
};

// ---------- portrait ----------
async function portrait() {
  const photo = [cfg.photo, 'profile/data/avatar.png'].find(p => existsSync(p));
  if (!photo) return null;
  let img = sharp(photo).rotate();
  if (cfg.crop) img = sharp(await img.toBuffer()).extract({ left: cfg.crop.left, top: cfg.crop.top, width: cfg.crop.size, height: cfg.crop.size });
  const { data: px } = await img.resize(40, 40, { fit: 'cover', position: sharp.strategy.attention })
    .flatten({ background: '#ffffff' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => [0, 1, 2].map(k => px[(y * 40 + x) * 3 + k]);
  const corners = [at(0, 0), at(39, 0), at(1, 1), at(38, 1)];
  const bg = [0, 1, 2].map(k => corners.reduce((s, p) => s + p[k], 0) / 4);
  const cells = [];
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const p = at(x, y);
    const empty = Math.hypot(...p.map((v, k) => v - bg[k])) < (cfg.backgroundTolerance ?? 38);
    cells.push({ x, y, l: empty ? null : (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255 });
  }
  const ls = cells.filter(c => c.l !== null).map(c => c.l);
  const lo = Math.min(...ls), hi = Math.max(...ls);
  for (const c of cells) if (c.l !== null) c.l = (c.l - lo) / (hi - lo || 1);
  return cells;
}
const face = await portrait();
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// ---------- cards ----------
function header(c, mode) {
  seed = 11;
  const R = c.ramp;
  let b = '';
  const shades = [R[1], mix(R[1], R[2], .5), R[2], mix(R[2], R[3], .5), R[3], mix(R[3], R[4], .5), R[4]];
  const fallback = () => { // no photo yet: a "<>" mark
    const rows = ['0000000000','0001000000','0010000100','0100001010','1000001001','0100010010','0010000100','0001000000','0000000000','0000000000'];
    return Array.from({ length: 1600 }, (_, i) => {
      const x = i % 40, y = Math.floor(i / 40), on = rows[Math.floor(y / 4)][Math.floor(x / 4)] === '1';
      return { x, y, l: on ? (mode === 'dark' ? .4 + y / 70 : .6 - y / 70) : null };
    });
  };
  for (const p of face ?? fallback()) {
    let fill = R[0];
    if (p.l !== null) fill = shades[Math.min(6, Math.floor((mode === 'dark' ? p.l : 1 - p.l) * 7))];
    b += rect(30 + p.x * 9, 30 + p.y * 9, 7.6, fill, 'pop', (p.x + p.y) * 0.025);
  }
  // each word of the name gets its own line, so long names stay large
  const lines = cfg.name.toUpperCase().split(/[\s-]+/).map(word => [...word].map(ch => (G[ch] ?? G[' ']).split(' ')));
  const widths = lines.map(l => l.reduce((s, g) => s + g[0].length + 1, -1));
  const gridCols = Math.max(Math.max(...widths) + 4, 30), gridRows = lines.length * 8 + 3;
  const step = Math.min(806 / gridCols, 270 / gridRows), size = step - 3, gx = 436, gy = 40;
  const lit = new Set();
  lines.forEach((glyphs, n) => {
    let cx = Math.floor((gridCols - widths[n]) / 2);
    for (const g of glyphs) { g.forEach((row, y) => [...row].forEach((v, x) => v === '1' && lit.add(`${cx + x},${y + 2 + n * 8}`))); cx += g[0].length + 1; }
  });
  for (let x = 0; x < gridCols; x++) for (let y = 0; y < gridRows; y++) {
    const px = gx + x * step, py = gy + y * step, r = rnd();
    b += rect(px, py, size, R[r < .6 ? 0 : r < .85 ? 1 : 2]);
    if (lit.has(`${x},${y}`)) {
      // contribution noise clears to empty, then the letter lights up
      b += rect(px, py, size, R[4], 'pop', 0.8 + x * 0.06);
      b += rect(px, py, size, c.text, 'sweep', 3.2 + x * 0.05);
    } else b += rect(px, py, size, R[0], 'fade', 0.8 + x * 0.06);
  }
  b += text(gx, 340, cfg.role, 22, c.text) + text(gx, 376, cfg.location, 18, c.muted);
  return svg(1280, 420, c, b, `${cfg.name}. ${cfg.role} ${cfg.location}`);
}

function about(c) {
  const rows = cfg.about, h = 110 + rows.length * 58;
  let b = title(c, '$ git log --graph', 1280);
  b += `<path d="M54 96V${96 + (rows.length - 1) * 58}" stroke="${c.ramp[2]}" stroke-width="4" fill="none" pathLength="1" class="draw"/>`;
  rows.forEach((r, i) => {
    const y = 96 + i * 58, hash = createHash('sha1').update(r.message).digest('hex').slice(0, 7);
    let row = rect(45, y - 9, 18, c.ramp[i === 0 ? 4 : 3]);
    row += text(90, y + 7, hash, 20, c.ramp[3]);
    let x = 200;
    if (i === 0) { row += text(x, y + 7, '(HEAD -> main)', 18, c.ramp[4]); x += 170; }
    row += text(x, y + 7, r.message, 20, c.text) + text(1244, y + 7, r.when, 17, c.muted, 'text-anchor="end"');
    b += group(row, 'fade', 0.3 + i * 0.55);
  });
  return svg(1280, h, c, b, 'About: ' + rows.map(r => r.message).join('; '));
}

function stack(c) {
  const list = cfg.stack.slice(0, 16), tw = 144, gap = 8, h = 90 + Math.ceil(list.length / 8) * 116;
  let b = title(c, 'Stack', 1280);
  list.forEach((name, i) => {
    const x = 36 + (i % 8) * (tw + gap + 0.6), y = 76 + Math.floor(i / 8) * 116;
    b += group(rect(x, y, tw, c.ramp[0], '', 0, 104, 14) + icon(name, x + tw / 2 - 20, y + 18, 40, c.ramp[4]) +
      text(x + tw / 2, y + 86, name, 16, c.text, 'text-anchor="middle"'), 'flip', 0.2 + i * 0.12);
  });
  return svg(1280, h, c, b, 'Stack: ' + list.join(', '));
}

function stats(c) {
  const items = [['Commits', data.commits], ['PRs', data.prs], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];
  const max = Math.log10(Math.max(...items.map(i => i[1]), 1) + 1);
  let b = title(c, 'Stats', 630, true);
  items.forEach(([label, v], i) => {
    const x = 54 + i * 112, n = v ? Math.max(1, Math.round(Math.log10(v + 1) / max * 10)) : 0;
    b += rect(x, 348, 74, c.ramp[0], '', 0, 8);
    for (let k = 0; k < n; k++) b += rect(x + 12, 326 - k * 22, 50, c.ramp[Math.min(4, 1 + Math.floor(k / 2.5))], 'drop', 0.2 + i * 0.25 + k * 0.12, 19, 4);
    b += group(text(x + 37, 316 - n * 22 + 4, v.toLocaleString('en-US'), 22, c.text, 'text-anchor="middle"'), 'fade', 1 + i * 0.25);
    b += text(x + 37, 382, label, 15, c.muted, 'text-anchor="middle"');
  });
  b += text(36, 412, 'Commits, PRs and issues: past year', 12, c.muted);
  return svg(630, 430, c, b, 'Stats: ' + items.map(([l, v]) => `${v} ${l}`).join(', '));
}

function languages(c) {
  let entries = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  if (entries.length > 5) entries = [...entries.slice(0, 4), ['Other', entries.slice(4).reduce((s, e) => s + e[1], 0)]];
  const total = entries.reduce((s, e) => s + e[1], 0);
  let b = title(c, 'Languages', 630, true);
  if (!total) return svg(630, 430, c, b + text(36, 120, 'No public code yet', 18, c.muted), 'Languages: none yet');
  // largest remainder, so the squares always add up to 100
  const parts = entries.map(([n, v]) => ({ n, exact: v / total * 100, q: Math.floor(v / total * 100) }));
  let left = 100 - parts.reduce((s, p) => s + p.q, 0);
  [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1)).forEach(p => left-- > 0 && p.q++);
  const R = c.ramp, fills = [R[4], R[3], R[2], R[1], c.muted];
  let k = 0;
  parts.forEach((p, i) => {
    for (let j = 0; j < p.q; j++, k++) b += rect(36 + (k % 10) * 33, 78 + Math.floor(k / 10) * 33, 28, fills[i], 'pop', k * 0.035);
    const y = 108 + i * 52;
    b += group(rect(394, y - 17, 20, fills[i]) + text(426, y, p.n, 18, c.text) + text(594, y, p.q + '%', 18, c.muted, 'text-anchor="end"'), 'fade', 0.5 + i * 0.4);
  });
  return svg(630, 430, c, b, 'Languages: ' + parts.map(p => `${p.n} ${p.q}%`).join(', '));
}

function streaks() {
  let best = { len: 0, a: 0 }, run = 0;
  data.days.forEach((d, i) => { run = d.count ? run + 1 : 0; if (run > best.len) best = { len: run, a: i - run + 1 }; });
  let end = data.days.length - 1;
  if (!data.days[end]?.count) end--; // today may still be empty
  let start = end;
  while (start >= 0 && data.days[start].count) start--;
  return { best, cur: { len: end - start, a: start + 1, end } };
}
const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
function streak(c) {
  const { best, cur } = streaks(), R = c.ramp;
  const offset = new Date(data.days[0].date + 'T00:00:00Z').getUTCDay();
  const max = Math.max(...data.days.map(d => d.count), 1);
  let b = title(c, 'Streak', 1280, true);
  data.days.forEach((d, i) => {
    const k = i + offset, w = Math.floor(k / 7), x = 36 + w * 17, y = 88 + (k % 7) * 17;
    b += rect(x, y, 13.5, R[d.count ? Math.min(4, Math.ceil(d.count / max * 4)) : 0], 'pop', w * 0.035);
    if (i >= best.a && i < best.a + best.len) b += rect(x, y, 13.5, c.text, 'lit', 2.4 + (i - best.a) * Math.min(.18, 3 / best.len));
  });
  const range = (s, e) => s <= e ? `${day(data.days[s].date)} to ${day(data.days[e].date)}` : 'none yet';
  [['Total contributions', data.total, 'past year'],
   ['Current streak', `${cur.len} days`, cur.len ? range(cur.a, cur.end) : 'none right now'],
   ['Longest streak', `${best.len} days`, best.len ? range(best.a, best.a + best.len - 1) : 'none yet']]
    .forEach(([l, v, s], i) => {
      const y = 70 + i * 72;
      b += group(text(970, y + 12, l, 14, c.muted) + text(970, y + 42, v.toLocaleString('en-US'), 28, c.text) + text(1244, y + 42, s, 13, c.muted, 'text-anchor="end"'), 'fade', 0.4 + i * 0.4);
    });
  return svg(1280, 290, c, b, `${data.total} contributions in the past year, current streak ${cur.len} days, longest ${best.len} days`);
}

function heading(c) {
  let b = '';
  for (let i = 0; i < 4; i++) b += rect(36 + i * 28, 31, 22, c.ramp[i + 1], 'pop', i * 0.2);
  b += text(164, 52, 'Projects', 26, c.text);
  return svg(1280, 84, c, b, 'Projects');
}

function project(c, p, idx) {
  let b = '';
  for (let i = 0; i < 6; i++) b += rect(594 - (i % 3) * 20 - 14, 24 + Math.floor(i / 3) * 20, 14, c.ramp[1 + (i + idx) % 4], 'pop', i * 0.15);
  b += group(text(32, 58, p.name, 30, c.text), 'fade', 0.3);
  wrap(p.description, 48).forEach((l, i) => b += group(text(32, 102 + i * 28, l, 18, c.muted), 'fade', 0.7 + i * 0.3));
  let x = 32;
  if (p.language) { b += group(rect(x, 188, 14, c.ramp[3]) + text(x + 22, 200, p.language, 15, c.text), 'fade', 1.3); x += 40 + p.language.length * 9.2; }
  p.tags.forEach((t, i) => {
    const w = t.length * 9 + 24;
    b += group(rect(x, 180, w, c.ramp[0], '', 0, 30, 8) + text(x + w / 2, 200, t, 15, c.text, 'text-anchor="middle"'), 'flip', 1.5 + i * 0.2);
    x += w + 10;
  });
  return svg(630, 236, c, b, `${p.name}: ${p.description}`);
}

function link(c, l) {
  const b = group(icon(l.icon, 40, 29, 34, c.ramp[4]), 'pop', 0.2) + group(text(92, 54, l.label, 24, c.text), 'fade', 0.5) +
    [0, 1, 2].map(i => rect(252 + i * 16, 40, 11, c.ramp[i + 2], 'pop', 0.8 + i * 0.2)).join('');
  return svg(316, 92, c, b, l.label);
}

function footer(c) {
  let b = text(36, 54, '$ git push origin main', 22, c.text);
  for (let i = 0; i < 40; i++) b += rect(36 + i * 30.2, 76, 24, c.ramp[0]) + rect(36 + i * 30.2, 76, 24, c.ramp[1 + Math.floor(i / 10)], 'pop', 0.4 + i * 0.09);
  b += group(text(36, 138, 'Everything up-to-date', 18, c.muted), 'fade', 4.3);
  return svg(1280, 164, c, b, 'git push origin main. Everything up-to-date');
}

// ---------- write ----------
const links = cfg.links.map(l => l.icon === 'GitHub' && !l.url ? { ...l, url: login ? `https://github.com/${login}` : 'https://github.com' } : l);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const cards = {
  header, about, stack, stats, languages, streak, 'projects-heading': heading,
  ...Object.fromEntries(cfg.projects.map((p, i) => [`project-${slug(p.name)}`, c => project(c, p, i)])),
  ...Object.fromEntries(links.map(l => [`link-${slug(l.label)}`, c => link(c, l)])),
  footer,
};
await mkdir('profile/cards', { recursive: true });
for (const [name, fn] of Object.entries(cards)) for (const mode of ['light', 'dark'])
  await writeFile(`profile/cards/${name}-${mode}.svg`, await fn(cfg.colors[mode], mode));

const pic = (n, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${n}-dark.svg"><img alt="${esc(alt)}" src="profile/cards/${n}-light.svg" width="${width}"></picture>`;
const a = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;
const pj = cfg.projects.map(p => a(p.link, pic(`project-${slug(p.name)}`, `${p.name}: ${p.description}`, '49%')));
const readme = `<!-- Made by profile/render.mjs. Edit profile/config.json, not this file. -->
<p align="center">
${pic('header', `${cfg.name}, ${cfg.role} ${cfg.location}`, '100%')}
${pic('about', 'About: ' + cfg.about.map(r => r.message).join('; '), '100%')}
${pic('stack', 'Stack: ' + cfg.stack.join(', '), '100%')}
${pic('stats', 'GitHub stats', '49%')} ${pic('languages', 'Most used languages', '49%')}
${pic('streak', 'Contribution graph and streaks', '100%')}
${pic('projects-heading', 'Projects', '100%')}
${[pj.slice(0, 2), pj.slice(2, 4)].map(r => r.join(' ')).join('\n')}
${links.map(l => a(l.url, pic(`link-${slug(l.label)}`, l.label, '23%'))).join(' ')}
${pic('footer', 'git push origin main: Everything up-to-date', '100%')}
</p>
`;
await writeFile('README.md', readme);
console.log(`Rendered ${Object.keys(cards).length * 2} cards${isSample ? ' with sample data' : ''}${face ? '' : ' (no photo yet)'}.`);
