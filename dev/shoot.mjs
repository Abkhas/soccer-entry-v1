// dev/shoot.mjs — deterministic re-shoot via CDP (no Playwright dependency).
// Captures game/index.html?shot=N twice and prints sha256 of each capture,
// so a staged shot can prove it re-captures byte-identical.
// Usage: node dev/shoot.mjs <port> <base-url> <shot> <out1> <out2>
// Requires a headless Chrome with --remote-debugging-port=<port> already running.
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [, , port, base, shot, out1, out2] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

const list = await (await fetch(`http://localhost:${port}/json/list`)).json();
const page = list.find((t) => t.type === 'page');
if (!page) throw new Error('no page target');
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const loadWaiters = [];
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
  } else if (m.method === 'Page.loadEventFired') {
    loadWaiters.splice(0).forEach((f) => f());
  } else if (m.method === 'Runtime.exceptionThrown') {
    errors.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 400));
  } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    errors.push('CONSOLE ERROR: ' + JSON.stringify(m.params.args).slice(0, 400));
  }
};
await new Promise((r) => (ws.onopen = r));
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
for (const out of [out1, out2]) {
  const p = new Promise((r) => loadWaiters.push(r));
  await send('Page.navigate', { url: `${base}/index.html?shot=${shot}` });
  await Promise.race([p, sleep(6000)]);
  await sleep(3000);
  const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  const buf = Buffer.from(s.data, 'base64');
  writeFileSync(out, buf);
  console.log(out, buf.length, createHash('sha256').update(buf).digest('hex'));
}
if (errors.length) {
  console.log('PAGE ERRORS:');
  for (const e of errors) console.log(' ', e);
  process.exitCode = 2;
}
process.exit(0);
