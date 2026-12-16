// Moves LAO rows the webhook wrote in the old layout (M:R) into the team's new layout (J:O).
// A row is misaligned when J:L are empty and M holds an ad name (not Male/Female/blank) and N looks like a lead id (15+ digits).
import { google } from 'googleapis';
import fs from 'fs';
const APPLY = process.argv.includes('--apply');
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets'] }) });
const res = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: 'LAO!A1:S' });
const rows = res.data.values || [];
const fixes = [];
rows.forEach((r, i) => {
  if (i === 0) return;
  const [j, k, l, m, n, o, p, q, rr] = [9, 10, 11, 12, 13, 14, 15, 16, 17].map(c => (r[c] || '').toString().trim());
  if (!j && !k && !l && /^\d{14,}$/.test(n)) fixes.push({ row: i + 1, vals: [m, n, o, p, q, rr] });
});
console.log(`misaligned rows: ${fixes.length}`);
for (const f of fixes) console.log(f.row, JSON.stringify(f.vals));
if (!APPLY) process.exit(0);
for (const f of fixes) {
  await sheets.spreadsheets.values.update({ spreadsheetId: SHEET_ID, range: `LAO!J${f.row}:O${f.row}`, valueInputOption: 'RAW', resource: { values: [f.vals] } });
  await sheets.spreadsheets.values.clear({ spreadsheetId: SHEET_ID, range: `LAO!P${f.row}:R${f.row}` });
}
console.log('applied');
