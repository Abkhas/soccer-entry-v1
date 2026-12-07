// dev/goal-path.mjs — verify a goal can actually be scored in live play.
// Shoots 6 times from close range at the corners; reports goals vs saves.
// Usage: node dev/goal-path.mjs <port> <base-url>
const [, , port, base] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch(`http://localhost:${port}/json/list`)).json();
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const { res } = pending.get(m.id); pending.delete(m.id); res(m.result); }
};
await new Promise((r) => (ws.onopen = r));
await send('Page.enable');
await send('Runtime.enable');
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  return r.result.value;
};
await send('Page.navigate', { url: `${base}/index.html` });
await sleep(4000);
let goals = 0; let saves = 0; let wide = 0;
for (let i = 0; i < 3; i++) {
  const corner = i % 2 === 0 ? -3 : 3;
  await evalJs(`const c = __stormcup.controlled; const k = __stormcup.players.find(p => p.name === 'QUAYLE'); k.pos.set(50, 0, 0); c.pos.set(40, 0, ${i % 2 === 0 ? -4 : 4}); __stormcup.ball.owner = c; __stormcup.ball.pos.set(40, 0.42, ${i % 2 === 0 ? -4 : 4}); __stormcup.aim = {x: 52.5, z: ${corner}}; __stormcup.clock.phase = 'play'; __stormcup.clock.minutes = 10;`);
  // Hold F the way a human does: long enough that a slow software-rendered
  // frame actually observes the key held (SwiftShader runs ~2 fps here).
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyF', key: 'f', windowsVirtualKeyCode: 70, nativeVirtualKeyCode: 70 });
  await sleep(8000); // a full-power shot needs a long hold at ~2 fps here
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyF', key: 'f', windowsVirtualKeyCode: 70, nativeVirtualKeyCode: 70 });
  await sleep(8000);
  const s = await evalJs(`__stormcup.score.home + '-' + __stormcup.score.away + ' shots=' + __stormcup.stats.shots + ' saves=' + __stormcup.stats.saves + ' phase=' + __stormcup.clock.phase`);
  console.log(`attempt ${i + 1} (corner ${corner}): ${s}`);
  const g = await evalJs(`__stormcup.score.home`);
  if (g > goals) goals = g;
  saves = await evalJs(`__stormcup.stats.saves`);
  if (i < 5) await evalJs(`__stormcup.clock.phase = 'play'; __stormcup.clock.phaseT = 0;`);
}
console.log(`GOALS ${goals} SAVES ${saves}`);
process.exit(0);
