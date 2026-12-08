// Takes the game's screenshots: serves game/, opens each ?shot= scene in headless Chrome at
// 1280x720 through the DevTools protocol and saves the frame as a JPEG under screenshots/.
// usage: node tools/shoot.mjs <outdir> name=query [name=query ...]
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const root = resolve('game');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = join(root, p);
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(8099);

const [outDir, ...jobs] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const profile = join(tmpdir(), `shoot-${Date.now()}`);
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, '--window-size=1280,720', '--hide-scrollbars', '--force-device-scale-factor=1', 'about:blank'], { stdio: 'ignore' });

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:9333/json')).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('chrome did not start');
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const waiting = new Map();
ws.addEventListener('message', (m) => {
  const msg = JSON.parse(m.data);
  if (msg.method === 'Runtime.exceptionThrown') console.log('PAGE ERROR', JSON.stringify(msg.params.exceptionDetails).slice(0, 600));
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') console.log('CONSOLE', JSON.stringify(msg.params.args).slice(0, 400));
  if (msg.id && waiting.has(msg.id)) {
    waiting.get(msg.id)(msg);
    waiting.delete(msg.id);
  }
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
for (const job of jobs) {
  const cut = job.indexOf('=');
  const name = job.slice(0, cut);
  const query = job.slice(cut + 1);
  await send('Page.navigate', { url: `http://127.0.0.1:8099/index.html${query.startsWith('?') ? query : '?' + query}` });
  let ok = false;
  for (let i = 0; i < 300 && !ok; i++) {
    await new Promise((r) => setTimeout(r, 100));
    const r = await send('Runtime.evaluate', { expression: 'document.body && document.body.dataset.ready === "1"', returnByValue: true });
    ok = r.result && r.result.result && r.result.result.value === true;
  }
  const errs = await send('Runtime.evaluate', { expression: 'window.__err || ""', returnByValue: true });
  for (const q of [88, 82, 76, 70, 64]) {
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: q, clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 } });
    const buf = Buffer.from(shot.result.data, 'base64');
    if (buf.length <= 250 * 1024 || q === 64) {
      writeFileSync(join(outDir, name), buf);
      console.log(`${name}: ${ok ? 'ready' : 'NOT READY'} q${q} ${buf.length} bytes ${errs.result?.result?.value || ''}`);
      break;
    }
  }
}
ws.close();
chrome.kill();
server.close();
setTimeout(() => process.exit(0), 300);
