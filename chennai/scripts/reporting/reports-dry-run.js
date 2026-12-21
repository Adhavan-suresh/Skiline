// DRY RUN: computes the numbers the morning automation would write into each summary tab and diffs them
// against what the team typed. Writes nothing.
import { google } from 'googleapis';
import fs from 'fs';
import { canonical } from '../../lib/status-map.js';
const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const sa = JSON.parse(fs.readFileSync('config/service-account.json', 'utf8'));
const sheets = google.sheets({ version: 'v4', auth: new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] }) });
const get = async (range) => (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range, valueRenderOption: 'FORMATTED_VALUE' })).data.values || [];
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// -> 'YYYY-MM-DD' or null. Numeric dates are day-first (that is how the team types them).
function parseDate(v) {
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{2,4})$/))) return iso(+m[3], MON[m[2].toLowerCase()], +m[1]);
  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\s+(\d{1,2})$/))) return iso(2026, MON[m[1].toLowerCase()], +m[2]); // 'Mar 19' (no year) = 2026
  if ((m = s.match(/^(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{2,4})$/))) return iso(+m[3], +m[2], +m[1]);
  return null;
}
const iso = (y, mo, d) => { if (!mo || !d) return null; if (y < 100) y += 2000; return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
const leadsOf = async (tab, statusCol) => (await get(`'${tab}'!A2:S`)).filter(r => r[3]).map(r => ({ day: parseDate(r[1]), status: statusCol == null ? null : canonical(r[statusCol]) }));
const byDay = (leads, f = () => true) => { const m = {}; leads.filter(f).forEach(l => { if (l.day) m[l.day] = (m[l.day] || 0) + 1; }); return m; };

// ── 1. Partner summaries ─────────────────────────────────────────────
const PARTNER_COLS = { C: null, D: 'Incomplete Number', E: 'Duplicate', I: 'Logged', J: 'Lacode', K: 'Pipeline After', L: 'Pipeline Before', M: 'After NI', N: 'NI Over the Phone', O: ['YTC', 'New Leads'], P: 'TRIED MULTIPLE TIMES' };
for (const [report, tab, range] of [['Summary  ashok nagar partner', 'Ashok Nagar', 'B3:Q14'], ['Summary Vellore Partner', 'Vellore', 'B3:Q10']]) {
  const leads = await leadsOf(tab, 7);
  const rows = await get(`'${report}'!${range}`);
  let cells = 0, diffs = 0; const ex = []; const covered = new Set();
  for (const r of rows) {
    const day = parseDate(r[0]); if (!day) continue; covered.add(day);
    const dl = leads.filter(l => l.day === day);
    for (const [c, st] of Object.entries(PARTNER_COLS)) {
      const idx = c.charCodeAt(0) - 66; const have = Number(r[idx] || 0); const want = st === null ? dl.length : dl.filter(l => [].concat(st).includes(l.status)).length;
      cells++; if (have !== want) { diffs++; if (ex.length < 6) ex.push(`${day} ${c}(${st || 'Total'}): sheet ${have} vs data ${want}`); }
    }
  }
  const missing = Object.keys(byDay(leads)).filter(d => !covered.has(d)).sort();
  console.log(`\n[${report}] cells checked ${cells}, differ ${diffs}. Lead days with NO row in report: ${missing.length ? missing.join(', ') : 'none'}`);
  ex.forEach(e => console.log('   ', e));
}

// ── 2. LAO SUMMARY (date, leads) ─────────────────────────────────────
{
  const have = await get(`'LAO SUMMARY'!A1:C80`); const lao = byDay(await leadsOf('LAO', null));
  let cells = 0, diffs = 0; const ex = [];
  for (const r of have) { const day = parseDate(r[1]); if (!day || !/^\d+$/.test(String(r[0] || ''))) continue; cells++; const want = lao[day] || 0; const h = Number(r[2] || 0); if (h !== want) { diffs++; if (ex.length < 8) ex.push(`${day}: sheet ${r[2] ?? '(blank)'} vs data ${want}`); } }
  const covered = new Set(have.map(r => parseDate(r[1])).filter(Boolean));
  const missing = Object.keys(lao).filter(d => !covered.has(d)).sort();
  console.log(`\n[LAO SUMMARY] rows checked ${cells}, differ ${diffs}. Lead days with no row: ${missing.join(', ') || 'none'}`); ex.forEach(e => console.log('   ', e));
}

// ── 3. summary (Chennai): per-day Housewife / Retired counts ─────────
{
  const have = await get(`'summary'!A24:C340`); const hw = byDay(await leadsOf('Housewives', null)); const rt = byDay(await leadsOf('Retirees', null));
  let cells = 0, diffs = 0; const ex = [];
  for (const r of have) { const day = parseDate(r[0]); if (!day) continue; for (const [i, src, nm] of [[1, hw, 'HW'], [2, rt, 'Ret']]) { cells++; const h = Number(r[i] || 0), w = src[day] || 0; if (h !== w) { diffs++; if (ex.length < 14) ex.push(`${day} ${nm}: sheet ${r[i] ?? '(blank)'} vs data ${w}`); } } }
  console.log(`\n[summary] cells checked ${cells}, differ ${diffs}`); ex.forEach(e => console.log('   ', e));
}
