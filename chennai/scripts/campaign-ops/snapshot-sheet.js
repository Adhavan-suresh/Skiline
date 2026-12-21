// Read-only: saves every tab's cells (formulas as typed) to a local JSON file. Usage: node snapshot-sheet.js <outfile>
import { google } from 'googleapis';
import fs from 'fs';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] }) });
const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID, fields: 'sheets.properties(title,gridProperties)' });
const out = { takenAt: new Date().toISOString(), tabs: {} };
for (const s of meta.data.sheets) {
  const t = s.properties.title;
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${t}'!A1:AD`, valueRenderOption: 'FORMULA' });
  out.tabs[t] = r.data.values || [];
  console.log(t.padEnd(28), out.tabs[t].length, 'rows');
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log('saved', process.argv[2], (fs.statSync(process.argv[2]).size / 1e6).toFixed(1) + ' MB');
