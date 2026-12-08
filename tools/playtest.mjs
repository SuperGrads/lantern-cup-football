// Plays the real game in headless Chrome with scripted key presses (kick off, run, sprint, pass,
// shoot, tackle, pause) through the DevTools protocol, reports page errors and saves frames.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const root = resolve('game');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try { const b = readFileSync(join(root, p)); res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404).end(); }
}).listen(8098);
const out = process.argv[2] || 'out/play';
mkdirSync(out, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9334', `--user-data-dir=${join(tmpdir(), 'pt' + Date.now())}`, '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) { try { const l = await (await fetch('http://127.0.0.1:9334/json')).json(); wsUrl = l.find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {} await new Promise((r) => setTimeout(r, 200)); }
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const wait = new Map(); const errors = [];
ws.addEventListener('message', (m) => { const msg = JSON.parse(m.data);
  if (msg.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 700));
  if (msg.id && wait.has(msg.id)) { wait.get(msg.id)(msg); wait.delete(msg.id); } });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; wait.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEYS = { Enter: 13, KeyD: 68, KeyA: 65, KeyW: 87, KeyS: 83, KeyK: 75, KeyJ: 74, KeyL: 76, ShiftLeft: 16, KeyQ: 81, KeyP: 80, KeyE: 69, Digit3: 51, Space: 32 };
const key = (type, code) => send('Input.dispatchKeyEvent', { type, code, key: code.replace('Key', '').toLowerCase(), windowsVirtualKeyCode: KEYS[code] });
const tap = async (code, ms = 60) => { await key('keyDown', code); await sleep(ms); await key('keyUp', code); };
const snap = async (name) => { const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(out, name), Buffer.from(s.result.data, 'base64')); };
const state = async () => (await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__debug ? window.__debug() : null)', returnByValue: true })).result.result.value;

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8098/index.html?seed=7' });
await sleep(2500);
await snap('0-title.jpg');
await tap('Enter');
await sleep(2500);
await snap('1-kickoff.jpg');
console.log('after kickoff', await state());
await tap('Digit3');
await key('keyDown', 'KeyD'); await key('keyDown', 'ShiftLeft');
await sleep(1800);
await key('keyDown', 'KeyK');
await sleep(500);
await snap('2-charging.jpg');
await key('keyUp', 'KeyK');
await sleep(400);
await snap('3-shot.jpg');
await key('keyUp', 'ShiftLeft'); await key('keyUp', 'KeyD');
for (let i = 0; i < 12; i++) { await tap('KeyJ', 200); await tap('KeyQ'); await key('keyDown', i % 2 ? 'KeyA' : 'KeyW'); await sleep(500); await key('keyUp', i % 2 ? 'KeyA' : 'KeyW'); }
await snap('4-later.jpg');
console.log('later', await state());
await tap('KeyP'); await sleep(300); await snap('5-pause.jpg'); await tap('KeyP');
console.log('errors', errors.length ? errors.join('\n') : 'none');
ws.close(); chrome.kill(); server.close(); setTimeout(() => process.exit(0), 300);
