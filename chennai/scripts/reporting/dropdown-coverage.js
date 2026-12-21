// Read-only: for each status tab, how many data rows (rows with a phone number) actually have the dropdown.
import { google } from 'googleapis';
import fs from 'fs';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] }) });
const C = { 'Ashok Nagar': 'H', Vellore: 'H', Telecaller: 'H', Surat: 'H', Solapur: 'H', LAO: 'H', Thoraipakkam: 'H', 'Founders Office': 'F', Housewives: 'G', Retirees: 'G' };
for (const [t, c] of Object.entries(C)) {
  const ph = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${t}'!D1:D`, valueRenderOption: 'FORMATTED_VALUE' })).data.values || [];
  const last = ph.length;
  const g = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID, ranges: [`'${t}'!${c}2:${c}${last + 20}`], includeGridData: true, fields: 'sheets.data.rowData.values(dataValidation.condition.type)' });
  const rd = g.data.sheets[0].data[0].rowData || []; let have = 0, missing = []; 
  for (let i = 0; i < last - 1 + 20; i++) { const hasV = !!rd[i]?.values?.[0]?.dataValidation; const isLead = !!(ph[i + 1] && ph[i + 1][0]); if (hasV) have++; else if (isLead) missing.push(i + 2); }
  console.log(`${t.padEnd(16)} rows with dropdown ${have} | lead rows MISSING dropdown ${missing.length}${missing.length ? ' e.g. ' + missing.slice(0, 6).join(',') : ''}`);
}
