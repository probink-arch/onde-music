import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const url = process.argv[2] || 'http://127.0.0.1:8085/';
const tag = process.argv[3] || 'heap';
const outDir = path.join(process.cwd(), 'perf-v2');
mkdirSync(outDir, { recursive: true });

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function waitForDebugger(port) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
    } catch {
      // Edge is still starting.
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

async function measureOnce(index) {
  const port = 9300 + index;
  const child = spawn(
    edge,
    [
      `--remote-debugging-port=${port}`,
      '--headless=new',
      '--disable-gpu',
      `--user-data-dir=${path.join(outDir, `edge-profile-${tag}-${index}`)}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  try {
    await waitForDebugger(port);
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
    await cdp.send('Performance.enable');
    await cdp.send('Page.navigate', { url });
    await new Promise((resolve) => setTimeout(resolve, 4000));
    const metrics = await cdp.send('Performance.getMetrics');
    const heap = metrics.metrics.find((item) => item.name === 'JSHeapUsedSize')?.value ?? null;
    ws.close();
    return heap;
  } finally {
    child.kill();
  }
}

const runs = [];
for (let index = 1; index <= 5; index += 1) {
  const heap = await measureOnce(index);
  runs.push({ run: index, jsHeapUsedSize: heap });
  console.log(JSON.stringify({ tag, run: index, jsHeapUsedSize: heap }));
}
const values = runs.map((run) => run.jsHeapUsedSize).filter((value) => value != null);
const summary = { url, tag, runs, medianJsHeapUsedSize: values.length ? median(values) : null };
writeFileSync(path.join(outDir, `${tag}-heap-summary.json`), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary));
