// dev/trace-shot.mjs — trace one shot's trajectory frame by frame.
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
await sleep(8000);
await evalJs(`const c = __stormcup.controlled; c.pos.set(40, 0, -4); __stormcup.ball.owner = c; __stormcup.ball.pos.set(40, 0.42, -4); __stormcup.aim = {x: 52.5, z: -3}; __stormcup.clock.phase = 'play'; __stormcup.clock.minutes = 10;`);
await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyF', key: 'f', windowsVirtualKeyCode: 70, nativeVirtualKeyCode: 70 });
await sleep(8000);
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyF', key: 'f', windowsVirtualKeyCode: 70, nativeVirtualKeyCode: 70 });
for (let i = 0; i < 14; i++) {
  await sleep(700);
  console.log(await evalJs(
    `\`t=${i} ball=(\${__stormcup.ball.pos.x.toFixed(1)},\${__stormcup.ball.pos.z.toFixed(1)}) h=\${__stormcup.ball.height.toFixed(2)} v=\${__stormcup.ball.vel.length().toFixed(1)} owner=\${__stormcup.ball.owner ? __stormcup.ball.owner.name : 'none'} score=\${__stormcup.score.home}-\${__stormcup.score.away} phase=\${__stormcup.clock.phase} shots=\${__stormcup.stats.shots} saves=\${__stormcup.stats.saves}\``));
}
process.exit(0);
