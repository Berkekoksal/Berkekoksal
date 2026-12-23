// Draws every card twice (light and dark) into profile/cards/ and writes README.md.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const dir = new URL('./', import.meta.url);
const json = async (f) => JSON.parse(await readFile(new URL(f, dir), 'utf8'));
const cfg = await json('config.json');
const fonts = {
  400: await readFile(new URL('fonts/JetBrainsMono-Regular.ttf', dir)),
  700: await readFile(new URL('fonts/JetBrainsMono-Bold.ttf', dir)),
};

const THEMES = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', dim: '#7A5E5A', accent: '#E1141A',
    sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
  dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', dim: '#A98F8B', accent: '#FF5A5E',
    sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] },
};

// ---------- data ----------
function sampleData() {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const end = Date.now(), days = [];
  for (let i = 370; i >= 0; i--) {
    const n = rnd() < 0.45 ? 0 : Math.ceil(rnd() * 12);
    days.push([new Date(end - i * 864e5).toISOString().slice(0, 10), n && Math.ceil(n / 3), n]);
  }
  return { sample: true, stats: { contributions: 640, commits: 320, prs: 24, issues: 12, repos: 18, stars: 30, followers: 25 },
    languages: { basis: 'code', sizes: { JavaScript: 48, TypeScript: 27, Python: 15, CSS: 10 } }, days };
}
let data;
try { data = await json('data/github.json'); } catch { data = sampleData(); }

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString('en-US');
const r1 = (n) => Math.round(n * 10) / 10;
const LOOP = 13; // seconds: build, hold, clear
const STEP = 0.05;
const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function card(theme, w, h, title) {
  const t = THEMES[theme], used = { 400: new Set(), 700: new Set() }, delays = new Set(), body = [];
  const c = {
    t, w, h,
    add: (...s) => body.push(...s),
    // class list for an element that builds at `sec` seconds into the loop
    at(sec, kind = 'pop') { const k = Math.round(sec / STEP); delays.add(k); return `class="${kind} d${k}"`; },
    text(x, y, s, { size = 24, weight = 400, fill = t.text, anchor = 'start', attr = '' } = {}) {
      for (const ch of String(s)) used[weight].add(ch);
      body.push(`<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}"${anchor === 'start' ? '' : ` text-anchor="${anchor}"`} ${attr}>${esc(s)}</text>`);
    },
    sq(x, y, s, fill, attr = '') { body.push(`<rect x="${r1(x)}" y="${r1(y)}" width="${s}" height="${s}" rx="${r1(s * 0.2)}" fill="${fill}" ${attr}/>`); },
    sampleLabel() { if (data.sample) c.text(w - 28, h - 20, 'Sample data', { size: 18, fill: t.dim, anchor: 'end' }); },
    async svg() {
      let css = '';
      for (const wt of [400, 700]) if (used[wt].size) {
        const f = await subsetFont(fonts[wt], [...used[wt]].join(''), { targetFormat: 'woff2' });
        css += `@font-face{font-family:JBM;font-weight:${wt};src:url(data:font/woff2;base64,${f.toString('base64')}) format("woff2")}`;
      }
      css += `text{font-family:JBM,ui-monospace,monospace}`
        + `.pop,.flip,.drop,.fade,.grow,.off{animation:${LOOP}s linear infinite backwards;transform-box:fill-box;transform-origin:center}`
        + `.pop{animation-name:pop}.flip{animation-name:flip}.drop{animation-name:drop}.fade{animation-name:fade}.grow{animation-name:grow;transform-origin:top}`
        + `.off{opacity:0;animation-name:off}.sweep{opacity:0;animation:sweep ${LOOP}s linear infinite}`
        + `@keyframes pop{0%{opacity:0;transform:scale(0)}2.5%{opacity:1;transform:scale(1.12)}4%,84%{opacity:1;transform:none}87%,100%{opacity:0;transform:scale(0)}}`
        + `@keyframes flip{0%{opacity:0;transform:scaleX(0)}4%,84%{opacity:1;transform:none}87%,100%{opacity:0;transform:scaleX(0)}}`
        + `@keyframes drop{0%{opacity:0;transform:translateY(-90px)}3%{opacity:1;transform:translateY(4px)}4%,84%{opacity:1;transform:none}87%,100%{opacity:0;transform:none}}`
        + `@keyframes fade{0%{opacity:0}4%,84%{opacity:1}87%,100%{opacity:0}}`
        + `@keyframes grow{0%{transform:scaleY(0)}12%,84%{transform:none}87%,100%{transform:scaleY(0)}}`
        + `@keyframes off{0%{opacity:1}4%,95%{opacity:0}100%{opacity:1}}`
        + `@keyframes sweep{0%,22%{opacity:0;transform:translateX(0)}24%{opacity:.5}34%{opacity:.5}36%,100%{opacity:0;transform:translateX(${w}px)}}`
        + [...delays].map((k) => `.d${k}{animation-delay:${r1(k * STEP * 100) / 100}s}`).join('')
        + `@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${esc(title)}</title><style>${css}</style>`
        + `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>${body.join('')}</svg>\n`;
    },
  };
  return c;
}

