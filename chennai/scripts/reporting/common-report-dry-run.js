// DRY RUN: preview of the common report (every audience except Housewives/Retirees) as the dated tab would show it.
import { google } from 'googleapis';
import fs from 'fs';
import { canonical } from '../../lib/status-map.js';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] }) });
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const ym = v => { const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{2,4})$/))) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2, '0')}`;
  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\s+\d{1,2}$/))) return `2026-${String(MON[m[1].toLowerCase()]).padStart(2, '0')}`;
  if ((m = s.match(/^\d{1,2}[.\-\/](\d{1,2})[.\-\/](\d{2,4})$/))) return `${m[2].length === 2 ? '20' + m[2] : m[2]}-${String(+m[1]).padStart(2, '0')}`; return null; };
const get = async (r) => (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: r, valueRenderOption: 'FORMATTED_VALUE' })).data.values || [];
const AUD = [['Ashok Nagar', 7], ['Vellore', 7], ['Telecaller', 7], ['LAO', 7], ['Founders Office', 5], ['Surat', 7], ['Solapur', 7], ['Thoraipakkam', 7]];
const COLS = [['In', null], ['Incomp', ['Incomplete Number']], ['Dup', ['Duplicate']], ['Logged', ['Logged']], ['Lacode', ['Lacode']], ['PipAft', ['Pipeline After']], ['PipBef', ['Pipeline Before']], ['NIAft', ['After NI']], ['NIPhone', ['NI Over the Phone']], ['YTC/New', ['YTC', 'New Leads']], ['TMT', ['TRIED MULTIPLE TIMES']], ['PendMgr', ['Pending With Manager']], ['NIMgr', ['NI By Manager']], ['NI-MHN', ['NI - MHN']], ['Other', ['Came To Office', 'Already In Kotak']]];
const vell = new Set((await get(`'Vellore'!N2:N`)).flat().filter(Boolean));
console.log('Audience         Month    ' + COLS.map(c => c[0].padStart(7)).join(''));
const unk = {};
for (const [tab, si] of AUD) {
  const last = tab === 'LAO' ? 'O' : 'S'; const rows = (await get(`'${tab}'!A2:${last}`)).filter(r => r[3]);
  const by = {}; let skipped = 0;
  for (const r of rows) {
    if (tab === 'LAO' && vell.has((r[10] || '').trim())) { skipped++; continue; } // 12 Vellore leads copied into LAO
    const k = ym(r[1]); if (!k) continue; const st = canonical(r[si]); if (!st) { unk[`${tab}|${r[si]}`] = (unk[`${tab}|${r[si]}`] || 0) + 1; }
    (by[k] ||= []).push(st);
  }
  for (const k of Object.keys(by).sort()) { const a = by[k]; console.log(tab.padEnd(16) + ' ' + k + '  ' + COLS.map(([, s]) => String(s === null ? a.length : a.filter(x => s.includes(x)).length).padStart(7)).join('')); }
  if (skipped) console.log(`   (${tab}: ${skipped} leads skipped, they are the Vellore copies)`);
}
console.log('unmapped:', JSON.stringify(unk));
