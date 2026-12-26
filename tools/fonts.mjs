// Download needed font subsets (cyrillic + latin) and build local fonts.css
import fs from 'node:fs';
import path from 'node:path';

const css = fs.readFileSync('.work/fonts/fonts.css', 'utf8');
const outDir = 'site/assets/fonts';
fs.mkdirSync(outDir, { recursive: true });

const blocks = css.split('/*').slice(1);
const keep = [];
let n = 0;
for (const b of blocks) {
  const m = b.match(/^([^\n*]*)\*\/\s*([\s\S]*?})/);
  if (!m) continue;
  const subset = m[1].trim();
  let body = m[2];
  if (!/cyrillic/.test(subset) && !/^latin/.test(subset)) continue;
  const urlM = body.match(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/);
  if (!urlM) continue;
  const url = urlM[1];
  let name = `${subset.replace(/\s+/g, '-')}-${n++}-${path.basename(url)}`;
  const dest = path.join(outDir, name);
  if (!fs.existsSync(dest)) {
    const r = await fetch(url);
    if (!r.ok) continue;
    fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  }
  body = body.replace(url, `./${name}`);
  keep.push(body.trim());
}
fs.writeFileSync(path.join(outDir, 'fonts.css'), keep.join('\n') + '\n');
console.log('font faces kept:', keep.length);
