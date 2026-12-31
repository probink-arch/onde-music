import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const url = process.argv[2] || 'http://127.0.0.1:8085/';
const port = 9231;
const outDir = path.join(process.cwd(), 'perf-v2');
mkdirSync(outDir, { recursive: true });

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function waitForDebugger() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return response.json();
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

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'evaluate failed');
  return result.result.value;
}

async function waitForHome(cdp) {
  await evaluate(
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
}

async function pointFor(cdp, finder) {
  return evaluate(
    cdp,
    `(() => {
      const node = (${finder});
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, label: node.getAttribute('aria-label') || (node.innerText || '').slice(0, 40) };
    })()`,
  );
}

async function clickPoint(cdp, point) {
  if (!point) return false;
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  return true;
}

async function collectInp(cdp, action) {
  await evaluate(
    cdp,
    `window.__ondeInp = [];
     window.__ondeObs && window.__ondeObs.disconnect();
     window.__ondeObs = new PerformanceObserver((list) => {
       for (const entry of list.getEntries()) {
         window.__ondeInp.push({ name: entry.name, duration: entry.duration, interactionId: entry.interactionId || 0 });
       }
     });
     window.__ondeObs.observe({ type: 'event', durationThreshold: 16, buffered: false });
     true;`,
  );
  const ok = await action();
  await new Promise((resolve) => setTimeout(resolve, 800));
  const events = await evaluate(cdp, `window.__ondeObs && window.__ondeObs.disconnect(); window.__ondeInp || []`);
  const interactions = events.filter((entry) => entry.interactionId);
  return {
    ok,
    inp: interactions.length ? Math.max(...interactions.map((entry) => entry.duration)) : null,
    interactionCount: interactions.length,
    events: events.slice(0, 12),
  };
}

const child = spawn(
  edge,
  [`--remote-debugging-port=${port}`, '--headless=new', '--disable-gpu', '--user-data-dir=' + path.join(outDir, 'edge-profile-inp5'), 'about:blank'],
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

  const clickLabel = (label) => async () => clickPoint(cdp, await pointFor(cdp, `[...document.querySelectorAll('[aria-label]')].find((item) => item.getAttribute('aria-label') === '${label}')`));
  const clickText = (label) => async () => clickPoint(cdp, await pointFor(cdp, `[...document.querySelectorAll('[role="tab"], div, span')].find((item) => (item.innerText || '').trim() === '${label}')`));
  const openSearch = async (query) => {
    await clickText('Recherche')();
    await new Promise((resolve) => setTimeout(resolve, 500));
    const input = await pointFor(cdp, `document.querySelector('input')`);
    await clickPoint(cdp, input);
    await cdp.send('Input.insertText', { text: query });
    await new Promise((resolve) => setTimeout(resolve, 900));
  };
  const miniPlayerPoint = () =>
    pointFor(
      cdp,
      `(() => {
        const nodes = [...document.querySelectorAll('[aria-label="Pause"], [aria-label="Lecture"]')].filter((item) => item.getBoundingClientRect().width > 0);
        const node = nodes.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
        return node ? node.parentElement : null;
      })()`,
    );
  const playHomeCard = async () => {
    await clickPoint(cdp, await pointFor(cdp, `[...document.querySelectorAll('[aria-label]')].find((item) => item.getAttribute('aria-label') === 'Parfum quartier')`));
    await evaluate(
      cdp,
      `new Promise((resolve) => {
        const start = Date.now();
        const tick = () => {
          if ([...document.querySelectorAll('[aria-label="Pause"], [aria-label="Lecture"]')].some((item) => item.getBoundingClientRect().width > 0)) resolve(true);
          else if (Date.now() - start > 4000) resolve(false);
          else setTimeout(tick, 100);
        };
        tick();
      })`,
    );
  };
  const openPlayer = async () => {
    await playHomeCard();
    await clickPoint(cdp, await miniPlayerPoint());
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return Boolean(await pointFor(cdp, `[...document.querySelectorAll('[aria-label]')].find((item) => item.getAttribute('aria-label') === 'Suivant')`));
  };

  const scenarios = {
    card: { action: clickLabel('Parfum quartier') },
    library: { action: clickText('Bibliothèque') },
    tabs: { action: clickText('Découverte') },
    search: {
      setup: async () => {
        await clickText('Recherche')();
        await new Promise((resolve) => setTimeout(resolve, 500));
      },
      action: async () => {
        const point = await pointFor(cdp, `document.querySelector('input')`);
        await clickPoint(cdp, point);
        await cdp.send('Input.insertText', { text: 'Get Lucky' });
        return Boolean(point);
      },
    },
    artist: {
      setup: async () => {
        await openSearch('Daft Punk');
        await new Promise((resolve) => setTimeout(resolve, 1600));
      },
      action: clickText('Daft Punk'),
    },
    album: { setup: () => openSearch('Get Lucky'), action: clickText('Get Lucky') },
    favorite: { setup: openPlayer, action: clickLabel('Favori') },
    playlist: { setup: () => openSearch('Get Lucky'), action: clickLabel('Options du titre') },
    player: {
      setup: playHomeCard,
      action: async () => clickPoint(cdp, await miniPlayerPoint()),
    },
    'next-track': { setup: openPlayer, action: clickLabel('Suivant') },
  };

  const runs = [];
  for (let index = 1; index <= 5; index += 1) {
    const samples = [];
    for (const [name, scenario] of Object.entries(scenarios)) {
      await cdp.send('Page.navigate', { url });
      await waitForHome(cdp);
      if (scenario.setup) await scenario.setup();
      const sample = { name, ...(await collectInp(cdp, scenario.action)) };
      samples.push(sample);
      console.log(JSON.stringify({ run: index, name, inp: sample.inp, ok: sample.ok, interactionCount: sample.interactionCount }));
    }
    runs.push({ run: index, samples });
  }

  const names = Object.keys(scenarios);
  const medianByScenario = Object.fromEntries(
    names.map((name) => {
      const values = runs.map((run) => run.samples.find((sample) => sample.name === name)?.inp).filter((value) => value != null);
      return [name, values.length ? median(values) : null];
    }),
  );
  const all = Object.values(medianByScenario).filter((value) => value != null);
  const summary = {
    url,
    note: 'INP mesuré via PerformanceObserver event/interactionId après des clics CDP. Le TBT Lighthouse n’est pas utilisé. Les ouvertures artiste/album par navigation sont des durées de navigation, pas un INP de clic.',
    runs,
    medianByScenario,
    medianInp: all.length ? median(all) : null,
  };
  writeFileSync(path.join(outDir, 'inp-summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ medianInp: summary.medianInp, medianByScenario }));
  ws.close();
} finally {
  child.kill();
}
