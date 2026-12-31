import { spawn } from 'node:child_process';
import path from 'node:path';

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9230;

async function waitForDebugger() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('debugger unavailable');
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

const child = spawn(
  edge,
  [`--remote-debugging-port=${port}`, '--headless=new', '--disable-gpu', `--user-data-dir=${path.join(process.cwd(), 'perf-v2', 'edge-profile-debug2')}`, 'about:blank'],
  { stdio: 'ignore' },
);

try {
  await waitForDebugger();
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((item) => item.type === 'page') ?? targets[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });
  const cdp = new Cdp(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8085/' });
  const ready = await evaluate(
    cdp,
    `new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        if (document.body && document.body.innerText.includes('Rap français')) resolve(true);
        else if (Date.now() - start > 15000) resolve(false);
        else setTimeout(tick, 100);
      };
      tick();
    })`,
  );
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const card = await evaluate(
    cdp,
    `(() => {
      const node = [...document.querySelectorAll('[aria-label]')].find((item) => item.getAttribute('aria-label') === 'Parfum quartier');
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, w: rect.width, h: rect.height, vw: window.innerWidth, vh: window.innerHeight };
    })()`,
  );
  console.log(JSON.stringify({ ready, card }));
  if (card) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: card.x, y: card.y });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: card.x, y: card.y, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: card.x, y: card.y, button: 'left', clickCount: 1 });
  }
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const after = await evaluate(
    cdp,
    `({
      pause: [...document.querySelectorAll('[aria-label="Pause"], [aria-label="Lecture"]')].map((node) => {
        const rect = node.getBoundingClientRect();
        return { label: node.getAttribute('aria-label'), x: rect.left, y: rect.top, w: rect.width, h: rect.height, parent: node.parentElement && node.parentElement.tagName };
      }),
      textHasPause: document.body.innerText.includes('Pause') || Boolean(document.querySelector('[aria-label="Pause"]')),
    })`,
  );
  console.log(JSON.stringify({ after }, null, 2));
  ws.close();
} finally {
  child.kill();
}
