// Fetch missing pages from the Wayback Machine (nearest 2026 snapshot, then any snapshot).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const OUT = '.work/raw/pages';
const indexPath = path.join(OUT, 'index.json');
let index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const saveIndex = () => fs.writeFileSync(indexPath, JSON.stringify(index, null, 1));
const hash = (u) => crypto.createHash('sha1').update(u).digest('hex').slice(0, 16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const enc = (u) => encodeURI(decodeURI(u));

async function wb(url, ts) {
  for (let i = 0; i < 3; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 45000);
      const r = await fetch(`https://web.archive.org/web/${ts}id_/https://klubnika-malina.by${enc(url)}`, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124 Safari/537.36' } });
      clearTimeout(t);
      if (r.status === 200) {
        const buf = Buffer.from(await r.arrayBuffer());
        const head = buf.toString('utf8', 0, 6000).toLowerCase();
        if (buf.length > 1000 && head.includes('</html>') && (head.includes('contwrap') || head.includes('strawberry_content') || head.includes('klubnika'))) return { ok: true, buf, final: r.url };
        return { ok: false, status: 'bad' };
      }
      if (r.status === 404) return { ok: false, status: 404 };
      await sleep(2500 + i * 2000);
    } catch { await sleep(2500 + i * 2000); }
  }
  return { ok: false, status: 0 };
}

let list = fs.readFileSync('.work/missing.txt', 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
list = list.filter((u) => !(index[u] && index[u].ok));
console.log('wb to fetch:', list.length);
let done = 0, fail = 0;
for (const u of list) {
  const file = path.join(OUT, hash(u) + '.html');
  let res = await wb(u, '2026');
  if (!res.ok && res.status === 404) res = await wb(u, '2025');
  if (!res.ok) res = await wb(u, '2');
  if (res.ok) {
    fs.writeFileSync(file, res.buf);
    index[u] = { ok: true, file, status: 200, size: res.buf.length, wb: true };
    done++;
    console.log('OK', u, res.buf.length, res.final);
  } else {
    if (!index[u]) index[u] = { ok: false, status: res.status, dead: res.status === 404 };
    fail++;
    console.log('FAIL', u, res.status);
  }
  saveIndex();
  await sleep(600);
}
console.log(`WB DONE ok=${done} fail=${fail}`);
