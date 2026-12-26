// Build the premium static site into ./site from data/pages.json + data/media.json
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const SITE = 'https://klubnika-malina.by';
const OUT = 'site';
const pages = JSON.parse(fs.readFileSync('data/pages.json', 'utf8'));
const media = fs.existsSync('data/media.json') ? JSON.parse(fs.readFileSync('data/media.json', 'utf8')) : {};

const NAV = [
  ['ГЛАВНАЯ', '/'],
  ['ПРАЙС (наличие и цены)', '/prajs-list/'],
  ['УСЛОВИЯ РЕАЛИЗАЦИИ', '/usloviya-realizaczii.html'],
  ['ЗАКАЗАТЬ САЖЕНЦЫ', '/zakaz.html'],
  ['ПОЛУЧИТЬ ЗАКАЗ В МИНСКЕ', '/zakaz-vminske.html'],
  ['ОПЛАТА И ДОСТАВКА', '/oplata.html'],
  ['АГРОТЕХНИКА', '/agrotexnika/'],
  ['КОНТАКТЫ', '/kontakty.html'],
];
const CATALOG = [
  ['КИТАЙСКИЕ И ЯПОНСКИЕ СОРТА КЛУБНИКИ', '/kitajskie-i-yaponskie-sorta-klubniki/'],
  ['------- КЛУБНИКА КСД -------Раннего срока созревания', '/klubnika-ksd-rs/'],
  ['----- КЛУБНИКА КСД ----- Среднего срока созревания', '/ksd-srednie-sorta/'],
  ['----- КЛУБНИКА КСД -----Позднего срока созревания', '/klubnika.-pozdnie-sorta/'],
  ['----- КЛУБНИКА НСД ----- Ремонтантная', '/klubnika-nsd-rem/'],
  ['----------- МАЛИНА --------- Летнего срока созревания', '/malina-letnyaya/'],
  ['-------- МАЛИНА ------- Ремонтантная', '/malina/'],
  ['-------- ЕЖЕВИКА --------', '/ezhevika/'],
  ['---- СМОРОДИНА ---- красная и белая', '/smorodina/'],
  ['------ СМОРОДИНА ----- черная', '/smorodin/'],
  ['----- КРЫЖОВНИК -----', '/kryzhovnik/'],
  ['----- ГОЛУБИКА -------', '/golubika/'],
  ['----- ЖИМОЛОСТЬ ------', '/zhimolost-funduk/'],
  ['------- ИРГА КАНАДСКАЯ ------', '/ezhevika-remontantnaya/'],
  ['------- КЛЮКВА --------', '/klukva/'],
  ['----- ФУНДУК ------', '/funduk/'],
  ['Условные обозначения клубники', '/duplicate-of-smi-o-nas.html'],
];
const PHONES = [['+375 (29) 319-27-28', '+375293192728', 'Светлана'], ['+375 (29) 828-62-06', '+375298286206', 'Ольга']];
const EMAIL = 'svetlana4978@mail.ru';
const EMAIL2 = 'svetlana-malina@tut.by';
const SOCIALS = [
  ['Telegram', 'https://t.me/tatur88'],
  ['Instagram', 'https://www.instagram.com/svetlana.tatyr/'],
  ['OK', 'https://ok.ru/'],
  ['YouTube', 'https://www.youtube.com/channel/UCJDl5pNMWt7C_rPc--XmyfA'],
  ['VK', 'https://vk.com/club131117510'.replace('131117510', '131117412')],
];

const esc = (s) => String(s == null ? '' : s).replace(/&(?!(amp|lt|gt|quot|#\d+|#x[0-9a-f]+);)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => String(s == null ? '' : s).replace(/"/g, '&quot;').replace(/</g, '&lt;');

// ---------- URL / asset helpers ----------
const KNOWN = new Set(Object.keys(pages));
function href(p) {
  if (!p) return '#';
  return encodeURI(decodeURI(p)).replace(/#/g, '%23').replace(/\?/g, '%3F');
}
function outPath(url) {
  let u = decodeURIComponent(url).replace(/\?.*$/, '');
  if (u === '/') return path.join(OUT, 'index.html');
  if (u.endsWith('/')) return path.join(OUT, u, 'index.html');
  if (/\.[a-z0-9]{2,5}$/i.test(u)) return path.join(OUT, u);
  return path.join(OUT, u, 'index.html');
}
function imgLocal(url) {
  if (!url) return url;
  const m = media[url];
  if (m && m.ok) return m.local;
  return url;
}
const missingMedia = new Set();
const missingLinks = new Set();
const usedMedia = new Set();

function rewriteHtml(html) {
  if (!html) return '';
  // images
  html = html.replace(/<img([^>]*?)src="([^"]+)"([^>]*)>/gi, (all, a, src, b) => {
    const orig = src;
    let local = src;
    if (src.startsWith(SITE + '/') || src.startsWith('/assets/') || (!/^https?:\/\//.test(src) && src.startsWith('/'))) {
      const full = src.startsWith('http') ? src : SITE + src;
      local = imgLocal(full);
      if (local === full && media[full] && !media[full].ok) {
        missingMedia.add(full);
        const altM = (a + ' ' + b).match(/alt="([^"]*)"/);
        return `<span class="img-dead" role="img" aria-label="${escAttr(altM ? altM[1] : 'Фото')}"><span>Фото скоро появится</span></span>`;
      }
      const lm = media[full];
      if (lm && lm.ok) usedMedia.add(full);
      if (local.startsWith('/')) local = href(local);
    }
    return `<img${a}src="${escAttr(local)}"${b}>`;
  });
  // links
  html = html.replace(/<a([^>]*?)href="([^"]+)"([^>]*)>/gi, (all, a, h, b) => {
    let target = h;
    if (h.startsWith('/') && !h.startsWith('/assets/')) {
      const clean = decodeURIComponent(h.split('?')[0].split('#')[0]);
      if (!KNOWN.has(clean) && clean !== '/') missingLinks.add(clean);
      target = href(h);
    }
    return `<a${a}href="${escAttr(target)}"${b}>`;
  });
  return html;
}

