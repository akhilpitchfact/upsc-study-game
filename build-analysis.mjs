// Builds data/analysis.json from the past-paper CSVs in ../data. Run: node build-analysis.mjs
import fs from 'node:fs';
// Source CSVs: ../data in the project folder, or ./analysis in the repo.
const DIR = ['../data/', './analysis/'].map(d => new URL(d, import.meta.url))
  .find(u => fs.existsSync(new URL('pyq_cluster_summary.csv', u)));
const OUT = new URL('./data/analysis.json', import.meta.url);

function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(x => x !== ''));
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const read = f => parseCsv(fs.readFileSync(new URL(f, DIR), 'utf8'));

const clusters = read('pyq_cluster_summary.csv').map(r => ({
  subject: r.subject, cluster: r.cluster, total: Number(r.total_4yr) || 0, trend: r.trend,
  years: { 2023: +r.q2023 || 0, 2024: +r.q2024 || 0, 2025: +r.q2025 || 0, 2026: +r.q2026 || 0 },
})).sort((a, b) => b.total - a.total);

const legacy = read('subject_counts_2015_2026.csv').filter(r => r.source === 'legacyias.com');
const COLS = { polity: 'Polity', economy: 'Economy', environment: 'Environment', geography: 'Geography', sci_tech: 'Science & Tech',
  history: 'History', ir: 'International Relations', art_culture: 'Art & Culture', society: 'Society' };
const avg = (col, from, to) => {
  const xs = legacy.filter(r => +r.year >= from && +r.year <= to && r[col] !== '').map(r => +r[col]);
  return xs.length ? Math.round(10 * xs.reduce((a, b) => a + b, 0) / xs.length) / 10 : null;
};
const subjects = Object.entries(COLS).map(([col, name]) => ({ name, early: avg(col, 2015, 2020), recent: avg(col, 2023, 2026) }))
  .sort((a, b) => (b.recent ?? 0) - (a.recent ?? 0));

fs.writeFileSync(OUT, JSON.stringify({ built: new Date().toISOString().slice(0, 10), source: 'upsc/data (Legacy IAS counts; own tagging of 2023-2026 GS Paper I)', subjects, clusters }, null, 1));
console.log('analysis.json:', subjects.length, 'subjects,', clusters.length, 'clusters');