// ---------- pixel letters, 5x7 ----------
const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
};

// ---------- logos ----------
const SLUG = { React: 'React', TypeScript: 'Typescript', JavaScript: 'Javascript', HTML5: 'Html5', CSS: 'Css', 'Tailwind CSS': 'Tailwindcss',
  'Node.js': 'Nodedotjs', NestJS: 'Nestjs', PostgreSQL: 'Postgresql', MySQL: 'Mysql', Firebase: 'Firebase', Docker: 'Docker', Git: 'Git',
  GitHub: 'Github', Python: 'Python', Postman: 'Postman', Bootstrap: 'Bootstrap', C: 'C', 'C++': 'Cplusplus', Java: 'Openjdk' };
const LINE = { // simple line icons for logos that simple-icons does not have (24x24)
  Azure: 'M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.2 4.5 4.5 0 0 0 7 18z',
  'C#': 'M11 7.5a5.5 5.5 0 1 0 0 9M15 8v8M19 8v8M13 10.5h8M13 13.5h8',
  mail: 'M3 6h18v12H3zM3 7l9 6.5L21 7',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
};
function logo(name, x, y, size, color) {
  const icon = icons['si' + (SLUG[name] ?? '')];
  const p = icon ? `<path fill="${color}" d="${icon.path}"/>`
    : `<path fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${LINE[name] ?? LINE.code}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(size / 24 * 100) / 100})">${p}</g>`;
}
const LANG = { JavaScript: 2, TypeScript: 3, Python: 4, HTML: 1 };

// ---------- cards ----------
const cards = {};

cards.header = { w: 1280, h: 420, alt: `${cfg.fullName}. ${cfg.role}${cfg.location ? '. ' + cfg.location : ''}`, draw(c) {
  const { t } = c;
  const name = cfg.shortName.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
  const cols = Math.max(41, name.length * 6 + 3), rows = 9, pitch = 1220 / cols, s = r1(pitch * 0.82);
  const x0 = 30, y0 = 30, left = Math.floor((cols - (name.length * 6 - 1)) / 2);
  const lit = (x, y) => { const i = Math.floor((x - left) / 6); const ch = name[i]; return x >= left && ch && FONT[ch].split(' ')[y - 1]?.[(x - left) % 6] === '1'; };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x0 + x * pitch, py = y0 + y * pitch, d = 0.3 + x * 0.05;
    c.sq(px, py, s, t.sq[0]);
    const noise = rnd();
    if (noise > 0.55) c.sq(px, py, s, t.sq[noise > 0.85 ? 3 : noise > 0.7 ? 2 : 1], c.at(d, 'off'));
    if (lit(x, y)) c.sq(px, py, s, t.sq[theme(c) === 'dark' && y > 3 ? 3 : theme(c) === 'dark' ? 4 : y > 3 ? 4 : 3], c.at(d + 0.2));
  }
  const gh = rows * pitch;
  c.add(`<defs><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="k"><rect x="${x0}" y="${y0}" width="1220" height="${r1(gh)}"/></clipPath></defs><g clip-path="url(#k)"><rect class="sweep" x="${x0 - 200}" y="${y0}" width="200" height="${r1(gh)}" fill="url(#g)"/></g>`);
  c.text(x0, y0 + gh + 42, cfg.fullName, { size: 32, weight: 700, attr: c.at(1.8, 'fade') });
  c.text(x0, y0 + gh + 80, [cfg.role, cfg.location].filter(Boolean).join(' · '), { size: 24, fill: t.dim, attr: c.at(2, 'fade') });
} };
const theme = (c) => (c.t === THEMES.dark ? 'dark' : 'light');

const head = (c, cmd) => { c.text(40, 58, '$', { size: 26, weight: 700, fill: c.t.accent }); c.text(68, 58, cmd, { size: 26, weight: 700 }); };

