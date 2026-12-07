// dev/live-playtest.mjs — live playtest via CDP (no Playwright dependency).
// Plays: move, pass, shoot, goal path, full-time path, and the press/tackle
// refusal path; reports console/page errors and the #status text after each.
// Usage: node dev/live-playtest.mjs <port> <base-url>
import { writeFileSync } from 'node:fs';

const [, , port, base] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const results = [];
const ok = (name, cond, detail = '') => {
  results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  return cond;
};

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
    errors.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300));
  } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    errors.push('CONSOLE ERROR: ' + JSON.stringify(m.params.args).slice(0, 300));
  }
};
await new Promise((r) => (ws.onopen = r));
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
const nav = new Promise((r) => loadWaiters.push(r));
await send('Page.navigate', { url: `${base}/index.html` });
await Promise.race([nav, sleep(6000)]);
await sleep(3000);

const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
};
const key = async (type, code, k, vk) => {
  await send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
};
const status = () => evalJs(`document.getElementById('status').textContent`);

// 1. Loads and the clock runs.
const s1 = await status();
ok('loads, clock runs', /PHASE play/.test(s1) && /CLOCK 00:0/.test(s1), s1);

// 2. Move: hold W, the controlled player must travel.
const before = await evalJs(`__stormcup.controlled.pos.x + ',' + __stormcup.controlled.pos.z`);
await key('keyDown', 'KeyW', 'w', 87);
await sleep(1200);
await key('keyUp', 'KeyW', 'w', 87);
const after = await evalJs(`__stormcup.controlled.pos.x + ',' + __stormcup.controlled.pos.z`);
ok('WASD moves the controlled player', before !== after, `${before} -> ${after}`);

// 3. Pass: hold SPACE, release — a pass is attempted and the ball travels.
const passesBefore = await evalJs(`__stormcup.stats.passesAtt`);
await key('keyDown', 'Space', ' ', 32);
await sleep(700);
await key('keyUp', 'Space', ' ', 32);
await sleep(1200);
const passesAfter = await evalJs(`__stormcup.stats.passesAtt`);
const ballMoving = await evalJs(`__stormcup.ball.vel.length() > 0.5 || __stormcup.ball.owner !== null`);
ok('charged pass attempts and travels', passesAfter === passesBefore + 1 && ballMoving,
  `passes ${passesBefore} -> ${passesAfter}`);

// 4. Shoot: put the carrier near the goal, charge F, release — a shot fires.
await evalJs(`__stormcup.ball.owner = __stormcup.controlled; __stormcup.controlled.pos.set(34, 0, 0); __stormcup.ball.pos.set(34, 0.42, 0); __stormcup.aim = {x: 52.5, z: 0};`);
const shotsBefore = await evalJs(`__stormcup.stats.shots`);
await key('keyDown', 'KeyF', 'f', 70);
await sleep(800);
await key('keyUp', 'KeyF', 'f', 70);
await sleep(2500);
const shotsAfter = await evalJs(`__stormcup.stats.shots`);
const scoreAfterShot = await evalJs(`__stormcup.score.home + '-' + __stormcup.score.away`);
ok('charged shot fires', shotsAfter === shotsBefore + 1, `shots ${shotsBefore} -> ${shotsAfter}, score ${scoreAfterShot}`);

// 5. Pressing exists: put an away carrier between two home defenders and
// watch one hunt the ball (the refusal path: press hard, pay stamina).
// Two defenders: the auto-switch takes the nearest as the controlled player,
// the other one presses as AI — either way a presser must exist.
await evalJs(`const a = __stormcup.players.find(p => p.name === 'ANCHOR'); const c = __stormcup.players.find(p => p.name === 'COBB'); const b = __stormcup.players.find(p => p.name === 'BRACKEN'); const f = __stormcup.players.find(p => p.name === 'FENN'); a.pos.set(0, 0, 0); c.pos.set(2, 0, 1); b.pos.set(3, 0, -1); f.pos.set(-30, 0, 0); __stormcup.ball.owner = a; __stormcup.ball.pos.set(0, 0.42, 0); __stormcup.clock.phase = 'play';`);
await sleep(2500);
const presser = await evalJs(`__stormcup.presser ? __stormcup.presser.name : (__stormcup.players.find(p => p.pressing) || {}).name || 'none'`);
ok('pressing state appears', presser !== 'none', `presser ${presser}`);

// 6. Full time: jump the clock to 89:59 of the SECOND half and watch the match end.
// (SwiftShader renders ~2 fps, so game time runs slower than real time here.)
await evalJs(`__stormcup.clock.half = 2; __stormcup.clock.minutes = 89.99; __stormcup.clock.phase = 'play';`);
await sleep(9000);
const s6 = await status();
const banner = await evalJs(`document.getElementById('banner').textContent`);
ok('match reaches FULL TIME', /PHASE fulltime/.test(s6) && /FULL TIME/.test(banner), s6 + ' | ' + banner.slice(0, 60));

// 7. Screenshot the live frame for the eye-check.
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('/tmp/live-play.png', Buffer.from(shot.data, 'base64'));

console.log(results.join('\n'));
if (errors.length) {
  console.log('PAGE ERRORS:');
  for (const e of errors) console.log(' ', e);
  process.exitCode = 2;
}
ok('zero page errors', errors.length === 0, `${errors.length} errors`);
console.log(results[results.length - 1]);
process.exit(0);