function videoCards(videos) {
  return (videos || []).map((v, i) => {
    const portrait = v.ratio === 'portrait';
    const thumb = media['https://i.ytimg.com/vi/' + v.id + '/' + (portrait ? 'oar2' : 'hqdefault') + '.jpg'];
    const poster = thumb && thumb.ok ? href(thumb.local) : `https://i.ytimg.com/vi/${v.id}/${portrait ? 'oar2' : 'hqdefault'}.jpg`;
    return `<figure class="video-card${portrait ? ' video-card--portrait' : ''}" data-reveal>
      <button class="video-card__frame" type="button" data-yt="${escAttr(v.id)}" data-autoplay="1" aria-label="Смотреть видео: ${escAttr(v.title || 'видео сорта')}">
        <img class="video-card__poster" src="${poster}" alt="${escAttr(v.title || '')}" loading="lazy" decoding="async" width="${portrait ? 480 : 1280}" height="${portrait ? 854 : 720}">
        <span class="video-card__glow"></span>
        <span class="video-card__play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></span>
      </button>
      ${v.title ? `<figcaption>${esc(v.title)}</figcaption>` : ''}
    </figure>`;
  }).join('\n');
}

function injectPlaceholders(html, page) {
  let res = rewriteHtml(html || '');
  // videos
  res = res.replace(/\u0000YT(\d+)\u0000/g, (m, n) => {
    const v = (page.videos || [])[+n];
    if (!v) return '';
    return videoCards([v]);
  });
  // forms
  res = res.replace(/\u0000FORM(\d+)\u0000/g, (m, n) => {
    const f = (page.forms || [])[+n];
    if (!f) return '';
    let fh = f.replace(/&amp;/g, '&');
    fh = fh.replace(/<button([^>]*)>\s*Отправить\s*<\/button>/i, '<button$1><span>Отправить</span></button>');
    return `<div class="order-form" data-reveal>
      ${fh}
      <div class="order-form__note">
        <p><strong>Как отправить заявку.</strong> Нажмите «Отправить» — откроется ваша почтовая программа с готовым письмом на <a href="mailto:${EMAIL}">${EMAIL}</a>. Или отправьте заявку в WhatsApp / Viber: <a href="https://wa.me/375293192728" target="_blank" rel="noopener">+375 (29) 319-27-28</a> (Светлана).</p>
        <p class="order-form__status" role="status" aria-live="polite"></p>
      </div>
    </div>`;
  });
  // drop leftover null chars
  res = res.replace(/\u0000/g, '');
  return res;
}

// ---------- shared chrome ----------
const currentOf = (url) => url;

