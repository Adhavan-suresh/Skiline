// DRY RUN: the monthly Housewife/Retired status report the team showed, computed from the lead tabs (status = column G "REMARKS").
import { google } from 'googleapis';
import fs from 'fs';
import { canonical } from '../../lib/status-map.js';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] }) });
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const month = v => { const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})/))) return MON[m[2].toLowerCase()];
  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\s+\d{1,2}$/))) return MON[m[1].toLowerCase()];
  if ((m = s.match(/^\d{1,2}[.\-\/](\d{1,2})[.\-\/]/))) return +m[1]; return null; };
const COLS = ['Incomplete Number', 'Duplicate', 'Logged', 'Lacode', 'Pipeline After', 'Pipeline Before', 'After NI', 'NI Over the Phone', ['YTC', 'New Leads'], 'TRIED MULTIPLE TIMES'];
const data = {}; const unmapped = {};
for (const [tab, who] of [['Housewives', 'HW'], ['Retirees', 'RT']]) {
  const rows = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${tab}'!A2:H`, valueRenderOption: 'FORMATTED_VALUE' })).data.values.filter(r => r[3]);
  for (const r of rows) { const mo = month(r[1]); if (!mo) continue; const raw = (r[6] || '').toString(); const st = canonical(raw); if (!st) unmapped[`${who}|${raw.trim()}`] = (unmapped[`${who}|${raw.trim()}`] || 0) + 1;
    const d = ((data[mo] ||= {})[who] ||= { n: 0, s: {} }); d.n++; if (st) d.s[st] = (d.s[st] || 0) + 1; else d.s['(other)'] = (d.s['(other)'] || 0) + 1; }
}
console.log('EXTRA wrongnum|kotak|cameoffice per month (HW/RT):'); for (const mo of Object.keys(data).sort((a,b)=>a-b)) { const g=(w,c)=>data[mo][w]?.s[c]||0; console.log('m'+mo, g('HW','Wrong Number')+'/'+g('RT','Wrong Number'), g('HW','Already In Kotak')+'/'+g('RT','Already In Kotak'), g('HW','Came To Office')+'/'+g('RT','Came To Office'), 'other', (data[mo].HW?.s['(other)']||0)+'/'+(data[mo].RT?.s['(other)']||0)); }
console.log('Month | In HW/RT | Incomplete HW/RT | Dup HW/RT | Pipeline Bef | NI After | NI Phone | YTC+New | TMT');
for (const mo of Object.keys(data).sort((a, b) => a - b)) {
  const g = (who, c) => [].concat(c).reduce((t, k) => t + (data[mo][who]?.s[k] || 0), 0);
  console.log(`m${mo} | ${data[mo].HW?.n || 0}/${data[mo].RT?.n || 0} | ${g('HW', 'Incomplete Number')}/${g('RT', 'Incomplete Number')} | ${g('HW', 'Duplicate')}/${g('RT', 'Duplicate')} | ${g('HW', 'Pipeline Before')}/${g('RT', 'Pipeline Before')} | ${g('HW', 'After NI')}/${g('RT', 'After NI')} | ${g('HW', 'NI Over the Phone')}/${g('RT', 'NI Over the Phone')} | ${g('HW', ['YTC', 'New Leads'])}/${g('RT', ['YTC', 'New Leads'])} | ${g('HW', 'TRIED MULTIPLE TIMES')}/${g('RT', 'TRIED MULTIPLE TIMES')}`);
}
console.log('\nUNMAPPED status values (top 25):', JSON.stringify(Object.entries(unmapped).sort((a, b) => b[1] - a[1]).slice(0, 25)));
console.log('unmapped total:', Object.values(unmapped).reduce((a, b) => a + b, 0));
