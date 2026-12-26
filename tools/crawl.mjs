// Crawl klubnika-malina.by through the Google Translate proxy (paced, resumable).
// Saves raw HTML of every internal page to .work/raw/pages/<hash>.html
// and a map in .work/raw/pages/index.json
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PROXY = 'https://klubnika--malina-by.translate.goog';
const Q = '_x_tr_sl=ru&_x_tr_tl=en&_x_tr_hl=en';
const OUT = '.work/raw/pages';
fs.mkdirSync(OUT, { recursive: true });

const indexPath = path.join(OUT, 'index.json');
let index = fs.existsSync(indexPath) ? JSON.parse(fs.readFileSync(indexPath, 'utf8')) : {};
const saveIndex = () => fs.writeFileSync(indexPath, JSON.stringify(index, null, 1));

const enc = (u) => encodeURI(decodeURI(u));
const hash = (u) => crypto.createHash('sha1').update(u).digest('hex').slice(0, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function normalizeUrl(href, base) {
  try {
    if (!href) return null;
    href = href.trim();
    if (href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) return null;
    let m = href.match(/^https?:\/\/translate\.google\.com\/website\?[^#]*?&u=([^&]+)/);
    if (m) href = decodeURIComponent(m[1]);
    href = href.replace(/^https?:\/\/(?:www\.)?klubnika--malina-by\.translate\.goog/i, '');
    let abs;
    if (/^https?:\/\//.test(href)) abs = new URL(href);
    else abs = new URL(href, base || 'https://klubnika-malina.by/');
    if (abs.hostname !== 'klubnika-malina.by' && abs.hostname !== 'www.klubnika-malina.by') return null;
    abs.hash = '';
    let p = abs.pathname.replace(/\?.*$/, '');
    return p;
  } catch (e) { return null; }
}

const isPage = (u) => {
  if (!u) return false;
  const p = u.split('?')[0].toLowerCase();
  if (/\.(jpg|jpeg|png|gif|webp|svg|ico|css|js|pdf|doc|docx|zip|xml|txt|mp4|avi|bmp)$/i.test(p)) return false;
  if (p.startsWith('/assets/')) return false;
  if (p.includes('?')) return false;
  return true;
};

let pauseUntil = 0;
let blockedHits = 0;

async function fetchPage(u) {
  const target = 'https://klubnika-malina.by' + enc(u);
  const url = 'https://translate.yandex.ru/translate?url=' + encodeURIComponent(target) + '&lang=ru-en';
  for (let i = 0; i < 8; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 40000);
      const r = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36' } });
      clearTimeout(t);
      const buf = Buffer.from(await r.arrayBuffer());
      const start = buf.toString('utf8', 0, 400).toLowerCase();
      if (r.status === 200 && buf.length > 500 && start.includes('<html')) return { ok: true, status: 200, buf };
      if (r.status === 404) return { ok: false, status: 404 };
      await sleep(1200 + i * 1200);
    } catch (e) { await sleep(1500 + i * 1200); }
  }
  return { ok: false, status: 0 };
}

function extractLinks(html, base) {
  const out = new Set();
  const re = /(?:href|src|action)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) {
    const h = m[1].replace(/&amp;/g, '&');
    const n = normalizeUrl(h, base);
    if (n) out.add(n);
  }
  const re2 = /https?:\/\/(?:klubnika-malina\.by|klubnika--malina-by\.translate\.goog)[^\s"'<>)]+/gi;
  while ((m = re2.exec(html))) {
    const n = normalizeUrl(m[0], base);
    if (n) out.add(n);
  }
  return [...out];
}

const queue = ['/'];
const seen = new Set();
let active = 0, done = 0;
const CONC = 3;

function enqueue(u) {
  if (!u || seen.has(u) || !isPage(u)) return;
  seen.add(u);
  queue.push(u);
}

async function worker() {
  while (true) {
    const u = queue.shift();
    if (u === undefined) {
      if (active === 0) return;
      await sleep(100);
      continue;
    }
    active++;
    const file = path.join(OUT, hash(u) + '.html');
    let ok = false;
    if (index[u] && index[u].ok && fs.existsSync(file)) {
      ok = true;
    } else {
      const res = await fetchPage(u);
      if (res.ok) {
        fs.writeFileSync(file, res.buf);
        index[u] = { ok: true, file, status: res.status, size: res.buf.length };
        ok = true;
        done++;
        if (done % 25 === 0) console.log(`fetched ${done} queue=${queue.length} active=${active}`);
      } else {
        index[u] = { ok: false, status: res.status };
      }
      saveIndex();
      await sleep(350);
    }
    if (ok) {
      const html = fs.readFileSync(file, 'utf8');
      for (const l of extractLinks(html, 'https://klubnika-malina.by/')) enqueue(l);
    }
    active--;
  }
}

console.log('start crawl');
await Promise.all(Array.from({ length: CONC }, () => worker()));
saveIndex();
const okCount = Object.values(index).filter((v) => v.ok).length;
const failCount = Object.values(index).filter((v) => !v.ok).length;
console.log(`DONE ok=${okCount} fail=${failCount} total=${Object.keys(index).length}`);