function topbar() {
  return `<div class="topbar">
    <div class="topbar__inner">
      <div class="topbar__contacts">
        ${PHONES.map(([label, tel, name]) => `<a class="topbar__link" href="tel:${tel}"><span class="topbar__dot"></span>${label} <small>${name}</small></a>`).join('')}
        <a class="topbar__link topbar__link--mail" href="mailto:${EMAIL}">${EMAIL}</a>
      </div>
      <p class="topbar__motto"><span aria-hidden="true">✦</span>Питомник саженцев · сезон 2027<span aria-hidden="true">✦</span></p>
      <div class="topbar__right">
        <span class="topbar__city">Беларусь · г. Минск</span>
        <div class="topbar__socials">
          ${SOCIALS.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener" aria-label="${n}">${n === 'Telegram' ? 'TG' : n === 'Instagram' ? 'IG' : n === 'YouTube' ? 'YT' : n === 'VK' ? 'VK' : 'OK'}</a>`).join('')}
        </div>
      </div>
    </div>
  </div>`;
}

function catalogList(url, cls = '') {
  return `<ul class="cat-list ${cls}">
    ${CATALOG.map(([name, link]) => `<li${url === link ? ' class="is-active"' : ''}><a href="${href(link)}"><span class="cat-list__leaf"></span><span>${esc(name)}</span></a></li>`).join('')}
  </ul>`;
}

function header(url) {
  return `<header class="site-header" id="siteHeader">
  ${topbar()}
  <div class="nav-bar">
    <div class="nav-bar__inner">
      <a class="brand" href="/" aria-label="Клубника-малина — на главную">
        <span class="brand__mark" aria-hidden="true">
          <svg viewBox="0 0 48 48"><path d="M24 15c7.5 0 13 5 13 11.5C37 36 29.5 43 24 43S11 36 11 26.5C11 20 16.5 15 24 15z" fill="currentColor"/><path d="M24 16c-2.5-4-7-6-11-4 1 4 5 7 11 7 6 0 10-3 11-7-4-2-8.5 0-11 4z" fill="#2f8f5b"/><path d="M24 16c.6-3 2-5 4-6" fill="none" stroke="#43a873" stroke-width="2" stroke-linecap="round"/><g fill="#fff" opacity=".85"><ellipse cx="19" cy="24" rx="1.1" ry="1.5"/><ellipse cx="24" cy="21.5" rx="1.1" ry="1.5"/><ellipse cx="29" cy="24" rx="1.1" ry="1.5"/><ellipse cx="21.5" cy="30" rx="1.1" ry="1.5"/><ellipse cx="26.5" cy="30" rx="1.1" ry="1.5"/><ellipse cx="24" cy="36" rx="1.1" ry="1.5"/></g></svg>
        </span>
        <span class="brand__text">
          <span class="brand__name">Клубника-малина</span>
          <span class="brand__sub">Частная коллекция Светланы Татур</span>
        </span>
      </a>
      <nav class="main-nav" aria-label="Главное меню">
        <ul>
          ${NAV.map(([name, link], i) => `<li><a href="${href(link)}"${url === link ? ' class="is-active" aria-current="page"' : ''}>${esc(name)}</a></li>`).join('')}
        </ul>
      </nav>
      <div class="nav-bar__actions">
        <button class="catalog-toggle" type="button" data-mega-toggle aria-expanded="false" aria-controls="megaMenu">
          <span class="catalog-toggle__icon" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          Каталог
          <svg class="catalog-toggle__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <a class="btn btn--berry nav-bar__cta" href="${href('/zakaz.html')}">Заказать саженцы</a>
        <button class="burger" type="button" data-drawer-open aria-label="Открыть меню" aria-expanded="false" aria-controls="mobileDrawer">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>
  </div>
  <div class="mega" id="megaMenu" hidden>
    <div class="mega__inner">
      <div class="mega__head">
        <p class="eyebrow">Каталог саженцев</p>
        <button class="mega__close" type="button" data-mega-close aria-label="Закрыть каталог">×</button>
      </div>
      <div class="mega__grid">
        ${CATALOG.map(([name, link], i) => `<a class="mega__item" href="${href(link)}"><span class="mega__num">${String(i + 1).padStart(2, '0')}</span><span class="mega__name">${esc(name)}</span></a>`).join('')}
      </div>
    </div>
  </div>
</header>
<div class="drawer" id="mobileDrawer" hidden>
  <div class="drawer__scrim" data-drawer-close></div>
  <div class="drawer__panel" role="dialog" aria-modal="true" aria-label="Меню сайта">
    <div class="drawer__head">
      <span class="brand__name">Клубника-малина</span>
      <button class="mega__close" type="button" data-drawer-close aria-label="Закрыть меню">×</button>
    </div>
    <nav class="drawer__nav" aria-label="Мобильное меню">
      ${NAV.map(([name, link]) => `<a href="${href(link)}"${url === link ? ' class="is-active"' : ''}>${esc(name)}</a>`).join('')}
    </nav>
    <div class="drawer__catalog">
      <p class="eyebrow">Каталог</p>
      ${catalogList(url, 'cat-list--drawer')}
    </div>
    <div class="drawer__contacts">
      ${PHONES.map(([label, tel, name]) => `<a href="tel:${tel}">${label} <small>${name}</small></a>`).join('')}
      <a href="mailto:${EMAIL}">${EMAIL}</a>
    </div>
  </div>
