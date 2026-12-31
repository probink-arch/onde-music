import { spawn } from 'node:child_process';
import path from 'node:path';

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const url = process.argv[2] || 'http://127.0.0.1:8085/';
const port = 9226;

async function waitForDebugger() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
    } catch {
      // still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Edge debugger unavailable');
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
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'evaluate failed');
  return result.result.value;
}

const child = spawn(
  edge,
  [`--remote-debugging-port=${port}`, '--headless=new', '--disable-gpu', `--user-data-dir=${path.join(process.cwd(), 'perf-v2', 'edge-profile-inspect2')}`, 'about:blank'],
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
  await cdp.send('Page.navigate', { url });
  await new Promise((resolve) => setTimeout(resolve, 2500));
  const home = await evaluate(
    cdp,
    `({
      text: document.body.innerText.slice(0, 400),
      labels: [...document.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label')).slice(0, 40),
      tabs: [...document.querySelectorAll('[role="tab"]')].map((node) => node.innerText.trim()),
    })`,
  );
  console.log(JSON.stringify({ step: 'home', home }, null, 2));

  const card = await evaluate(
    cdp,
    `(() => {
      const node = [...document.querySelectorAll('[aria-label]')].find((item) => item.getAttribute('aria-label') === 'Parfum quartier');
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`,
  );
  if (card) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: card.x, y: card.y, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: card.x, y: card.y, button: 'left', clickCount: 1 });
  }
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const afterPlay = await evaluate(
    cdp,
    `({
      labels: [...document.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label')),
      text: document.body.innerText.slice(0, 500),
    })`,
  );
  console.log(JSON.stringify({ step: 'afterPlay', card, afterPlay }, null, 2));

  const mini = await evaluate(
    cdp,
    `(() => {
      const pauses = [...document.querySelectorAll('[aria-label="Pause"], [aria-label="Lecture"]')];
      const node = pauses.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return { x: rect.left - 80, y: rect.top + rect.height / 2, pauseX: rect.left + rect.width / 2, pauseY: rect.top + rect.height / 2, bottom: rect.bottom };
    })()`,
  );
  if (mini) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: mini.x, y: mini.y, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: mini.x, y: mini.y, button: 'left', clickCount: 1 });
  }
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const player = await evaluate(
    cdp,
    `({
      href: location.href,
      labels: [...document.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label')),
      text: document.body.innerText.slice(0, 400),
    })`,
  );
  console.log(JSON.stringify({ step: 'player', mini, player }, null, 2));
  ws.close();
} finally {
  child.kill();
}
