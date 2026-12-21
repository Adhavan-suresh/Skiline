// Creates the "Status Guide" tab (the list the dropdowns read from) and adds a strict dropdown to the status column
// of every status tab. Adds rules only; no cell values are changed except Founders Office F1 header (Remarks -> STATUS).
// Usage: node create-guide-and-dropdowns.js [--apply]
import { google } from 'googleapis';
import fs from 'fs';
import { STATUSES } from '../../lib/status-map.js';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const APPLY = process.argv.includes('--apply');
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets'] }) });
const STATUS_COL = { 'Ashok Nagar': 7, Vellore: 7, Telecaller: 7, Surat: 7, Solapur: 7, LAO: 7, Thoraipakkam: 7, 'Founders Office': 5, Housewives: 6, Retirees: 6 };
const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID, fields: 'sheets.properties(sheetId,title,gridProperties.rowCount)' });
const byTitle = Object.fromEntries(meta.data.sheets.map(s => [s.properties.title, s.properties]));
const guideRows = [['Status', 'Rating', 'Meaning', 'Counted in report column', 'Old spellings the reports still understand'],
  ...STATUSES.map(s => [s.name, s.rating, s.meaning, s.col || '(not in partner summary)', s.aliases.join(', ')])];
console.log('Status Guide rows:', guideRows.length - 1, '| tabs getting a dropdown:', Object.keys(STATUS_COL).join(', '));
if (!APPLY) process.exit(0);
let guide = byTitle['Status Guide'];
if (!guide) {
  const r = await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, resource: { requests: [{ addSheet: { properties: { title: 'Status Guide', gridProperties: { rowCount: 80, columnCount: 8, frozenRowCount: 1 } } } }] } });
  guide = r.data.replies[0].addSheet.properties;
}
await sheets.spreadsheets.values.update({ spreadsheetId: SHEET_ID, range: "'Status Guide'!A1", valueInputOption: 'RAW', resource: { values: guideRows } });
await sheets.spreadsheets.values.update({ spreadsheetId: SHEET_ID, range: "'Status Guide'!G1", valueInputOption: 'RAW', resource: { values: [['How to add a status: type it in the next empty cell of column A (rows 2-60) - NOT here. It then appears in every status dropdown. Do not rename or delete a status that leads already use.']] } });
const reqs = [{ repeatCell: { range: { sheetId: guide.sheetId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.85, green: 0.92, blue: 1 } } }, fields: 'userEnteredFormat(textFormat,backgroundColor)' } },
  { updateDimensionProperties: { range: { sheetId: guide.sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 5 }, properties: { pixelSize: 210 }, fields: 'pixelSize' } }];
for (const [tab, c] of Object.entries(STATUS_COL)) {
  reqs.push({ setDataValidation: { range: { sheetId: byTitle[tab].sheetId, startRowIndex: 1, endRowIndex: byTitle[tab].gridProperties.rowCount, startColumnIndex: c, endColumnIndex: c + 1 },
    rule: { condition: { type: 'ONE_OF_RANGE', values: [{ userEnteredValue: "='Status Guide'!$A$2:$A$60" }] }, strict: true, showCustomUi: true, inputMessage: 'Pick a status from the list. New options go on the Status Guide tab.' } } });
}
await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, resource: { requests: reqs } });
const f1 = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: "'Founders Office'!F1" })).data.values?.[0]?.[0];
if (f1 === 'Remarks') { await sheets.spreadsheets.values.update({ spreadsheetId: SHEET_ID, range: "'Founders Office'!F1", valueInputOption: 'RAW', resource: { values: [['STATUS']] } }); fs.writeFileSync('output/backups/header-undo-founders-F1.json', JSON.stringify([{ tab: 'Founders Office', cell: 'F1', old: 'Remarks', new: 'STATUS' }])); console.log('Founders Office F1 header: Remarks -> STATUS'); }
else console.log('Founders Office F1 is', JSON.stringify(f1), '- left alone');
console.log('guide tab + dropdowns applied');
