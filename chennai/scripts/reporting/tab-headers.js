import { google } from 'googleapis';
import fs from 'fs';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets'] }) });
const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID, fields: 'sheets.properties.title' });
for (const s of meta.data.sheets) {
  const t = s.properties.title;
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${t}'!A1:S1` });
  const h = r.data.values?.[0] || [];
  console.log(t.padEnd(16), h.map((x, i) => `${String.fromCharCode(65 + i)}=${x || ''}`).slice(5).join(' | '));
}