</div>`;
}

function sidebar(url, productCount, catCount) {
  const activeName = (CATALOG.find(([, l]) => l === url) || [])[0];
  return `<aside class="catalog-side" aria-label="Каталог">
    <div class="catalog-side__card">
      <p class="eyebrow">Коллекция</p>
      <h2 class="catalog-side__title">Каталог</h2>
      ${catalogList(url)}
    </div>
    <div class="catalog-side__help">
      <p class="catalog-side__help-title">Нужна помощь с выбором?</p>
      <p>Позвоните или напишите — подскажем сорт и наличие.</p>
      <a href="tel:+375293192728">${PHONES[0][0]}</a>
      <small>Светлана · Viber, WhatsApp</small>
    </div>
  </aside>`;
}

function footer() {
  return `<footer class="site-footer">
    <div class="site-footer__glow" aria-hidden="true"></div>
    <div class="footer-inner">
      <div class="footer-brand">
        <a class="brand brand--footer" href="/">
          <span class="brand__mark" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="27" r="14" fill="currentColor"/><path d="M24 13c-3-5-8-7-11-4 0 4 4 7 11 7 7 0 11-3 11-7-3-3-8-1-11 4z" fill="#2f8f5b"/></svg></span>
          <span class="brand__text"><span class="brand__name">Клубника-малина</span><span class="brand__sub">Частная коллекция Светланы Татур</span></span>
        </a>
        <p class="footer-brand__text">Лучшие сорта ягодных культур мировой селекции.<br>Саженцы клубники, малины, ежевики и др.</p>
        <div class="footer-socials">
          ${SOCIALS.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}
        </div>
      </div>
      <div class="footer-col">
        <p class="eyebrow">Разделы</p>
        <ul>${NAV.map(([n, l]) => `<li><a href="${href(l)}">${esc(n)}</a></li>`).join('')}</ul>
      </div>
      <div class="footer-col footer-col--cat">
        <p class="eyebrow">Каталог</p>
        <ul>${CATALOG.map(([n, l]) => `<li><a href="${href(l)}">${esc(n.replace(/-{2,}\s*/g, '').trim())}</a></li>`).join('')}</ul>
      </div>
      <div class="footer-col footer-col--contacts">
        <p class="eyebrow">Контакты</p>
        <p class="footer-contacts__line"><strong>Телефоны:</strong></p>
        ${PHONES.map(([label, tel, name]) => `<a class="footer-phone" href="tel:${tel}">${label} <small>${name} (Viber, WhatsApp)</small></a>`).join('')}
        <a class="footer-mail" href="mailto:${EMAIL}">${EMAIL}</a>
        <a class="footer-mail" href="mailto:${EMAIL2}">${EMAIL2}</a>
        <p class="footer-contacts__city">Беларусь, г. Минск</p>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© Клубника-малина. Все права защищены.</span>
      <button class="to-top" type="button" data-to-top aria-label="Наверх">▲ Наверх</button>
    </div>
  </footer>
  <div class="lightbox" id="lightbox" hidden aria-hidden="true">
    <button class="lightbox__close" type="button" data-lb-close aria-label="Закрыть">×</button>
    <button class="lightbox__nav lightbox__nav--prev" type="button" data-lb-prev aria-label="Предыдущее фото">‹</button>
    <figure class="lightbox__figure"><img src="" alt="" id="lightboxImg"></figure>
    <button class="lightbox__nav lightbox__nav--next" type="button" data-lb-next aria-label="Следующее фото">›</button>
  </div>`;
}

function breadcrumbs(crumbs, title) {
  const items = [{ text: 'ГЛАВНАЯ', href: '/' }, ...(crumbs || []).filter(c => c.text && c.text !== 'ГЛАВНАЯ')];
  if (!items.some(c => c.text === 'КАТАЛОГ')) { /* keep original crumbs only */ }
  const all = [...items];
  return `<nav class="crumbs" aria-label="Хлебные крошки">
    ${all.map((c, i) => {
      const last = i === all.length - 1;
      const label = c.text === 'КАТАЛОГ' ? 'Каталог' : c.text.replace(/\s*[-]{2,}\s*/g, ' ').trim();
      if (last && !c.href) return `<span aria-current="page">${esc(title || label)}</span>`;
      return `<a href="${href(c.href || '#')}">${esc(label)}</a><span class="crumbs__sep" aria-hidden="true">/</span>`;
    }).join('\n')}
  </nav>`;
}

function pageShell({ url, title, desc, keywords, body, bodyClass = '', heroHtml = '', extraScripts = '', ogImage = '' }) {
  const canonical = SITE + href(url);
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${escAttr(desc || '')}">
${keywords ? `<meta name="keywords" content="${escAttr(keywords)}">` : ''}
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Клубника-малина">
<meta property="og:title" content="${escAttr(title)}">
<meta property="og:description" content="${escAttr(desc || '')}">
<meta property="og:url" content="${canonical}">
${ogImage ? `<meta property="og:image" content="${escAttr(ogImage)}">` : ''}
<meta name="theme-color" content="#0b1712">
<link rel="icon" type="image/webp" href="/assets/media/favicon.webp">
<link rel="stylesheet" href="/assets/fonts/fonts.css${av('fonts.css')}">
<link rel="stylesheet" href="/assets/css/main.css${av('css/main.css')}">
<script>document.documentElement.classList.add('js');setTimeout(function(){if(!window.__kmReady)document.documentElement.classList.remove('js')},2600)</script>
</head>
<body class="${bodyClass}">
<a class="skip-link" href="#main">Перейти к содержанию</a>
<div class="page-transition" aria-hidden="true"><span></span><span></span></div>
${header(url)}
${heroHtml}
<div class="shell">
  ${url === '/' ? '' : ''}
  ${body}
</div>
${footer()}
<script src="/assets/vendor/gsap.min.js" defer></script>
<script src="/assets/vendor/ScrollTrigger.min.js" defer></script>
<script src="/assets/js/app.js${av('js/app.js')}" defer></script>
${extraScripts}
</body>
</html>`;
}

