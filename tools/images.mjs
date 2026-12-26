// Download all original images (via the Google Translate proxy, Wayback fallback),
// convert them to WebP with sharp and write data/media.json (url -> local path).
// Block-aware: on 302 (captcha) it pauses and retries later instead of failing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const SITE = 'https://klubnika-malina.by';
const CACHE = '.work/imgcache';
const OUT = 'site/assets/media';
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync('data', { recursive: true });

const urls = JSON.parse(fs.readFileSync('data/images.json', 'utf8'));
const mediaPath = 'data/media.json';
let media = fs.existsSync(mediaPath) ? JSON.parse(fs.readFileSync(mediaPath, 'utf8')) : {};
// reset hard failures so they are retried
for (const k of Object.keys(media)) { if (media[k] && media[k].ok === false && media[k].err === undefined) delete media[k]; }
const saveMedia = () => fs.writeFileSync(mediaPath, JSON.stringify(media, null, 0));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha1 = (b) => crypto.createHash('sha1').update(b).digest('hex');

let pauseUntil = 0;
let blocked = 0;

async function fetchBuf(url) {
  for (let i = 0; i < 8; i++) {
    const w = pauseUntil - Date.now();
    if (w > 0) await sleep(w);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, { signal: ctrl.signal, redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124 Safari/537.36' } });
      clearTimeout(t);
      if (r.status >= 300 && r.status < 400) {
        blocked++;
        const pause = Math.min(60000 + blocked * 30000, 300000);
        pauseUntil = Date.now() + pause;
        console.log(`IMG BLOCKED ${r.status} -> pause ${Math.round(pause / 1000)}s`);
        await sleep(pause);
        continue;
      }
      if (r.status === 404 || r.status === 410) return { dead: true };
      if (r.status === 200) {
        const buf = Buffer.from(await r.arrayBuffer());
        const ct = r.headers.get('content-type') || '';
        if (buf.length > 200 && (/image\//.test(ct) || /\.(jpg|jpeg|png|gif|webp|bmp)/i.test(url)) && !ct.includes('text/html')) { blocked = 0; return buf; }
      }
      await sleep(1000 + i * 1000);
    } catch { await sleep(1000 + i * 1000); }
  }
  return null;
}

async function getImage(url) {
  if (media[url] && (media[url].ok || media[url].remote || media[url].dead || media[url].err)) return media[url];
  if (!url.startsWith(SITE + '/') && !url.startsWith('/')) {
    media[url] = { remote: true, local: url };
    return media[url];
  }
  const p = url.startsWith('http') ? url.slice(SITE.length) : url;
  const key = sha1(p).slice(0, 16);
  const cacheFile = path.join(CACHE, key);
  let buf = null;
  if (fs.existsSync(cacheFile)) buf = fs.readFileSync(cacheFile);
  let dead = false;
  if (!buf) {
    const tg = 'https://klubnika--malina-by.translate.goog' + encodeURI(decodeURI(p)) + '?_x_tr_sl=ru&_x_tr_tl=en&_x_tr_hl=en';
    const res = await fetchBuf(tg);
    if (res && res.dead) dead = true;
    else if (res) { buf = res; fs.writeFileSync(cacheFile, buf); }
  }
  if (dead || !buf) {
    // wayback fallback
    const wb = await (async () => {
      try {
        const r = await fetch('https://web.archive.org/web/2026id_/' + encodeURI(SITE + p), { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (r.status === 200) {
          const ct = r.headers.get('content-type') || '';
          if (/image\//.test(ct)) { const b = Buffer.from(await r.arrayBuffer()); return b; }
        }
      } catch {}
      return null;
    })();
    if (wb) { buf = wb; fs.writeFileSync(cacheFile, buf); }
    else { media[url] = dead ? { ok: false, dead: true } : { ok: false }; return media[url]; }
  }
  try {
    const m = sha1(buf).slice(0, 12);
    const outName = m + '.webp';
    const outFile = path.join(OUT, outName);
    const meta = await sharp(buf, { failOn: 'none' }).metadata();
    const isGif = /\.gif$/i.test(p) || meta.format === 'gif';
    const maxW = /gallery\/(1|2|3)\//.test(p) ? 900 : 1400;
    if (!fs.existsSync(outFile)) {
      await sharp(buf, { failOn: 'none', animated: isGif })
        .rotate()
        .resize({ width: Math.min(maxW, meta.width || maxW), withoutEnlargement: true })
        .webp({ quality: 78, effort: 4 })
        .toFile(outFile);
    }
    media[url] = { ok: true, local: '/assets/media/' + outName, w: meta.width, h: meta.height };
  } catch (e) {
    media[url] = { ok: false, err: String(e).slice(0, 80) };
  }
  return media[url];
}

const todo = urls.filter((u) => !media[u] || (!media[u].ok && !media[u].remote && !media[u].dead && !media[u].err));
console.log('images todo:', todo.length, 'known:', Object.keys(media).length);
let done = 0, fail = 0, qi = 0;
async function worker() {
  while (qi < todo.length) {
    const u = todo[qi++];
    const r = await getImage(u);
    if (r.ok || r.remote) done++; else fail++;
    if ((done + fail) % 40 === 0) { saveMedia(); console.log(`img ${done} ok / ${fail} fail / ${todo.length}`); }
    await sleep(140);
  }
}
await Promise.all(Array.from({ length: 3 }, () => worker()));
saveMedia();
console.log(`IMAGES DONE ok=${done} fail=${fail}`);
