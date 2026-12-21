// DRY RUN by default. Shows exactly what would change: status renames, dropdown ranges, Status Guide tab.
// Nothing is written unless --apply is passed (not built yet: applied only after user confirms the plan).
import { google } from 'googleapis';
import fs from 'fs';
import { STATUSES, canonical } from '../../lib/status-map.js';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] }) });
const TABS = { 'Ashok Nagar': 'H', Vellore: 'H', Telecaller: 'H', Surat: 'H', Solapur: 'H', LAO: 'H', Thoraipakkam: 'H', 'Founders Office': 'F', Housewives: 'G', Retirees: 'G' };
const colIdx = c => c.charCodeAt(0) - 65;
for (const [tab, c] of Object.entries(TABS)) {
  const rows = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${tab}'!A2:S`, valueRenderOption: 'FORMATTED_VALUE' })).data.values || [];
  const leads = rows.filter(r => r[3]); const changes = {}, unknown = {}; let same = 0, blanks = 0;
  for (const r of rows) {
    if (!r[3]) continue;
    const raw = (r[colIdx(c)] || '').toString();
    if (!raw.trim()) { blanks++; continue; }
    const can = canonical(raw);
    if (!can) { unknown[raw] = (unknown[raw] || 0) + 1; continue; }
    if (can === raw) same++; else { const k = `${raw}  ->  ${can}`; changes[k] = (changes[k] || 0) + 1; }
  }
  console.log(`\n${tab} (status col ${c}, ${leads.length} leads): already-canonical ${same}, blank ${blanks} (left blank, counted as YTC in reports)`);
  for (const [k, n] of Object.entries(changes)) console.log(`   rename x${n}: ${k}`);
  for (const [k, n] of Object.entries(unknown)) console.log(`   UNMAPPED x${n}: "${k}"`);
}
console.log('\nStatus Guide tab would list:'); STATUSES.forEach(s => console.log(`   ${s.name.padEnd(22)} rating ${String(s.rating).padEnd(3)} | ${s.meaning}`));