// cache-busting query for static assets (hash of file content)
const avCache = {};
function av(rel) {
  if (avCache[rel] !== undefined) return avCache[rel];
  let q = '';
  try {
    const dir = rel === 'fonts.css' ? 'site/assets/fonts/' : 'site/assets/';
    const buf = fs.readFileSync(dir + rel);
    q = '?v=' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
  } catch { q = ''; }
  avCache[rel] = q;
  return q;
}

// ---------- home ----------
function splitHome(html) {
  // pull news items ("Подробнее..." links) out of the sanitized home content
  const news = [];
  let rest = html;
  const linkRe = /<a href="([^"]+)">\s*Подробнее\.\.\.\s*<\/a>/g;
  const positions = [];
  let m;
  while ((m = linkRe.exec(html))) positions.push({ index: m.index, end: linkRe.lastIndex, href: m[1] });
  let prevEnd = 0;
  let firstIdx = -1;
  for (const pos of positions) {
    if (firstIdx === -1) firstIdx = pos.index;
    const chunk = html.slice(prevEnd, pos.index);
    const text = chunk.replace(/<[^>]*>/g, '\n').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').split('\n').map(s => s.trim()).filter(Boolean);
    // drop the "Наши новости" heading and empty pieces
    const lines = text.filter(t => t !== 'Наши новости');
    const title = lines[0] || '';
    const bodyText = lines.slice(1).join(' ').trim();
    news.push({ title, text: bodyText, href: pos.href });
    prevEnd = pos.end;
  }
  if (positions.length) {
    const before = html.slice(0, firstIdx).replace(/<h3>\s*Наши новости\s*<\/h3>/i, '');
    const after = html.slice(prevEnd);
    rest = (before + '\n' + after).replace(/<p>\s*(<strong>\s*<\/strong>\s*)?<\/p>/g, '');
  }
  return { news, rest };
}

// ---------- builders per page type ----------
let totalProducts = 0, totalCats = 0;
for (const p of Object.values(pages)) { if (p.type === 'product') totalProducts++; if (p.type === 'category') totalCats++; }

const built = [];
const errors = [];

