import { readFileSync } from 'node:fs';

const file = process.argv[2];
const report = JSON.parse(readFileSync(file, 'utf8'));
const items = report.audits['network-requests']?.details?.items ?? [];
const rows = items
  .map((item) => ({
    url: item.url,
    transfer: item.transferSize || 0,
    resource: item.resourceSize || 0,
    type: item.resourceType,
    priority: item.priority,
  }))
  .sort((a, b) => b.transfer - a.transfer);
const total = rows.reduce((sum, row) => sum + row.transfer, 0);
console.log(JSON.stringify({ file, requests: rows.length, total, rows }, null, 2));
