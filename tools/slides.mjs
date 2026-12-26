// Extract the original home page slider photos (MySlider data file) -> webp + data/slides.json
import fs from 'node:fs';
import sharp from 'sharp';

const src = fs.readFileSync('.work/raw/slider2.js', 'utf8');
const s = src.indexOf('{');
const j = JSON.parse(src.slice(s, src.lastIndexOf('}') + 1));
fs.mkdirSync('site/assets/media', { recursive: true });
const out = [];
let i = 0;
for (const item of j.data) {
  const m = /^data:image\/(\w+);base64,(.*)$/.exec(item.image || '');
  if (!m) continue;
  const buf = Buffer.from(m[2], 'base64');
  const name = `slide-${String(++i).padStart(2, '0')}.webp`;
  await sharp(buf).resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 82 }).toFile('site/assets/media/' + name);
  out.push({ local: '/assets/media/' + name, w: item.width, h: item.height });
}
fs.writeFileSync('data/slides.json', JSON.stringify(out, null, 1));
console.log('slides:', out.length);