for (const [url, page] of Object.entries(pages)) {
  try {
    const m = media;
    let body = '', hero = '', title = page.title || '', desc = page.description || '', keywords = page.keywords || '';
    let bodyClass = 'page-' + page.type;
    let ogImage = '';

    if (page.type === 'product') {
      const cat = (page.crumbs || []).slice(-1)[0];
      const gallery = (page.gallery || []).filter(Boolean);
      const imgs = gallery.map(g => ({ full: g, local: imgLocal(g) })).filter(i => i.local && !(media[i.full] && media[i.full].ok === false));
      imgs.forEach(i => { if (i.local !== i.full) usedMedia.add(i.full); else if (media[i.full] && !media[i.full].ok) missingMedia.add(i.full); });
      if (imgs.length) ogImage = SITE + imgs[0].local;
      const galleryHtml = imgs.length ? `
      <div class="gallery" data-gallery>
        <div class="gallery__stage">
          <div class="gallery__main">
            ${imgs.slice(0, 1).map(i => `<img class="gallery__img" src="${escAttr(href(i.local))}" alt="${escAttr(page.title)}" width="900" height="900" data-gallery-main decoding="async">`).join('')}
            <span class="gallery__badge">${imgs.length} ${imgs.length === 1 ? 'фото' : 'фото'}</span>
          </div>
        </div>
        ${imgs.length > 1 ? `<div class="gallery__thumbs" role="tablist" aria-label="Фотографии сорта">
          ${imgs.map((i, idx) => `<button class="gallery__thumb${idx === 0 ? ' is-active' : ''}" type="button" data-gallery-thumb="${idx}" data-full="${escAttr(href(i.local))}" aria-label="Фото ${idx + 1}"><img src="${escAttr(href(i.local))}" alt="${escAttr(page.title)} — фото ${idx + 1}" loading="lazy" decoding="async"></button>`).join('')}
        </div>` : ''}
      </div>` : '';
      const catName = cat && cat.href ? cat.text.replace(/\s*[-]{2,}\s*/g, ' ').trim() : '';
      const vids = [];
      const contentNoVid = (page.contentHtml || '').replace(/\u0000YT(\d+)\u0000/g, (m, n) => {
        const v = (page.videos || [])[+n];
        if (v && !vids.some(x => x.id === v.id)) vids.push(v);
        return '';
      }).replace(/<p>\s*<\/p>/g, '');
      const content = injectPlaceholders(contentNoVid, page);
      const hasVideos = vids.length > 0;
      body = `<main class="main-col" id="main">
        ${sidebar(url, totalProducts, totalCats)}
        <article class="product" aria-labelledby="productTitle">
          ${breadcrumbs(page.crumbs, page.title)}
          <div class="product__head">
            <div class="product__eyebrow">
              <span class="eyebrow">Саженцы · коллекция</span>
              <h1 id="productTitle">${esc(page.title)}</h1>
            </div>
            <div class="product__actions">
              <a class="btn btn--primary" href="${href('/zakaz.html')}"><span>Заказать саженцы</span></a>
              <a class="btn btn--ghost" href="${href('/prajs-list-na-klubniku-i-malinu.html')}"><span>Наличие и цены</span></a>
            </div>
          </div>
          <div class="product__grid">
            <div class="product__visual${imgs.length ? '' : ' product__visual--empty'}">
              ${galleryHtml}
              <div class="product__hint">
                <p class="eyebrow">Поделиться сортом</p>
                <button class="share-btn" type="button" data-share>Скопировать ссылку</button>
                <span class="share-note" role="status" aria-live="polite"></span>
              </div>
            </div>
            <div class="product__info">
              <div class="prose prose--product">${content}</div>
              <div class="product__cta-card">
                <p class="eyebrow">Заявка на саженцы</p>
                <p class="product__cta-title">Хотите заказать <em>${esc(page.title)}</em>?</p>
                <p>Оставьте заявку на сайте или позвоните — подтвердим наличие и сроки отправки.</p>
                <div class="product__cta-actions">
                  <a class="btn btn--primary" href="${href('/zakaz.html')}"><span>Оставить заявку</span></a>
                  <a class="btn btn--ghost" href="tel:+375293192728"><span>+375 (29) 319-27-28</span></a>
                </div>
              </div>
            </div>
          </div>
          ${hasVideos ? `<section class="product__videos" aria-label="Видео сорта">
            <div class="product__videos-head"><span class="eyebrow">Видео сорта</span><h2>Видео сорта <em>${esc(page.title)}</em></h2></div>
            <div class="video-grid">${videoCards(vids)}</div>
          </section>` : ''}
        </article>
      </main>`;
    } else if (page.type === 'category') {
      const items = page.items || [];
      const catTitle = (page.crumbs || []).filter(c => c.text && c.text !== 'ГЛАВНАЯ' && c.text !== 'КАТАЛОГ' && c.text !== 'МЕНЮ').slice(-1)[0]?.text || page.title || 'Каталог';
      const cleanTitle = catTitle.replace(/\s*[-]{2,}\s*/g, ' ').trim();
      title = page.title || cleanTitle;
      const cards = items.map((it, idx) => {
        let localImg = '';
        if (it.img && !(media[it.img] && media[it.img].ok === false)) {
          localImg = imgLocal(it.img);
          if (localImg === it.img && media[it.img] && !media[it.img].ok) missingMedia.add(it.img);
          if (media[it.img] && media[it.img].ok) usedMedia.add(it.img);
        }
        const anons = rewriteHtml(it.anons || '');
        return `<article class="card" data-reveal style="--d:${Math.min(idx, 8)}">
          <a class="card__media" href="${escAttr(href(it.href))}" aria-label="${escAttr(it.title)}">
            ${localImg ? `<img src="${escAttr(href(localImg))}" alt="${escAttr(it.title)}" loading="lazy" decoding="async" width="600" height="600">` : `<span class="card__noimg" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="27" r="14" fill="currentColor"/><path d="M24 13c-3-5-8-7-11-4 0 4 4 7 11 7 7 0 11-3 11-7-3-3-8-1-11 4z" fill="#2f8f5b"/></svg></span>`}
            <span class="card__shine" aria-hidden="true"></span>
          </a>
          <div class="card__body">
            <h2 class="card__title"><a href="${escAttr(href(it.href))}">${esc(it.title)}</a></h2>
            <div class="card__anons">${anons}</div>
            <a class="card__more" href="${escAttr(href(it.href))}"><span>Подробнее...</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
          </div>
        </article>`;
      }).join('\n');
      body = `<main class="main-col" id="main">
        ${sidebar(url, totalProducts, totalCats)}
        ${breadcrumbs(page.crumbs, cleanTitle)}
        <header class="cat-hero" data-reveal>
          <div class="cat-hero__orb" aria-hidden="true"></div>
          <p class="eyebrow">Каталог саженцев</p>
          <h1>${esc(cleanTitle)}</h1>
          <p class="cat-hero__meta"><span>${items.length} ${plural(items.length, 'сорт', 'сорта', 'сортов')} в разделе</span><span class="cat-hero__line"></span><a href="${href('/prajs-list/')}">Смотреть прайс-лист →</a></p>
        </header>
        ${page.headHtml ? `<div class="prose prose--category-head" data-reveal>${rewriteHtml(page.headHtml)}</div>` : ''}
        <section class="cards" aria-label="Сорта в разделе">
          ${cards || '<p class="cards__empty">В этом разделе пока нет товаров.</p>'}
        </section>
        ${page.trailingHtml ? `<div class="prose prose--category-tail" data-reveal>${injectPlaceholders(page.trailingHtml, page)}</div>` : ''}
      </main>`;
    } else if (page.type === 'home') {
      const h = splitHome(page.contentHtml || '');
      const aboutHtml = injectPlaceholders(h.rest, page);
      const slides = fs.existsSync('data/slides.json') ? JSON.parse(fs.readFileSync('data/slides.json', 'utf8')) : [];
      const slidesHtml = slides.length ? `<section class="slides" aria-label="Фотографии коллекции клубники и малины" data-reveal>
        <div class="slides__track" data-slides tabindex="0">
          ${slides.map((s, i) => `<figure class="slide"><img src="${escAttr(href(s.local))}" alt="Коллекция Клубника-малина — фото ${i + 1}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" width="900" height="300"></figure>`).join('\n')}
        </div>
        <div class="slides__controls">
          <button class="slides__btn" type="button" data-slide-prev aria-label="Предыдущее фото"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <div class="slides__dots" data-slides-dots>${slides.map((s, i) => `<button type="button" class="${i === 0 ? 'is-active' : ''}" data-slide-to="${i}" aria-label="Фото ${i + 1}"></button>`).join('')}</div>
          <button class="slides__btn" type="button" data-slide-next aria-label="Следующее фото"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
      </section>` : '';
      ogImage = media['https://klubnika-malina.by/Uel9885Xm4E.jpg']?.ok ? SITE + media['https://klubnika-malina.by/Uel9885Xm4E.jpg'].local : '';
      hero = `<section class="hero" id="hero" aria-label="Клубника-малина — частная коллекция Светланы Татур">
        <div class="hero__bg" aria-hidden="true">
          <div class="hero__glow hero__glow--1"></div>
          <div class="hero__glow hero__glow--2"></div>
          <div class="hero__grain"></div>
          <div class="hero__rays"></div>
        </div>
        <div class="hero__inner">
          <div class="hero__copy">
            <p class="hero__eyebrow"><span class="hero__eyebrow-dot"></span>Частная коллекция Светланы Татур · Минск</p>
            <h1 class="hero__title">
              <span class="hero__line"><span>Лучшие сорта</span></span>
              <span class="hero__line"><span>ягодных культур</span></span>
              <span class="hero__line hero__line--accent"><em>мировой селекции</em></span>
            </h1>
            <p class="hero__lead">Саженцы клубники, малины, ежевики, крыжовника и других ягодных культур. Редкие для Беларуси сорта и проверенная отечественная классика — с любовью и правильным уходом.</p>
            <div class="hero__actions">
              <a class="btn btn--primary btn--lg" href="${href('/kitajskie-i-yaponskie-sorta-klubniki/')}" data-magnet><span>Перейти в каталог</span></a>
              <a class="btn btn--ghost btn--lg" href="${href('/zakaz.html')}" data-magnet><span>Заказать саженцы</span></a>
            </div>
            <div class="hero__stats">
              <div class="hero__stat"><strong data-count="${totalProducts}">${totalProducts}</strong><span>сортов в коллекции</span></div>
              <div class="hero__stat"><strong data-count="${totalCats}">${totalCats}</strong><span>разделов каталога</span></div>
              <div class="hero__stat"><strong>2027</strong><span>сезон рассылки</span></div>
            </div>
          </div>
          <div class="hero__visual">
            <div class="hero__stage" data-berry-stage aria-hidden="true">
              <div class="hero__aura"></div>
              <div class="hero__ring hero__ring--1"></div>
              <div class="hero__ring hero__ring--2"></div>
              <div class="hero__berry" data-berry-parallax>
                <div class="hero__berry-float">
                  <img class="hero__berry-img" src="/assets/media/hero-berry.webp" alt="" width="880" height="1184" fetchpriority="high" decoding="async">
                  <span class="hero__caustic"></span>
                  <span class="hero__sheen"></span>
                  <canvas class="hero__sparkles" data-berry-canvas></canvas>
                </div>
              </div>
              <div class="hero__tag hero__tag--top"><span class="hero__tag-dot"></span>Сезон 2027</div>
              <div class="hero__tag hero__tag--bottom"><span class="hero__tag-star">✦</span>Свежесть · вкус · урожай</div>
            </div>
          </div>
        </div>
        <a class="hero__scroll" href="#news" aria-label="Прокрутить вниз"><span></span>Листайте</a>
      </section>`;
      body = `<main class="main-col main-col--home" id="main">
        ${sidebar(url, totalProducts, totalCats)}
        <div class="home-sections">
          ${slidesHtml}
          ${h.news.length ? `<section class="news-section" id="news" aria-labelledby="newsTitle">
            <div class="section-head" data-reveal>
              <p class="eyebrow">Журнал коллекции</p>
              <h2 id="newsTitle">Наши новости</h2>
            </div>
            <div class="news-grid">
              ${h.news.map((n, i) => `<article class="news-card" data-reveal style="--d:${i}">
                <div class="news-card__top"><span class="news-card__num">${String(i + 1).padStart(2, '0')}</span><span class="news-card__line"></span></div>
                <h3>${esc(n.title)}</h3>
                <p>${esc(n.text)}</p>
                <a class="news-card__more" href="${escAttr(href(n.href))}"><span>Подробнее...</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
              </article>`).join('\n')}
            </div>
          </section>` : ''}
          <section class="about-section" aria-labelledby="aboutTitle">
            <div class="section-head" data-reveal>
              <p class="eyebrow">О питомнике</p>
              <h2 id="aboutTitle">Наша коллекция</h2>
            </div>
            <div class="prose prose--about" data-reveal>${aboutHtml}</div>
          </section>
        </div>
      </main>`;
      bodyClass = 'page-home';
    } else {
      // static page
      const content = injectPlaceholders(page.contentHtml, page);
      const cleanTitle = page.crumbs?.filter(c => c.text && c.text !== 'ГЛАВНАЯ')[0]?.text?.replace(/\s*[-]{2,}\s*/g, ' ').trim() || page.title;
      const firstHeading = (content.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i) || [])[1];
      const h1 = firstHeading ? firstHeading.replace(/<[^>]*>/g, '').trim() : (page.crumbs?.slice(-1)[0]?.text || page.title);
      body = `<main class="main-col" id="main">
        ${sidebar(url, totalProducts, totalCats)}
        ${breadcrumbs(page.crumbs, cleanTitle)}
        <header class="page-hero" data-reveal>
          ${page.type === 'static' && url !== '/' ? `<p class="eyebrow">${esc((page.crumbs || [])[0]?.text === 'ГЛАВНАЯ' ? 'Клубника-малина' : 'Клубника-малина')}</p>` : ''}
          <h1>${esc(h1)}</h1>
        </header>
        <div class="prose prose--page" data-reveal>
          ${content}
        </div>
      </main>`;
    }

    const htmlOut = pageShell({ url, title, desc, keywords, body, bodyClass, heroHtml: hero, ogImage, extraScripts: url === '/' ? `<script type="module" src="/assets/js/hero3d.js${av('js/hero3d.js')}" defer></script>` : '' });
    const dest = outPath(url);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, htmlOut);
    built.push({ url, type: page.type, dest });
  } catch (e) {
    errors.push({ url, err: String(e && e.stack || e).slice(0, 300) });
  }
}

// ---------- 404 ----------
const notFound = pageShell({
  url: '/404.html', title: 'Страница не найдена — Клубника-малина', desc: 'Страница не найдена', bodyClass: 'page-static',
  body: `<main class="main-col" id="main"><div class="page-hero"><p class="eyebrow">Ошибка 404</p><h1>Страница не найдена</h1></div><div class="prose prose--page"><p>Возможно, страница была перемещена. Вернитесь на <a href="/">главную</a> или откройте <a href="/katalog/">каталог</a>.</p></div></main>`,
});
fs.writeFileSync(path.join(OUT, '404.html'), notFound);

// ---------- sitemap + robots ----------
const sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...built.map(b => `  <url><loc>${SITE + href(b.url)}</loc></url>`), '</urlset>'].join('\n');
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), sm);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);

console.log('built pages:', built.length, 'errors:', errors.length);
if (errors.length) console.log(errors.slice(0, 10));
console.log('missing media:', missingMedia.size, 'missing internal links:', missingLinks.size);
if (missingMedia.size) console.log([...missingMedia].slice(0, 15));
if (missingLinks.size) console.log([...missingLinks].slice(0, 30));
const types = {};
for (const b of built) types[b.type] = (types[b.type] || 0) + 1;
console.log(types);

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}