cards.about = { w: 1280, h: 110 + cfg.about.length * 62, alt: `About: ${cfg.about.map((a) => `${a.message} (${a.date})`).join('; ')}`, draw(c) {
  const { t } = c, n = cfg.about.length, y = (i) => 122 + i * 62;
  head(c, 'git log --graph');
  c.add(`<rect x="50" y="${y(0) - 8}" width="4" height="${(n - 1) * 62}" fill="${t.sq[2]}" ${c.at(0.2, 'grow')}/>`);
  cfg.about.forEach((a, i) => {
    const d = 0.3 + i * 0.5, hash = createHash('sha1').update(a.message).digest('hex').slice(0, 7);
    c.sq(41, y(i) - 19, 22, i ? t.sq[3] : t.accent, c.at(d));
    c.add(`<g ${c.at(d + 0.1, 'fade')}>`);
    c.text(86, y(i), hash, { size: 24, fill: t.accent });
    let x = 206;
    if (!i) { c.text(x, y(i), '(HEAD -> main)', { size: 24, weight: 700, fill: t.accent }); x += 14 * 14.4 + 16; }
    c.text(x, y(i), a.message, { size: 24 });
    c.text(1240, y(i), a.date, { size: 22, fill: t.dim, anchor: 'end' });
    c.add('</g>');
  });
} };

const stackRows = Math.ceil(cfg.stack.length / 8);
cards.stack = { w: 1280, h: 90 + stackRows * 152 + 10, alt: `Stack: ${cfg.stack.join(', ')}`, draw(c) {
  const { t } = c;
  head(c, 'ls stack/');
  cfg.stack.forEach((name, i) => {
    const x = 40 + (i % 8) * 151.5, y = 90 + Math.floor(i / 8) * 152;
    c.add(`<g ${c.at(0.2 + i * 0.1, 'flip')}><rect x="${r1(x)}" y="${y}" width="139" height="139" rx="14" fill="${t.sq[0]}"/>${logo(name, x + 43, y + 24, 53, t.accent)}`);
    c.text(x + 69.5, y + 115, name, { size: Math.min(20, Math.floor(125 / (name.length * 0.6))), anchor: 'middle' });
    c.add('</g>');
  });
} };

const STAT = { contributions: 'contribs', commits: 'commits', prs: 'PRs', issues: 'issues', stars: 'stars', repos: 'repos', followers: 'followers' };
cards.stats = { w: 630, h: 420, alt: `Stats: ${cfg.stats.map((k) => `${num(data.stats[k])} ${k}`).join(', ')}`, draw(c) {
  const { t } = c, slot = 550 / cfg.stats.length, max = 9;
  head(c, 'stats');
  cfg.stats.forEach((k, i) => {
    const v = data.stats[k], n = v ? Math.max(1, Math.min(max, Math.round(Math.log10(v + 1) * 2.7))) : 0, cx = 40 + slot * (i + 0.5);
    for (let b = 0; b < Math.max(n, 1); b++) c.add(`<rect x="${r1(cx - 32)}" y="${324 - b * 24}" width="64" height="20" rx="5" fill="${n ? t.sq[Math.min(4, 1 + Math.floor((b / max) * 4))] : t.sq[0]}" ${c.at(0.2 + i * 0.15 + b * 0.1, 'drop')}/>`);
    c.text(cx, 308 - (Math.max(n, 1) - 1) * 24, num(v), { size: 26, weight: 700, anchor: 'middle', attr: c.at(0.4 + i * 0.15 + n * 0.1, 'fade') });
    c.text(cx, 372, STAT[k], { size: 19, fill: t.dim, anchor: 'middle' });
  });
  if (data.sample) c.sampleLabel(); else c.text(40, 402, 'contributions and commits: last year', { size: 16, fill: t.dim });
} };

