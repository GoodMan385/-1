/* Клубника-малина — анимация hero-сцены: блики на ягодах, капли и искры */
(function () {
  'use strict';
  var canvas = document.querySelector('[data-berry-canvas]');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var wrapper = canvas.parentElement;
  var stage = document.querySelector('[data-berry-stage]');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || window.innerWidth < 720;
  var DPR = Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.75);
  var TAU = Math.PI * 2;
  var W = 0, H = 0;

  function resize() {
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  /* seeded random for stable particle layout */
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /* glints: positions as fractions of the berry image (highlights, splash, dew) */
  var GLINTS = [
    [0.30, 0.50, 10, 0.0, 1.05], [0.42, 0.455, 7, 1.3, 1.35], [0.385, 0.555, 8, 2.2, 1.15], [0.48, 0.57, 6, 0.6, 1.5],
    [0.57, 0.555, 9, 1.8, 1.1], [0.68, 0.555, 11, 0.35, 1.25], [0.625, 0.635, 7, 2.6, 1.55], [0.745, 0.585, 8, 1.1, 1.35],
    [0.245, 0.365, 8, 0.95, 1.25], [0.52, 0.33, 7, 2.25, 1.45], [0.78, 0.365, 9, 1.55, 1.05], [0.84, 0.45, 6, 0.25, 1.6],
    [0.15, 0.335, 6, 2.8, 1.25], [0.5, 0.635, 8, 1.0, 1.35], [0.25, 0.405, 6, 0.5, 1.55], [0.70, 0.42, 7, 1.9, 1.25],
    [0.095, 0.25, 5, 2.4, 1.05], [0.88, 0.28, 5, 0.8, 1.45],
    [0.335, 0.60, 5, 1.35, 1.8], [0.60, 0.68, 5, 2.05, 1.9], [0.455, 0.505, 5, 0.45, 1.7], [0.55, 0.47, 4.5, 2.5, 1.6]
  ];

  /* soft floating bokeh + water droplets that rise across the frame */
  var rand = rng(20261226);
  var BOKEH = [];
  for (var i = 0; i < 7; i++) {
    BOKEH.push({
      x: 0.12 + rand() * 0.76,
      y: 0.12 + rand() * 0.76,
      r: 9 + rand() * 20,
      phase: rand() * TAU,
      speed: 0.22 + rand() * 0.3,
      drift: 10 + rand() * 22,
      warm: rand() > 0.45
    });
  }
  var DROPS = [];
  var DROP_N = lowPower ? 16 : 30;
  function spawnDrop(d, randomY) {
    d.x = 0.08 + rand() * 0.84;
    d.y = randomY ? rand() : 1.04 + rand() * 0.12;
    d.r = 0.9 + Math.pow(rand(), 1.8) * 3.4;
    d.vy = 0.035 + rand() * 0.075;
    d.sway = 5 + rand() * 14;
    d.phase = rand() * TAU;
    d.life = 0;
    d.max = 3.2 + rand() * 4.2;
    d.twinkle = 1.2 + rand() * 2.2;
    return d;
  }
  for (var j = 0; j < DROP_N; j++) {
    var d = spawnDrop({}, true);
    d.life = rand() * d.max;
    DROPS.push(d);
  }

  function imgBox() {
    var wr = wrapper.getBoundingClientRect();
    var cr = canvas.getBoundingClientRect();
    return { x: wr.left - cr.left, y: wr.top - cr.top, w: wr.width, h: wr.height };
  }

  function drawGlint(x, y, r, alpha) {
    if (alpha <= 0.015) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
    g.addColorStop(0, 'rgba(255,248,236,' + (alpha * 0.95) + ')');
    g.addColorStop(0.28, 'rgba(255,208,160,' + (alpha * 0.5) + ')');
    g.addColorStop(1, 'rgba(255,120,100,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.6, 0, TAU);
    ctx.fill();

    /* four-point star: long vertical + short horizontal rays */
    var len = r * 2.1;
    var w = Math.max(0.8, r * 0.11);
    ctx.save();
    ctx.translate(x, y);
    var vg = ctx.createLinearGradient(0, -len, 0, len);
    vg.addColorStop(0, 'rgba(255,242,224,0)');
    vg.addColorStop(0.5, 'rgba(255,252,244,' + alpha + ')');
    vg.addColorStop(1, 'rgba(255,242,224,0)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.moveTo(0, -len); ctx.quadraticCurveTo(w, -w, w, 0);
    ctx.quadraticCurveTo(w * 0.4, w * 0.4, len * 0.72, 0);
    ctx.quadraticCurveTo(w * 0.4, -w * 0.4, w, 0);
    ctx.quadraticCurveTo(w, -w, 0, -len);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(len * 0.72, 0); ctx.quadraticCurveTo(w, w * 0.4, 0, len);
    ctx.quadraticCurveTo(-w, w * 0.4, -len * 0.72, 0);
    ctx.quadraticCurveTo(-w, -w * 0.4, 0, -len);
    ctx.quadraticCurveTo(w, -w * 0.4, len * 0.72, 0);
    ctx.fill();
    ctx.restore();
  }

  function drawDrop(x, y, r, alpha) {
    if (alpha <= 0.01) return;
    var g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.38, r * 0.06, x, y, r * 1.15);
    g.addColorStop(0, 'rgba(255,250,242,' + (alpha * 0.95) + ')');
    g.addColorStop(0.24, 'rgba(255,214,180,' + (alpha * 0.42) + ')');
    g.addColorStop(0.72, 'rgba(255,150,120,' + (alpha * 0.16) + ')');
    g.addColorStop(1, 'rgba(255,120,100,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.15, 0, TAU);
    ctx.fill();
    /* glassy rim + specular dot */
    ctx.strokeStyle = 'rgba(255,230,205,' + (alpha * 0.5) + ')';
    ctx.lineWidth = Math.max(0.6, r * 0.16);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.82, -1.25, 1.05);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,250,' + (alpha * 0.85) + ')';
    ctx.beginPath();
    ctx.arc(x - r * 0.32, y - r * 0.36, Math.max(0.55, r * 0.17), 0, TAU);
    ctx.fill();
  }

  var visible = true;
  if ('IntersectionObserver' in window && stage) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: 0.01 }).observe(stage);
  }

  function paint(t) {
    ctx.clearRect(0, 0, W, H);
    var box = imgBox();
    if (box.w <= 0 || box.h <= 0) return;
    var sizeK = Math.max(0.62, Math.min(1.14, box.w / 560));
    ctx.globalCompositeOperation = 'lighter';

    /* warm bokeh drifting behind the sparkles */
    for (var b = 0; b < BOKEH.length; b++) {
      var o = BOKEH[b];
      var bx = o.x * W + Math.sin(t * o.speed + o.phase) * o.drift;
      var by = o.y * H + Math.cos(t * o.speed * 0.8 + o.phase) * o.drift * 0.7;
      var ba = 0.1 + 0.08 * Math.sin(t * 0.9 + o.phase);
      if (ba <= 0.01) continue;
      var bg = ctx.createRadialGradient(bx, by, 0, bx, by, o.r * sizeK);
      bg.addColorStop(0, o.warm ? 'rgba(255,214,150,' + ba + ')' : 'rgba(255,120,120,' + ba + ')');
      bg.addColorStop(1, 'rgba(255,120,100,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, o.r * sizeK, 0, TAU);
      ctx.fill();
    }

    /* water droplets rising with slight sway */
    for (var k = 0; k < DROPS.length; k++) {
      var p = DROPS[k];
      p.life += 1 / 60;
      p.y -= p.vy / 60;
      if (p.life >= p.max || p.y < -0.1) {
        spawnDrop(p, false);
        continue;
      }
      var px = (p.x + Math.sin(t * 0.65 + p.phase) * 0.012) * W;
      var py = p.y * H;
      var lifeA = Math.min(1, p.life / 0.7) * Math.min(1, (p.max - p.life) / 0.9);
      var tw = 0.68 + 0.32 * Math.sin(t * p.twinkle + p.phase);
      var da = Math.max(0, lifeA * tw * 0.82);
      drawDrop(px, py, p.r * sizeK, da);
    }

    /* glints pinned to berry / splash highlights */
    for (var g = 0; g < GLINTS.length; g++) {
      var s = GLINTS[g];
      var x = box.x + s[0] * box.w;
      var y = box.y + s[1] * box.h;
      var wave = Math.sin(t * s[4] + s[3]);
      var alpha = Math.pow(Math.max(0, wave), 2.6) * 0.95 + 0.04;
      drawGlint(x, y, s[2] * sizeK, alpha);
    }
  }

  /* first frame right away so glints are visible before the loop starts */
  paint(0.9);
  window.__kmBerry = { paint: paint };
  if (reduce) return;

  var heroImg = wrapper.querySelector('img');
  if (heroImg && !heroImg.complete) {
    heroImg.addEventListener('load', function () { if (document.hidden) paint(0.9); }, { once: true });
  }

  var start = performance.now();
  function frame(now) {
    window.requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    paint((now - start) / 1000);
  }
  window.requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) paint((performance.now() - start) / 1000);
  });
})();
