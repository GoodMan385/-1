// Copy CSS / JS / vendor libraries / favicon into ./site/assets
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };

cp('src/css/main.css', 'site/assets/css/main.css');
cp('src/js/app.js', 'site/assets/js/app.js');
cp('src/js/hero3d.js', 'site/assets/js/hero3d.js');
cp('src/media/hero-berry.webp', 'site/assets/media/hero-berry.webp');
cp('node_modules/gsap/dist/gsap.min.js', 'site/assets/vendor/gsap.min.js');
cp('node_modules/gsap/dist/ScrollTrigger.min.js', 'site/assets/vendor/ScrollTrigger.min.js');

// favicon (original site favicon, converted to webp + png)
const favSrc = '.work/imgcache/favicon';
try {
  if (!fs.existsSync(favSrc)) {
    const r = await fetch('https://klubnika--malina-by.translate.goog/assets/templates/klubnika/img/favicon.png?_x_tr_sl=ru&_x_tr_tl=en&_x_tr_hl=en');
    if (r.ok) fs.writeFileSync(favSrc, Buffer.from(await r.arrayBuffer()));
  }
  if (fs.existsSync(favSrc)) {
    const buf = fs.readFileSync(favSrc);
    fs.mkdirSync('site/assets/media', { recursive: true });
    await sharp(buf).resize(64, 64, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90 }).toFile('site/assets/media/favicon.webp');
    await sharp(buf).resize(64, 64, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile('site/assets/media/favicon.png');
  }
} catch (e) { console.log('favicon skipped:', String(e).slice(0, 80)); }
console.log('assets copied');
