// Read-only: compares the live sheet with the pre-change snapshot. Every difference must be an expected rename.
// Usage: node verify-against-snapshot.js <snapshot.json> <undo1.json[,undo2.json]> [Tab1,Tab2|ALL]
import { google } from 'googleapis';
import fs from 'fs';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] }) });
const snap = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const expected = {}; for (const f of process.argv[3].split(',')) for (const p of JSON.parse(fs.readFileSync(f, 'utf8'))) expected[`${p.tab}!${p.cell}`] = p.new;
const tabs = !process.argv[4] || process.argv[4] === 'ALL' ? Object.keys(snap.tabs) : process.argv[4].split(',');
const col = n => String.fromCharCode(65 + n);
let bad = 0, okRenames = 0;
for (const t of tabs) {
  const live = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${t}'!A1:AD`, valueRenderOption: 'FORMULA' })).data.values || [];
  const old = snap.tabs[t] || []; const n = Math.max(live.length, old.length); let tabBad = 0;
  for (let i = 0; i < n; i++) for (let c = 0; c < 30; c++) {
    const a = (old[i]?.[c] ?? '').toString(), b = (live[i]?.[c] ?? '').toString(); if (a === b) continue;
    const key = `${t}!${col(c)}${i + 1}`;
    if (expected[key] === b) okRenames++; else { tabBad++; if (tabBad <= 8) console.log('  UNEXPECTED', key, JSON.stringify(a.slice(0, 40)), '->', JSON.stringify(b.slice(0, 40))); }
  }
  bad += tabBad; console.log(`${t.padEnd(28)} rows ${old.length}->${live.length}  unexpected diffs: ${tabBad}`);
}
console.log(`\nexpected renames confirmed: ${okRenames} | unexpected differences: ${bad}`);
