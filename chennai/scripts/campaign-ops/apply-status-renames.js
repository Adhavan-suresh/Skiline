// Renames status cells to the standard spelling. Safe by design:
//  - only status-column cells of lead rows (phone present) whose standard spelling differs are touched
//  - an undo file (tab, cell, old, new) is written BEFORE any write
//  - each cell is re-read right before writing; if the team changed it meanwhile it is skipped and reported
// Usage: node apply-status-renames.js <Tab1,Tab2,...|ALL> [--apply]
import { google } from 'googleapis';
import fs from 'fs';
import { canonical } from '../../lib/status-map.js';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const APPLY = process.argv.includes('--apply');
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets'] }) });
const STATUS_COL = { 'Ashok Nagar': 'H', Vellore: 'H', Telecaller: 'H', Surat: 'H', Solapur: 'H', LAO: 'H', Thoraipakkam: 'H', 'Founders Office': 'F', Housewives: 'G', Retirees: 'G' };
const want = process.argv[2] === 'ALL' ? Object.keys(STATUS_COL) : process.argv[2].split(',');
const idx = c => c.charCodeAt(0) - 65;
const plan = [];
for (const tab of want) {
  const c = STATUS_COL[tab]; if (!c) throw new Error('unknown tab ' + tab);
  const rows = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${tab}'!A1:S`, valueRenderOption: 'FORMATTED_VALUE' })).data.values || [];
  rows.forEach((r, i) => {
    if (i === 0 || !r[3]) return;
    const old = (r[idx(c)] ?? '').toString(); if (!old.trim()) return;
    const can = canonical(old); if (!can || can === old) return;
    plan.push({ tab, cell: `${c}${i + 1}`, old, new: can });
  });
}
console.log(`planned renames: ${plan.length}`, Object.entries(plan.reduce((m, p) => (m[p.tab] = (m[p.tab] || 0) + 1, m), {})).map(([k, v]) => `${k}:${v}`).join(' '));
if (!APPLY) process.exit(0);
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const undoFile = `output/backups/status-undo-${stamp}.json`;
fs.writeFileSync(undoFile, JSON.stringify(plan)); console.log('undo file written:', undoFile);
let written = 0, skipped = []; 
for (const tab of want) {
  const mine = plan.filter(p => p.tab === tab); if (!mine.length) continue;
  const c = STATUS_COL[tab];
  const fresh = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${tab}'!${c}1:${c}`, valueRenderOption: 'FORMATTED_VALUE' })).data.values || [];
  const data = [];
  for (const p of mine) { const n = +p.cell.slice(1); const now = (fresh[n - 1]?.[0] ?? '').toString(); if (now !== p.old) { skipped.push({ ...p, now }); continue; } data.push({ range: `'${tab}'!${p.cell}`, values: [[p.new]] }); }
  for (let i = 0; i < data.length; i += 500) { await sheets.spreadsheets.values.batchUpdate({ spreadsheetId: SHEET_ID, resource: { valueInputOption: 'RAW', data: data.slice(i, i + 500) } }); }
  written += data.length; console.log(`${tab}: wrote ${data.length}, skipped ${mine.length - data.length}`);
}
console.log(`DONE written ${written}, skipped (changed by team meanwhile) ${skipped.length}`); skipped.forEach(s => console.log('  skipped', s.tab, s.cell, JSON.stringify(s.old), '->now', JSON.stringify(s.now)));
