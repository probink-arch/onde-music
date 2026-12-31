import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const outDir = path.join(process.cwd(), 'perf-v2');
mkdirSync(outDir, { recursive: true });

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function quote(value) {
  return /[\s()]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value;
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child =
      process.platform === 'win32'
        ? spawn([command, ...args].map(quote).join(' '), { shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
        : spawn(command, args, { shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) reject(new Error(`${command} ${args.join(' ')}\n${stderr.slice(-2000)}`));
      else resolve(stdout);
    });
  });
}

async function lighthouse(url, label, options) {
  const file = path.join(outDir, `${label}.json`);
  const args = [
    'lighthouse',
    url,
    `--chrome-path=${edge}`,
    '--only-categories=performance',
    '--output=json',
    `--output-path=${file}`,
    '--quiet',
    ...options,
  ];
  await run(process.platform === 'win32' ? 'npx.cmd' : 'npx', args);
  const report = JSON.parse((await import('node:fs')).readFileSync(file, 'utf8'));
  const audit = (id) => report.audits[id]?.numericValue ?? null;
  const breakdown = report.audits['lcp-breakdown-insight']?.details?.items ?? [];
  const lcpNode = breakdown.find((item) => item.type === 'node') ?? report.audits['largest-contentful-paint-element']?.details?.items?.[0]?.node;
  const snippet = lcpNode?.snippet ?? null;
  const lcpUrl = snippet?.match(/src="([^"]+)"/)?.[1] ?? report.audits['largest-contentful-paint-element']?.details?.items?.[0]?.url ?? null;
  return {
    label,
    performance: report.categories.performance.score,
    fcp: audit('first-contentful-paint'),
    lcp: audit('largest-contentful-paint'),
    cls: audit('cumulative-layout-shift'),
    tbt: audit('total-blocking-time'),
    observedLcp: report.audits['metrics']?.details?.items?.[0]?.observedLargestContentfulPaint ?? null,
    lcpElement: snippet,
    lcpUrl,
    requests: report.audits['network-requests']?.details?.items?.length ?? null,
    transfer: report.audits['network-requests']?.details?.items?.reduce((sum, item) => sum + (item.transferSize || 0), 0) ?? null,
    config: {
      formFactor: report.configSettings.formFactor,
      throttlingMethod: report.configSettings.throttlingMethod,
    },
  };
}

const target = process.argv[2];
const mode = process.argv[3];
const tag = process.argv[5] || new URL(target).port || 'run';
if (!target || !mode) {
  console.error('usage: node scripts/measure-v2.mjs <url> <desktop-sim|desktop-provided|mobile-sim> [runs] [tag]');
  process.exit(1);
}
const runs = Number(process.argv[4] || 5);
const options = {
  'desktop-sim': ['--preset=desktop'],
  'desktop-provided': ['--preset=desktop', '--throttling-method=provided'],
  'desktop-warm': ['--preset=desktop', '--throttling-method=provided', '--disable-storage-reset'],
  'mobile-sim': ['--form-factor=mobile'],
}[mode];
if (!options) throw new Error(`unknown mode ${mode}`);

const results = [];
for (let index = 1; index <= runs; index += 1) {
  const label = `${tag}-${mode}-${index}`;
  const result = await lighthouse(target, label, options);
  results.push(result);
  console.log(JSON.stringify(result));
}

const summary = {
  url: target,
  mode,
  runs: results,
  median: {
    performance: median(results.map((item) => item.performance)),
    fcp: median(results.map((item) => item.fcp)),
    lcp: median(results.map((item) => item.lcp)),
    cls: median(results.map((item) => item.cls)),
    tbt: median(results.map((item) => item.tbt)),
    observedLcp: median(results.map((item) => item.observedLcp).filter((value) => value != null)),
    transfer: median(results.map((item) => item.transfer)),
    requests: median(results.map((item) => item.requests)),
  },
};
writeFileSync(path.join(outDir, `${tag}-${mode}-summary.json`), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary.median));
