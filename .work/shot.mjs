// Live headless Chrome check (CDP): real time, real rAF, screenshot + animation probe
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = process.argv[2] || 'http://127.0.0.1:4173/';
const OUT = process.argv[3] || '.work/shots/live.png';
const W = Number(process.argv[4] || 1440);
const H = Number(process.argv[5] || 900);
const MOBILE = W < 600;
const PORT = 9333 + Math.floor(Math.random() * 300);
const profile = path.join(os.tmpdir(), 'km-cdp-' + Date.now());

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
  '--window-size=' + W + ',' + H, 'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function getWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('no devtools');
}

const ws = new WebSocket(await getWs());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const waiting = new Map();
const exceptions = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || ''));
};
const send = (method, params = {}) => new Promise((res) => {
  const mid = ++id;
  waiting.set(mid, res);
  ws.send(JSON.stringify({ id: mid, method, params }));
});
const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  return r.result?.result?.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: MOBILE });
const loaded = new Promise((res) => {
  const prev = ws.onmessage;
  ws.onmessage = (ev) => {
    prev(ev);
    const m = JSON.parse(ev.data);
    if (m.method === 'Page.loadEventFired') res();
  };
});
await send('Page.navigate', { url: URL });
await Promise.race([loaded, sleep(8000)]);
await sleep(3600);

const probe = await evalJs(`(async()=>{
  const q=s=>document.querySelector(s);
  const b=s=>{const e=q(s); if(!e) return null; const r=e.getBoundingClientRect(); return {t:Math.round(r.top),b:Math.round(r.bottom),h:Math.round(r.height),w:Math.round(r.width)}};
  const c=q('[data-berry-canvas]');
  const sum=()=>{ if(!c) return 0; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let s=0; for(let i=3;i<d.length;i+=4) s+=d[i]; return s; };
  const a=sum(); await new Promise(r=>setTimeout(r,450)); const b2=sum();
  return JSON.stringify({hidden:document.hidden,vis:document.visibilityState,header:b('#siteHeader'),topbar:b('.topbar'),hero:b('.hero'),stage:b('.hero__stage'),img:b('.hero__berry-img'),tagT:b('.hero__tag--top'),tagB:b('.hero__tag--bottom'),title:b('.hero__title'),actions:b('.hero__actions'),stats:b('.hero__stats'),scroll:b('.hero__scroll'),berryOpacity:getComputedStyle(q('.hero__berry')).opacity,lineTransform:getComputedStyle(q('.hero__line > span')).transform,canvasA:a,canvasB:b2,canvasAnimating:a>0&&a!==b2,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,nav:getComputedStyle(q('.main-nav')).display,burger:getComputedStyle(q('.burger')).display,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches});
})()`);
console.log('PROBE', probe);
console.log('EXCEPTIONS', JSON.stringify(exceptions));
const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
console.log('saved', OUT);
ws.close();
chrome.kill();
await sleep(300);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
