// Parse crawled pages into structured data: data/pages.json + data/images.json
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://klubnika-malina.by';
const idx = JSON.parse(fs.readFileSync('.work/raw/pages/index.json', 'utf8'));

export function cleanLinks(s) {
  if (!s) return s;
  s = s.replace(/&amp;/g, '&');
  s = s.replace(/https?:\/\/translated\.turbopages\.org\/proxy_[a-z]+\/[^\/"'\s<>]+\/https\/([^"'\s<>]+)/gi, (m, rest) => 'https://' + rest);
  s = s.replace(/https?:\/\/translate\.google\.com\/website\?[^"'\s>]*?&u=([^"'&\s>]+)/g, (m, u) => {
    try { return decodeURIComponent(u); } catch { return u; }
  });
  s = s.replace(/https?:\/\/translated\.turbopages\.org\/proxy_u\/[^/"'\s>]+\/https\/klubnika-malina\.by/gi, '');
  s = s.replace(/https?:\/\/(?:www\.)?klubnika--malina-by\.translate\.goog/gi, '');
  s = s.replace(/([?&])_x_tr_[a-z]+=[^&"'#\s>]*/g, '$1');
  s = s.replace(/\?&/g, '?').replace(/&+/g, '&').replace(/\?(_x_tr|&|")/g, (m) => m[0]);
  s = s.replace(/(href|src)="([^"]*)\?(?:_x_tr[^"]*)?"/gi, '$1="$2"');
  s = s.replace(/(href|src)="([^"]*)&"/gi, '$1="$2"');
  s = s.replace(/https?:\/\/klubnika-malina\.by(?=\/)/gi, '');
  return s;
}

const stripTags = (s) => s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

let CURRENT_PAGE = '/';
function pageDir() {
  const u = CURRENT_PAGE;
  if (u.endsWith('/')) return u;
  const i = u.lastIndexOf('/');
  return i >= 0 ? u.slice(0, i + 1) : '/';
}

function resolveUrl(src, base = SITE + '/') {
  try {
    src = src.trim().replace(/&amp;/g, '&');
    src = src.replace(/https?:\/\/translated\.turbopages\.org\/proxy_[a-z]+\/[^\/"'\s<>]+\/https\/([^"'\s<>]+)/gi, (m, rest) => 'https://' + rest);
    if (!src) return null;
    if (/^(data:|javascript:|mailto:|tel:|#)/i.test(src)) return src;
    const u = new URL(src, base);
    if (u.hostname === 'klubnika-malina.by' || u.hostname === 'www.klubnika-malina.by') {
      let p = decodeURIComponent(u.pathname);
      const dir = pageDir();
      if (dir !== '/' && p.startsWith(encodeURI(dir)) ) p = p.slice(encodeURI(dir).length);
      else if (dir !== '/' && p.startsWith(dir)) p = p.slice(dir.length);
      if (!p.startsWith('/')) p = '/' + p;
      if (p.startsWith('/assets/') || /\.(jpg|jpeg|png|gif|webp|svg|ico|JPG|JPEG|PNG)$/i.test(p)) return SITE + p;
      return p;
    }
    return u.href;
  } catch { return src; }
}

const images = new Map(); // original url -> true
function regImg(url) {
  if (!url || url.startsWith('data:')) return url;
  images.set(url, true);
  return url;
}

// ---------- rich HTML sanitizer ----------
const ALLOW = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'h5', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'hr', 'figure', 'figcaption', 'img', 'a', 'div']);
const UNWRAP = new Set(['span', 'font', 'center', 'section', 'article', 'header', 'footer', 'big', 'small', 'mark', 'label']);
const DROP_CONTENT = new Set(['script', 'style', 'noscript', 'svg', 'iframe', 'object', 'embed']);

function sanitize(html) {
  html = cleanLinks(html);
  const out = [];
  const stack = [];
  const yt = [];
  const forms = [];
  let i = 0;
  const re = /<!--[\s\S]*?-->|<![^>]*>|<\/?([a-zA-Z][a-zA-Z0-9]*)[^>]*?(\/?)>/g;
  let last = 0;
  let m;
  const text = (t) => { if (t) out.push(t.replace(/<(?![a-zA-Z/!])/g, '&lt;')); };

  while ((m = re.exec(html))) {
    text(html.slice(last, m.index));
    last = re.lastIndex;
    const full = m[0];
    if (full.startsWith('<!--') || full.startsWith('<!')) continue;
    const tag = (m[1] || '').toLowerCase();
    const closing = full.startsWith('</');
    const selfClose = !!m[2] || tag === 'br' || tag === 'hr' || tag === 'img';
    if (!tag) continue;

    if (tag === 'form') {
      const closeIdx = html.toLowerCase().indexOf('</form>', last);
      if (closeIdx > -1) {
        const rawForm = html.slice(m.index, closeIdx + 7);
        forms.push(sanitizeForm(rawForm));
        out.push(`\u0000FORM${forms.length - 1}\u0000`);
        last = closeIdx + 7;
        re.lastIndex = last;
      }
      continue;
    }
    if (tag === 'iframe') {
      const srcM = full.match(/src\s*=\s*["']([^"']+)["']/i);
      if (srcM) {
        let src = cleanLinks(srcM[1]).replace(/&amp;/g, '&');
        const idM = src.match(/(?:youtube\.com\/(?:embed\/|watch\?v=)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
        const wM = full.match(/width\s*=\s*["']?(\d+)/i);
        const hM = full.match(/height\s*=\s*["']?(\d+)/i);
        const titleM = full.match(/title\s*=\s*["']([^"']*)["']/i);
        if (idM) {
          const ratio = (wM && hM && +hM[1] > +wM[1] * 1.15) ? 'portrait' : 'landscape';
          yt.push({ id: idM[1], title: titleM ? titleM[1] : '', ratio, src });
          out.push(`\u0000YT${yt.length - 1}\u0000`);
        }
      }
      // skip inner content until </iframe> if any
      const closeIdx = html.toLowerCase().indexOf('</iframe>', last);
      if (closeIdx > -1 && !full.endsWith('/>')) { last = closeIdx + 9; re.lastIndex = last; }
      continue;
    }
    if (DROP_CONTENT.has(tag)) {
      if (!closing && !selfClose) {
        const ci = html.toLowerCase().indexOf('</' + tag, last);
        if (ci > -1) { const ce = html.indexOf('>', ci); last = ce + 1; re.lastIndex = last; }
      }
      continue;
    }
    if (UNWRAP.has(tag) || !ALLOW.has(tag)) {
      if (tag === 'div' && !closing) out.push('\n');
      continue;
    }
    if (closing) {
      // pop to matching tag
      const idx = stack.lastIndexOf(tag);
      if (idx > -1) {
        while (stack.length > idx) { const t = stack.pop(); out.push(`</${t}>`); }
      }
      continue;
    }
    if (tag === 'img') {
      const srcM = full.match(/src\s*=\s*["']([^"']*)["']/i);
      const altM = full.match(/alt\s*=\s*["']([^"']*)["']/i);
      let src = srcM ? srcM[1] : '';
      if (!src.trim()) continue;
      src = resolveUrl(src);
      if (!src || src.startsWith('data:')) continue;
      regImg(src);
      out.push(`<img src="${src}" alt="${altM ? altM[1].replace(/"/g, '') : ''}" loading="lazy" decoding="async">`);
      continue;
    }
    if (tag === 'a') {
      const hrefM = full.match(/href\s*=\s*["']([^"']*)["']/i);
      let href = hrefM ? cleanLinks(hrefM[1]).replace(/&amp;/g, '&') : '';
      href = resolveUrl(href);
      if (!href) continue;
      const ext = /^https?:\/\//.test(href);
      out.push(`<a href="${href}"${ext ? ' target="_blank" rel="noopener"' : ''}>`);
      stack.push('a');
      continue;
    }
    if (tag === 'p' || tag === 'div') {
      while (stack.includes('p')) { const t = stack.pop(); out.push(`</${t}>`); }
      out.push('<p>');
      if (!selfClose) stack.push('p');
      continue;
    }
    if (tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'ul' || tag === 'ol' || tag === 'table' || tag === 'blockquote') {
      while (stack.includes('p')) { const t = stack.pop(); out.push(`</${t}>`); }
    }
    if (tag === 'li') { while (stack.length && stack[stack.length - 1] === 'li') { stack.pop(); out.push('</li>'); } }
    if (tag === 'tr' || tag === 'td' || tag === 'th') { while (stack.length && ['td', 'th', 'tr'].includes(stack[stack.length - 1]) && stack[stack.length - 1] !== tag) { const t = stack.pop(); out.push(`</${t}>`); } }
    if (selfClose) { out.push(`<${tag}>`); continue; }
    out.push(`<${tag}>`);
    stack.push(tag);
  }
  text(html.slice(last));
  while (stack.length) { const t = stack.pop(); out.push(`</${t}>`); }
  let res = out.join('');
  res = res.replace(/<p>\s*(&nbsp;|\s|<br>)*<\/p>/gi, '');
  res = res.replace(/\n{2,}/g, '\n');
  res = res.replace(/<p>[ \t]*<p>/g, '<p>').replace(/<\/p>[ \t]*<\/p>/g, '</p>');
  return { html: res.trim(), yt, forms };
}

function sanitizeForm(raw) {
  raw = raw.replace(/<script[\s\S]*?<\/script>/gi, '');
  raw = raw.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '');
  raw = raw.replace(/action\s*=\s*("[^"]*"|'[^']*')/gi, 'action="#"');
  raw = raw.replace(/&nbsp;/g, ' ');
  return raw.trim();
}

// ---------- page parsers ----------
function extractBreadcrumbs(content) {
  const m = content.match(/<ol[^>]*class="breadcrumb"[^>]*>([\s\S]*?)<\/ol>/i);
  if (!m) return [];
  const items = [];
  const re = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let x;
  while ((x = re.exec(m[1]))) {
    const hrefM = x[1].match(/href="([^"]*)"/i);
    const txt = stripTags(cleanLinks(x[1]));
    if (!txt) continue;
    items.push({ text: txt, href: hrefM ? resolveUrl(cleanLinks(hrefM[1]).replace(/&amp;/g, '&')) : null });
  }
  return items;
}

function parseProduct(url, content) {
  const crumbs = extractBreadcrumbs(content);
  let titleM = content.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
  const title = titleM ? stripTags(cleanLinks(titleM[1])) : '';
  // gallery
  const gallery = [];
  let imgBlock = '';
  const ibStart = content.search(/<div[^>]*class="img"[^>]*>/i);
  if (ibStart > -1) {
    const tdIdx = content.search(/class="textdesc"/i);
    imgBlock = content.slice(ibStart, tdIdx > -1 ? tdIdx : undefined);
  }
  const imgRe = /<img[^>]+src="([^"]*)"/gi;
  let im;
  while ((im = imgRe.exec(imgBlock))) {
    let src = im[1].trim();
    if (!src) continue;
    src = resolveUrl(src);
    if (src && !src.startsWith('data:')) { regImg(src); gallery.push(src); }
  }
  // text description
  const tdIdx = content.search(/class="textdesc"/i);
  let descRaw = '';
  if (tdIdx > -1) {
    const openEnd = content.indexOf('>', tdIdx);
    descRaw = content.slice(openEnd + 1);
  }
  const { html: contentHtml, yt, forms } = sanitize(descRaw);
  return { title, crumbs, gallery, contentHtml, videos: yt, forms };
}

function parseCategory(url, content) {
  const crumbs = extractBreadcrumbs(content);
  // remove breadcrumb from content
  let body = content.replace(/<ol[^>]*class="breadcrumb"[^>]*>[\s\S]*?<\/ol>/i, '');
  const items = [];
  const parts = body.split(/<div[^>]*class="rounded"[^>]*>/i);
  const head = parts[0] || '';
  for (let k = 1; k < parts.length; k++) {
    const chunk = parts[k];
    const titleM = chunk.match(/<a[^>]*class="title"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i)
      || chunk.match(/<h2[^>]*>[\s\S]*?<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!titleM) continue;
    const href = resolveUrl(cleanLinks(titleM[1]).replace(/&amp;/g, '&'));
    const title = stripTags(cleanLinks(titleM[2]));
    let img = null;
    const imgM = chunk.match(/<img[^>]+src="([^"]+)"/i);
    if (imgM && imgM[1].trim()) {
      img = resolveUrl(imgM[1]);
      if (img && !img.startsWith('data:')) regImg(img); else img = null;
    }
    // anons: block between strawberry_block and readmore
    let raw = chunk;
    const blkStart = chunk.search(/id="straw_block"/i);
    if (blkStart > -1) raw = chunk.slice(chunk.indexOf('>', blkStart) + 1);
    raw = raw.replace(/<a[^>]*class="readmore_link"[^>]*>[\s\S]*?<\/a>/gi, '');
    raw = raw.replace(/<\/div>[\s\S]*$/i, '');
    const { html: anons } = sanitize(raw);
    const rm = chunk.match(/<a[^>]*class="readmore_link"[^>]*href="([^"]*)"/i);
    items.push({ title, href: rm ? resolveUrl(cleanLinks(rm[1]).replace(/&amp;/g, '&')) : href, img, anons });
  }
  // trailing text: after last card's closing. Approximate: take the end of the last part after its strawberry block content
  let trailingRaw = '';
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    // content after the readmore link of the last card
    const rmIdx = last.search(/class="readmore_link"/i);
    if (rmIdx > -1) {
      let p = last.indexOf('</a>', rmIdx);
      let rest = p > -1 ? last.slice(p + 4) : '';
      // strip a few closing wrappers at start
      rest = rest.replace(/^(\s*<\/?[a-z]+[^>]*>\s*){0,8}/i, (mm) => mm);
      trailingRaw = rest;
    }
  }
  const { html: trailing, yt } = sanitize(trailingRaw);
  const headSan = sanitize(head);
  return { crumbs, items, trailingHtml: trailing, headHtml: headSan.html, videos: yt, forms: [...headSan.forms] };
}

function parseStatic(url, content) {
  const crumbs = extractBreadcrumbs(content);
  let body = content.replace(/<ol[^>]*class="breadcrumb"[^>]*>[\s\S]*?<\/ol>/i, '');
  const { html, yt, forms } = sanitize(body);
  return { crumbs, contentHtml: html, videos: yt, forms };
}

function meta(html) {
  const t = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  const d = (html.match(/<meta[^>]+name=["']description["'][^>]*>/i) || [''])[0];
  const k = (html.match(/<meta[^>]+name=["']keywords["'][^>]*>/i) || [''])[0];
  const g = (re, s) => { const m = s.match(re); return m ? m[1].trim() : ''; };
  return {
    title: stripTags(t),
    description: g(/content\s*=\s*["']([^"']*)["']/i, d),
    keywords: g(/content\s*=\s*["']([^"']*)["']/i, k),
  };
}

// ---------- main ----------
const pages = {};
const CATS = new Set();
for (const [url, info] of Object.entries(idx)) {
  if (!info.ok) continue;
  if (/&amp;|&anno|%26|\?(?!.*_x_tr)/.test(url)) continue;
  if (['/expand', '/send', '/close', '/contacts.html', '/duplicate-of-video-sortov.html', '/sitemap.xml.html'].includes(url)) continue;
  const file = info.file;
  if (!fs.existsSync(file)) continue;
  let html = fs.readFileSync(file, 'utf8');
  try { CURRENT_PAGE = decodeURIComponent(url); } catch { CURRENT_PAGE = url; }
  html = html.replace(/<script[\s\S]*?<\/script>/gi, (m) => m.includes('mysliderconstructor2') ? m : '');
  const m = meta(html);
  const start = html.search(/<div[^>]*id="contwrap"[^>]*>/i);
  const end = html.search(/<div[^>]*id="footer"[^>]*>/i);
  if (start === -1) {
    // maybe special page (404 etc.)
    pages[url] = { url, type: 'static', ...m, crumbs: [], contentHtml: sanitize(html).html, images: [] };
    continue;
  }
  let content = html.slice(start, end > start ? end : html.length);
  content = content.replace(/^<div[^>]*id="contwrap"[^>]*>/i, '');
  let page;
  if (url === '/') page = { type: 'home', ...parseHome(html, content) };
  else if (/class="textdesc"/i.test(content)) page = { type: 'product', ...parseProduct(url, content) };
  else if (/id="strawberry_content"/i.test(content)) page = { type: 'category', ...parseCategory(url, content) };
  else page = { type: 'static', ...parseStatic(url, content) };
  // collect all image urls mentioned
  const imgs = [];
  const all = JSON.stringify(page);
  for (const u of images.keys()) imgs.push(u);
  pages[url] = { url, ...m, ...page };
}

function parseHome(html, content) {
  // Home: keep sanitized content; slider images come from the myslider data file (handled separately)
  const crumbs = [];
  const { html: h, yt, forms } = sanitize(content);
  return { crumbs, contentHtml: h, videos: yt, forms };
}

fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/pages.json', JSON.stringify(pages, null, 1));
fs.writeFileSync('data/images.json', JSON.stringify([...images.keys()]));
const types = {};
for (const p of Object.values(pages)) types[p.type] = (types[p.type] || 0) + 1;
console.log('pages parsed:', Object.keys(pages).length, types, 'images:', images.size);
