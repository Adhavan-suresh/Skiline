// Local runner for the daily report. Usage: node scripts/reporting/run-daily-report.js [--write]
// Without --write it only prints what the tab would contain.
import { google } from 'googleapis';
import fs from 'fs';
import { computeReport, writeReport } from '../../lib/dated-report.js';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets'] }) });
const report = await computeReport(sheets);
console.log('TAB:', report.tabName, '| rows', report.values.length);
if (!process.argv.includes('--write')) { report.values.forEach((r, i) => { if (r.length) console.log(String(i + 1).padStart(3), r.map(v => String(v)).join(' | ').slice(0, 330)); }); process.exit(0); }
console.log(await writeReport(sheets, report));