function shares() {
  const all = Object.entries(data.languages.sizes).sort((a, b) => b[1] - a[1]);
  const top = all.slice(0, 5), rest = all.slice(5).reduce((s, [, v]) => s + v, 0);
  if (rest) top.push(['Other', rest]);
  const sum = top.reduce((s, [, v]) => s + v, 0) || 1;
  const p = top.map(([name, v]) => ({ name, exact: (v / sum) * 100, n: Math.floor((v / sum) * 100) }));
  let left = 100 - p.reduce((s, x) => s + x.n, 0);
  for (const x of [...p].sort((a, b) => b.exact - b.n - (a.exact - a.n))) if (left-- > 0) x.n++;
  return p.filter((x) => x.n);
}
const langs = shares();
const basis = data.languages.basis === 'repos' ? '1 square = 1% of repos' : '1 square = 1% of code';
cards.languages = { w: 630, h: 420, alt: `Languages: ${langs.map((l) => `${l.name} ${l.n}%`).join(', ')}`, draw(c) {
  const { t } = c, pal = theme(c) === 'dark'
    ? ['#FF5A5E', '#E1141A', '#FFB3AB', '#9A1218', '#FBF3EC', '#5A3A3C'] : ['#E1141A', '#9A0B10', '#F08A80', '#4A0508', '#F7C6BF', '#B79A94'];
  head(c, 'languages');
  const seq = langs.flatMap((l, i) => Array(l.n).fill(i));
  seq.forEach((l, i) => {
    const x = 40 + (i % 10) * 29, y = 90 + Math.floor(i / 10) * 29;
    c.sq(x, y, 25, t.sq[0]);
    c.sq(x, y, 25, pal[l], c.at(0.2 + i * 0.02));
  });
  langs.forEach((l, i) => {
    const y = 112 + i * 44;
    c.sq(362, y - 18, 20, pal[i]);
    c.text(394, y, l.name, { size: 21 });
    c.text(592, y, l.n + '%', { size: 21, weight: 700, anchor: 'end' });
  });
  if (data.sample) c.sampleLabel(); else c.text(40, 402, basis, { size: 16, fill: t.dim });
} };

function streaks(days) {
  let best = [0, -1], start = 0;
  for (let i = 0; i <= days.length; i++) if (i === days.length || !days[i][2]) { if (i - start > best[1] - best[0] + 1) best = [start, i - 1]; start = i + 1; }
  let end = days.length - 1;
  if (end >= 0 && !days[end][2]) end--; // today may still be empty
  let from = end; while (from >= 0 && days[from][2]) from--;
  return { best, longest: Math.max(0, best[1] - best[0] + 1), current: end - from, from: from + 1, end };
}
const st = streaks(data.days);
cards.streak = { w: 1280, h: 330, alt: `${num(data.stats.contributions)} contributions in the last year. Current streak ${st.current} days, longest streak ${st.longest} days`, draw(c) {
  const { t } = c, D = data.days, off = new Date(D[0][0] + 'T00:00:00Z').getUTCDay();
  const weeks = Math.ceil((D.length + off) / 7), pitch = Math.min(17, 905 / weeks), s = r1(pitch * 0.82), y0 = 120;
  head(c, 'streak');
  let lastM = '', lastX = -99;
  D.forEach(([date, level], i) => {
    const w = Math.floor((i + off) / 7), x = 40 + w * pitch, y = y0 + ((i + off) % 7) * pitch * 1.0;
    const m = date.slice(0, 7);
    if (m !== lastM) { if (x - lastX > 50 && w < weeks - 2) { c.text(x, y0 - 14, new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }), { size: 17, fill: t.dim }); lastX = x; } lastM = m; }
    c.sq(x, y, s, t.sq[0]);
    if (level) c.sq(x, y, s, t.sq[level], c.at(0.1 + w * 0.025));
    if (st.longest > 1 && i >= st.best[0] && i <= st.best[1])
      c.add(`<rect x="${r1(x - 1)}" y="${r1(y - 1)}" width="${s + 2}" height="${s + 2}" rx="4" fill="none" stroke="${t.text}" stroke-width="2.4" ${c.at(2 + Math.min(2.4, st.longest * 0.1) * ((i - st.best[0]) / st.longest))}/>`);
  });
  c.sq(40, 272, 14, 'none', `stroke="${t.text}" stroke-width="2.4"`);
  c.text(64, 286, st.longest > 1 ? `longest streak, ${fmtDate(D[st.best[0]][0])} to ${fmtDate(D[st.best[1]][0])}` : 'no streak yet', { size: 19, fill: t.dim });
  const side = [[num(data.stats.contributions), 'contributions, last year'],
    [`${st.current} ${st.current === 1 ? 'day' : 'days'}`, st.current ? `current, since ${fmtDate(D[st.from][0])}` : 'current streak'],
    [`${st.longest} ${st.longest === 1 ? 'day' : 'days'}`, 'longest streak']];
  side.forEach(([a, b], i) => {
    c.text(980, 68 + i * 88, a, { size: 40, weight: 700, fill: i === 2 ? t.accent : t.text, attr: c.at(1 + i * 0.3, 'fade') });
    c.text(980, 95 + i * 88, b, { size: 18, fill: t.dim });
  });
  c.sampleLabel();
} };

