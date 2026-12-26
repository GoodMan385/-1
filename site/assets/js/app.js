/* Клубника-малина — interactions (no dependencies required; GSAP enhances if present) */
(function () {
  'use strict';
  window.__kmReady = true;
  var doc = document;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };

  /* ---------- header state ---------- */
  var header = $('#siteHeader');
  var onScroll = function () {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- page transition overlay ---------- */
  var overlay = $('.page-transition');
  var navigating = false;
  function leaveTo(href) {
    if (!overlay || reduce) { window.location.href = href; return; }
    if (navigating) return;
    navigating = true;
    overlay.classList.add('is-active');
    window.setTimeout(function () { window.location.href = href; }, 340);
  }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || a.target === '_blank' || a.hasAttribute('download')) return;
    if (/^(#|mailto:|tel:|javascript:)/.test(href)) return;
    if (a.host && a.host !== window.location.host) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    leaveTo(a.href);
  });
  window.addEventListener('pageshow', function () {
    navigating = false;
    if (overlay) { overlay.classList.remove('is-active', 'is-leaving'); }
  });

  /* ---------- reveal on scroll ---------- */
  var revealEls = $$('[data-reveal]');
  if (!('IntersectionObserver' in window) || reduce) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- mega menu ---------- */
  var mega = $('#megaMenu');
  var megaBtn = $('[data-mega-toggle]');
  function openMega() {
    if (!mega) return;
    mega.hidden = false;
    if (megaBtn) megaBtn.setAttribute('aria-expanded', 'true');
    if (window.gsap && !reduce) {
      window.gsap.fromTo(mega, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: .35, ease: 'power3.out' });
      window.gsap.fromTo(mega.querySelectorAll('.mega__item'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .4, stagger: 0.025, ease: 'power3.out', delay: .05 });
    }
  }
  function closeMega() {
    if (!mega || mega.hidden) return;
    if (megaBtn) megaBtn.setAttribute('aria-expanded', 'false');
    if (window.gsap && !reduce) {
      window.gsap.to(mega, { opacity: 0, y: -8, duration: .22, ease: 'power2.in', onComplete: function () { mega.hidden = true; } });
    } else { mega.hidden = true; }
  }
  if (megaBtn) {
    megaBtn.addEventListener('click', function () {
      if (mega.hidden) openMega(); else closeMega();
    });
  }
  $$('[data-mega-close]').forEach(function (b) { b.addEventListener('click', closeMega); });
  doc.addEventListener('click', function (e) {
    if (!mega || mega.hidden) return;
    if (mega.contains(e.target) || (megaBtn && megaBtn.contains(e.target))) return;
    closeMega();
  });

  /* ---------- mobile drawer ---------- */
  var drawer = $('#mobileDrawer');
  var lastFocus = null;
  function openDrawer() {
    if (!drawer) return;
    lastFocus = doc.activeElement;
    drawer.hidden = false;
    window.requestAnimationFrame(function () { drawer.classList.add('is-open'); });
    doc.body.style.overflow = 'hidden';
    $$('[data-drawer-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    var first = drawer.querySelector('button, a');
    if (first) first.focus();
  }
  function closeDrawer() {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove('is-open');
    doc.body.style.overflow = '';
    $$('[data-drawer-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    window.setTimeout(function () { drawer.hidden = true; }, 420);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $$('[data-drawer-open]').forEach(function (b) { b.addEventListener('click', openDrawer); });
  $$('[data-drawer-close]').forEach(function (b) { b.addEventListener('click', closeDrawer); });

  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeMega();
      closeDrawer();
      closeLightbox();
    }
    if (e.key === 'Tab' && drawer && !drawer.hidden) {
      var f = $$('a[href], button:not([disabled])', drawer).filter(function (el) { return el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- hero intro animation ---------- */
  var hero = $('#hero');
  if (hero) {
    var lines = $$('.hero__line > span', hero);
    if (window.gsap && !reduce) {
      var tl = window.gsap.timeline({ defaults: { ease: 'power4.out' } });
      tl.to(lines, { y: '0%', duration: 1.1, stagger: 0.09, delay: 0.1 })
        .from('.hero__eyebrow', { opacity: 0, y: 16, duration: .6 }, '-=0.8')
        .from('.hero__lead', { opacity: 0, y: 20, duration: .7 }, '-=0.55')
        .from('.hero__actions', { opacity: 0, y: 20, duration: .7 }, '-=0.45')
        .from('.hero__stats', { opacity: 0, y: 20, duration: .7 }, '-=0.5')
        .from('.hero__berry', { opacity: 0, y: 48, scale: .92, rotationY: -7, duration: 1.25, ease: 'power3.out' }, '-=0.9')
        .from('.hero__tag', { opacity: 0, y: 18, duration: .65, stagger: .12 }, '-=0.65')
        .from('.hero__scroll', { opacity: 0, duration: .6 }, '-=0.4');
    } else {
      lines.forEach(function (l) { l.style.transform = 'none'; });
    }
    // count-up numbers
    $$('.hero__stat strong[data-count]', hero).forEach(function (el) {
      var target = parseInt(el.getAttribute('data-count'), 10) || 0;
      if (reduce || !target) return;
      var start = null;
      var dur = 1400;
      function tick(ts) {
        if (!start) start = ts;
        var p = Math.min((ts - start) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(target * eased));
        if (p < 1) window.requestAnimationFrame(tick);
      }
      window.requestAnimationFrame(tick);
    });
  }

  /* ---------- subtle parallax for hero orbs ---------- */
  if (hero && window.gsap && !reduce && window.matchMedia('(hover:hover)').matches) {
    var g1 = $('.hero__glow--1', hero), g2 = $('.hero__glow--2', hero), berry = $('[data-berry-parallax]', hero);
    hero.addEventListener('mousemove', function (e) {
      var r = hero.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - .5;
      var y = (e.clientY - r.top) / r.height - .5;
      if (g1) window.gsap.to(g1, { x: x * 40, y: y * 30, duration: 1.2, ease: 'power2.out' });
      if (g2) window.gsap.to(g2, { x: -x * 30, y: -y * 24, duration: 1.2, ease: 'power2.out' });
      if (berry) window.gsap.to(berry, { x: x * 18, y: y * 12, rotationY: x * 11, rotationX: -y * 8, duration: 1, ease: 'power2.out', transformPerspective: 1100, overwrite: 'auto' });
    });
    hero.addEventListener('mouseleave', function () {
      if (berry) window.gsap.to(berry, { x: 0, y: 0, rotationY: 0, rotationX: 0, duration: 1.4, ease: 'power3.out', overwrite: 'auto' });
    });
  }

  /* ---------- product gallery + lightbox ---------- */
  var gallery = $('[data-gallery]');
  var mainImg = $('[data-gallery-main]');
  var lb = $('#lightbox');
  var lbImg = $('#lightboxImg');
  var lbList = [];
  var lbIndex = 0;

  function openLightbox(list, idx) {
    if (!lb || !list.length) return;
    lbList = list; lbIndex = idx;
    lbImg.src = list[idx];
    lb.hidden = false;
    lb.setAttribute('aria-hidden', 'false');
    doc.body.style.overflow = 'hidden';
    var c = $('[data-lb-close]', lb); if (c) c.focus();
  }
  function closeLightbox() {
    if (!lb || lb.hidden) return;
    lb.hidden = true;
    lb.setAttribute('aria-hidden', 'true');
    doc.body.style.overflow = '';
  }
  function stepLightbox(d) {
    if (!lbList.length) return;
    lbIndex = (lbIndex + d + lbList.length) % lbList.length;
    lbImg.src = lbList[lbIndex];
  }
  if (lb) {
    $$('[data-lb-close]', lb).forEach(function (b) { b.addEventListener('click', closeLightbox); });
    $$('[data-lb-prev]', lb).forEach(function (b) { b.addEventListener('click', function () { stepLightbox(-1); }); });
    $$('[data-lb-next]', lb).forEach(function (b) { b.addEventListener('click', function () { stepLightbox(1); }); });
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLightbox(); });
    doc.addEventListener('keydown', function (e) {
      if (!lb.hidden && e.key === 'ArrowLeft') stepLightbox(-1);
      if (!lb.hidden && e.key === 'ArrowRight') stepLightbox(1);
    });
  }
  if (mainImg) {
    var thumbs = $$('[data-gallery-thumb]', gallery);
    var fulls = thumbs.map(function (t) { return t.getAttribute('data-full'); });
    thumbs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        var src = fulls[i];
        if (!src || !mainImg) return;
        mainImg.classList.add('is-switching');
        window.setTimeout(function () {
          mainImg.src = src;
          mainImg.classList.remove('is-switching');
        }, 180);
        thumbs.forEach(function (x) { x.classList.remove('is-active'); });
        t.classList.add('is-active');
      });
    });
    var mainWrap = mainImg.closest('.gallery__main');
    if (mainWrap) mainWrap.addEventListener('click', function () { openLightbox(fulls, 0); });
  }
  $$('.prose img').forEach(function (img) {
    img.addEventListener('click', function () { openLightbox([img.currentSrc || img.src], 0); });
  });

  /* ---------- YouTube facade ---------- */
  $$('.video-card__frame[data-yt]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-yt');
      var iframe = doc.createElement('iframe');
      iframe.src = 'https://www.youtube.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
      iframe.title = btn.getAttribute('aria-label') || 'Видео';
      iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      iframe.setAttribute('allowfullscreen', '');
      iframe.setAttribute('loading', 'eager');
      btn.innerHTML = '';
      btn.appendChild(iframe);
      btn.style.cursor = 'default';
    });
  });

  /* ---------- share ---------- */
  var shareBtn = $('[data-share]');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var url = window.location.href;
      var note = $('.share-note');
      var done = function () { if (note) { note.textContent = 'Ссылка скопирована'; window.setTimeout(function () { note.textContent = ''; }, 2500); } };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt('Скопируйте ссылку:', url); });
      } else { window.prompt('Скопируйте ссылку:', url); }
    });
  }

  /* ---------- order form ---------- */
  var form = $('#contactform');
  if (form) {
    var wrap = form.closest('.order-form');
    var radios = $$('input[type="radio"][name="dostavka[]"]', form);
    var addrHome = $('input[name="adresdver"]', form);
    var addrSklad = $('input[name="adressklad"]', form);
    function syncAddr() {
      var v = (radios.filter(function (r) { return r.checked; })[0] || {}).value || '';
      if (addrHome) addrHome.closest('.form-group').style.display = (v === 'sdekdver' || v === 'belpost') ? '' : 'none';
      if (addrSklad) addrSklad.closest('.form-group').style.display = (v === 'sdeksklad') ? '' : 'none';
    }
    radios.forEach(function (r) { r.addEventListener('change', syncAddr); });
    syncAddr();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var status = wrap ? $('.order-form__status', wrap) : null;
      var val = function (n) { var el = form.elements[n]; return el && el.value ? String(el.value).trim() : ''; };
      var name = val('name'), phone = val('phone'), email = val('email'), text = val('text');
      var addr1 = val('adresdver'), addr2 = val('adressklad');
      var dv = (radios.filter(function (r) { return r.checked; })[0] || {});
      var labels = {
        samovyvoz: 'Самовывоз (г. Минск)',
        belpost: 'Белпочта (по Беларуси)',
        sdeksklad: 'ТК СДЭК, до склада (по России и др.)',
        sdekdver: 'ТК СДЭК, до двери, курьером (по России и др.)'
      };
      var errors = [];
      if (!name) errors.push('укажите фамилию и имя');
      if (!phone) errors.push('укажите телефон');
      if (!text) errors.push('напишите сорта и количество');
      if (errors.length) {
        if (wrap) wrap.classList.add('is-error');
        if (status) status.textContent = 'Проверьте форму: ' + errors.join(', ') + '.';
        return;
      }
      if (wrap) wrap.classList.remove('is-error');
      var body = [
        'Заявка на саженцы с сайта klubnika-malina.by',
        '',
        'ФИО: ' + name,
        'Телефон: ' + phone,
        'E-mail: ' + (email || '—'),
        'Способ доставки: ' + (labels[dv.value] || dv.value || '—'),
        addr1 ? 'Домашний адрес: ' + addr1 : '',
        addr2 ? 'Адрес склада СДЭК: ' + addr2 : '',
        '',
        'Заявка (сорта и количество):',
        text
      ].filter(function (l, i, a) { return l !== '' || a[i - 1] !== ''; }).join('\r\n');
      var mailto = 'mailto:svetlana4978@mail.ru?subject=' + encodeURIComponent('Заявка на саженцы с сайта') + '&body=' + encodeURIComponent(body);
      if (status) status.textContent = 'Открываем почтовую программу с готовым письмом… Если окно не открылось — напишите на svetlana4978@mail.ru или в WhatsApp +375 (29) 319-27-28.';
      window.location.href = mailto;
    });
  }

  /* ---------- home slides (original collection photos) ---------- */
  var track = $('[data-slides]');
  if (track) {
    var slides = $$('.slide', track);
    var dots = $$('[data-slide-to]');
    var slideIdx = function () {
      var c = track.scrollLeft + track.clientWidth / 2;
      var best = 0, bd = Infinity;
      slides.forEach(function (s, i) {
        var mid = s.offsetLeft - track.offsetLeft + s.offsetWidth / 2;
        var d = Math.abs(mid - c);
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    };
    var syncDots = function () {
      var i = slideIdx();
      dots.forEach(function (d, k) { d.classList.toggle('is-active', k === i); });
    };
    var goSlide = function (i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      var s = slides[i];
      track.scrollTo({ left: s.offsetLeft - track.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
    };
    var prevB = $('[data-slide-prev]'), nextB = $('[data-slide-next]');
    if (prevB) prevB.addEventListener('click', function () { goSlide(slideIdx() - 1); });
    if (nextB) nextB.addEventListener('click', function () { goSlide(slideIdx() + 1); });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { goSlide(i); }); });
    var st; track.addEventListener('scroll', function () { window.clearTimeout(st); st = window.setTimeout(syncDots, 80); }, { passive: true });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); goSlide(slideIdx() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goSlide(slideIdx() - 1); }
    });
    syncDots();
  }

  /* ---------- back to top ---------- */
  var toTop = $('[data-to-top]');
  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
  }
})();
