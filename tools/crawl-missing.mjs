// Fetch missing pages (from .work/missing.txt) via the Google Translate proxy, paced with backoff on captcha (302).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const OUT = '.work/raw/pages';
const indexPath = path.join(OUT, 'index.json');
let index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const saveIndex = () => fs.writeFileSync(indexPath, JSON.stringify(index, null, 1));
const hash = (u) => crypto.createHash('sha1').update(u).digest('hex').slice(0, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROXY = 'https://klubnika--malina-by.translate.goog';
const Q = '_x_tr_sl=ru&_x_tr_tl=en&_x_tr_hl=en';

let pauseUntil = 0;
let blockedHits = 0;
async function fetchPage(u) {
  const url = PROXY + encodeURI(decodeURI(u)) + '?' + Q;
  for (let attempt = 0; attempt < 10; attempt++) {
    const w = pauseUntil - Date.now();
    if (w > 0) await sleep(w);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 40000);
      const r = await fetch(url, { signal: ctrl.signal, redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124 Safari/537.36' } });
      clearTimeout(t);
      if (r.status >= 300 && r.status < 400) {
        blockedHits++;
        const pause = Math.min(45000 + blockedHits * 30000, 240000);
        pauseUntil = Date.now() + pause;
        console.log(`BLOCKED ${r.status} pause ${Math.round(pause / 1000)}s`);
        await sleep(pause + 1500);
        continue;
      }
      const buf = Buffer.from(await r.arrayBuffer());
      const head = buf.toString('utf8', 0, 400).toLowerCase();
      if (r.status === 200 && buf.length > 500 && head.includes('<html')) { blockedHits = 0; return { ok: true, status: 200, buf }; }
      if (r.status === 404) return { ok: false, status: 404, dead: true };
      await sleep(2000 + attempt * 1500);
    } catch (e) { await sleep(2500 + attempt * 1500); }
  }
  return { ok: false, status: 0 };
}

let list = fs.readFileSync('.work/missing.txt', 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
list = list.filter((u) => !(index[u] && (index[u].ok || index[u].dead)));
console.log('to fetch:', list.length);
let qi = 0, done = 0, fail = 0;
async function worker() {
  while (qi < list.length) {
    const u = list[qi++];
    const file = path.join(OUT, hash(u) + '.html');
    const res = await fetchPage(u);
    if (res.ok) {
      fs.writeFileSync(file, res.buf);
      index[u] = { ok: true, file, status: 200, size: res.buf.length };
      done++;
    } else {
      index[u] = { ok: false, status: res.status, dead: !!res.dead };
      fail++;
    }
    saveIndex();
    if ((done + fail) % 5 === 0) console.log(`done=${done} fail=${fail} left=${list.length - qi}`);
    await sleep(900);
  }
}
await Promise.all([worker(), worker()]);
console.log(`MISSING DONE ok=${done} fail=${fail}`);