cards['projects-title'] = { w: 1280, h: 92, alt: 'Projects', draw(c) { head(c, 'ls projects/'); for (let i = 0; i < 24; i++) c.sq(1240 - (24 - i) * 24, 36, 20, c.t.sq[[1, 0, 2, 3, 1, 4, 0, 2][i % 8]], c.at(0.2 + i * 0.06)); } };

cfg.projects.forEach((p, i) => {
  cards[`project-${i + 1}`] = { w: 630, h: 230, url: p.url, alt: `${p.name}: ${p.description}`, draw(c) {
    const { t } = c;
    c.sq(36, 38, 22, t.accent, c.at(0.2 + i * 0.2));
    c.text(74, 58, p.name, { size: 28, weight: 700 });
    c.text(36, 108, p.description, { size: Math.min(23, Math.floor(558 / (p.description.length * 0.6))), fill: t.dim, attr: c.at(0.4 + i * 0.2, 'fade') });
    let x = 36;
    c.add(`<circle cx="46" cy="176" r="9" fill="${t.sq[LANG[p.language] ?? 3]}"/>`);
    c.text(66, 183, p.language, { size: 20 });
    x = 66 + p.language.length * 12 + 26;
    p.tags.forEach((tag, j) => {
      const w = tag.length * 10.8 + 28;
      c.add(`<g ${c.at(0.7 + i * 0.2 + j * 0.15)}><rect x="${r1(x)}" y="157" width="${r1(w)}" height="38" rx="9" fill="${t.sq[0]}"/>`);
      c.text(x + w / 2, 182, tag, { size: 18, anchor: 'middle' });
      c.add('</g>');
      x += w + 12;
    });
  } };
});

cfg.links.forEach((l, i) => {
  cards[`link-${i + 1}`] = { w: 296, h: 84, url: l.url, alt: l.label, link: true, draw(c) {
    const total = 34 + 14 + l.label.length * 15.6, x = (296 - total) / 2;
    c.add(`<g ${c.at(0.2 + i * 0.2)}>${logo(l.icon, x, 25, 34, c.t.accent)}</g>`);
    c.text(x + 48, 51, l.label, { size: 26, weight: 700 });
  } };
});

cards.footer = { w: 1280, h: 170, alt: 'git push origin main. Everything up-to-date', draw(c) {
  head(c, 'git push origin main');
  const n = 50;
  for (let i = 0; i < n; i++) { c.sq(40 + i * 24, 84, 20, c.t.sq[0]); c.sq(40 + i * 24, 84, 20, c.t.sq[1 + Math.floor((i / n) * 4)], c.at(0.3 + i * 0.05)); }
  c.text(40, 144, 'Everything up-to-date', { size: 24, fill: c.t.dim, attr: c.at(3, 'fade') });
} };

// ---------- write ----------
const out = new URL('cards/', dir);
await mkdir(out, { recursive: true });
for (const f of await readdir(out)) if (f.endsWith('.svg')) await rm(new URL(f, out));
for (const [name, def] of Object.entries(cards)) for (const th of ['light', 'dark']) {
  const c = card(th, def.w, def.h, def.alt);
  def.draw(c);
  await writeFile(new URL(`${name}-${th}.svg`, out), await c.svg());
}

const pic = (name) => {
  const d = cards[name], width = d.link ? '23%' : d.w < 1280 ? '49%' : '100%';
  const p = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(d.alt)}"></picture>`;
  return d.url ? `<a href="${esc(d.url)}">${p}</a>` : p;
};
const pn = cfg.projects.map((_, i) => `project-${i + 1}`), ln = cfg.links.map((_, i) => `link-${i + 1}`);
const pairs = [];
for (let i = 0; i < pn.length; i += 2) pairs.push(pn.slice(i, i + 2));
const rows = [['header'], ['about'], ['stack'], ['stats', 'languages'], ['streak'], ['projects-title'], ...pairs, ln, ['footer']];
await writeFile(new URL('../README.md', dir), `<!-- Written by profile/render.mjs. Edit profile/config.json instead. -->\n${rows.filter((r) => r.length).map((r) => `<p align="center">\n${r.map(pic).join('\n')}\n</p>`).join('\n')}\n`);
console.log(`Drew ${Object.keys(cards).length * 2} cards${data.sample ? ' with sample data' : ''}.`);
