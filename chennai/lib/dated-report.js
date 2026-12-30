// Daily report: rewrites ONE fixed tab ("Daily Report") in the leads spreadsheet every day (no new tab per day).
//   Block 1: Housewives + Retirees, one row per month (the team's table layout).
//   Block 2: common report for every other audience, one row per audience per month.
// Read-only on the lead tabs. Only ever writes to its own "Daily Report" tab (created on first run, then cleared and rewritten in place; the "Updated on" line shows the last run).
import { canonical } from './status-map.js';

export const SHEET_ID = '1jyNnRjklz6wqz-QLqhpWMmy-bGG7_yddyUmm6vrTr6Y';
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// 'YYYY-MM' of a lead date as typed/written in the lead tabs; null if unreadable.
export function yearMonth(v) {
  const s = String(v ?? '').trim(); let m;
  const ym = (y, mo) => (mo ? `${y < 100 ? 2000 + y : y}-${String(mo).padStart(2, '0')}` : null);
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{2,4})$/))) return ym(+m[3], MON[m[2].toLowerCase()]);
  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\s+\d{1,2}$/))) return ym(2026, MON[m[1].toLowerCase()]); // 'Mar 19' = 2026 (early rows have no year)
  if ((m = s.match(/^\d{1,2}[.\-\/](\d{1,2})[.\-\/](\d{2,4})$/))) return ym(+m[2], +m[1]);
  return null;
}
const monthLabel = k => `${MONTH_NAMES[+k.slice(5)]}-${k.slice(0, 4)}`;

// Audience tabs: [tab, status column index, phone column index = 3 always]
const PAIR = { HW: ['Housewives', 6], RT: ['Retirees', 6] };
const COMMON = [['Ashok Nagar', 7], ['Vellore', 7], ['Telecaller', 7], ['LAO', 7], ['Founders Office', 5], ['Surat', 7], ['Solapur', 7], ['Thoraipakkam', 7]];

async function readTab(sheets, tab) {
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `'${tab}'!A2:S`, valueRenderOption: 'FORMATTED_VALUE' });
  return (r.data.values || []).filter(row => row[3]);
}

// leads -> { 'YYYY-MM': { n, s:{status:count} } } plus integrity counters
function tally(rows, statusIdx, skip = () => false) {
  const by = {}; const noDate = []; const unknown = {}; let skipped = 0;
  for (const r of rows) {
    if (skip(r)) { skipped++; continue; }
    const k = yearMonth(r[1]); const st = canonical(r[statusIdx]);
    if (!st) unknown[String(r[statusIdx]).trim()] = (unknown[String(r[statusIdx]).trim()] || 0) + 1;
    if (!k) { noDate.push(1); continue; }
    const d = (by[k] ||= { n: 0, s: {} }); d.n++; const key = st || '(unrecognised)'; d.s[key] = (d.s[key] || 0) + 1;
  }
  return { by, noDate: noDate.length, unknown, skipped };
}
const cnt = (d, names) => names.reduce((t, n) => t + (d?.s[n] || 0), 0);

const B1_GROUPS = [
  ['Incomplete Number', ['Incomplete Number']], ['Duplicate', ['Duplicate']], ['TOTAL Out', null], ['Balance Available', null],
  ['Logged', ['Logged']], ['LACODE', ['Lacode']], ['Pipeline After COP', ['Pipeline After']], ['Pipeline Before COP', ['Pipeline Before']],
  ['NI After COP', ['After NI']], ['Ni over the phone', ['NI Over the Phone']], ['YTC', ['YTC', 'New Leads']], ['Tried Multiple Times', ['TRIED MULTIPLE TIMES']], ['TOTAL', null],
];
const B2_COLS = [
  ['Total In', null], ['Incomplete Number', ['Incomplete Number']], ['Duplicate', ['Duplicate']], ['TOTAL Out', null], ['Balance Available', null],
  ['Logged', ['Logged']], ['LACODE', ['Lacode']], ['Pipeline After', ['Pipeline After']], ['Pipeline Before', ['Pipeline Before']], ['After NI', ['After NI']],
  ['NI Over the Phone', ['NI Over the Phone']], ['YTC / New Leads', ['YTC', 'New Leads']], ['Tried Multiple Times', ['TRIED MULTIPLE TIMES']],
  ['Pending With Manager', ['Pending With Manager']], ['NI By Manager', ['NI By Manager']], ['NI - MHN', ['NI - MHN']], ['Other (Came To Office / Already In Kotak)', ['Came To Office', 'Already In Kotak']],
];

function istParts(now) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const g = t => f.find(p => p.type === t).value; return { y: +g('year'), m: +g('month'), d: g('day'), hh: g('hour'), mm: g('minute') };
}

export async function computeReport(sheets, now = new Date()) {
  const ist = istParts(now);
  const nowKey = `${ist.y}-${String(ist.m).padStart(2, '0')}`;
  const tabName = 'Daily Report';
  const stamp = `Updated on ${ist.d}-${String(ist.m).padStart(2, '0')}-${ist.y} at ${ist.hh}:${ist.mm} IST`;
  const notes = [];

  // ── Block 1: Housewives + Retirees ──
  const hw = tally(await readTab(sheets, PAIR.HW[0]), PAIR.HW[1]);
  const rt = tally(await readTab(sheets, PAIR.RT[0]), PAIR.RT[1]);
  const months = []; { let y = 2026, m = 3; while (`${y}-${String(m).padStart(2, '0')}` <= nowKey) { months.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } } }
  const b1 = [];
  b1.push(['Chennai: Housewives & Retired']); b1.push([stamp]); b1.push([]);
  const g1 = ['Month', 'HOUSE WIFE', 'RETIRED', 'TOTAL IN']; const g2 = ['', '', '', ''];
  for (const [name] of B1_GROUPS) { g1.push(name, '', ''); g2.push('House wife', 'Retired', 'Total'); }
  b1.push(g1); b1.push(g2);
  const b1Start = b1.length; const sums = Array(3 + B1_GROUPS.length * 3).fill(0);
  const rowFor = (label, a, b) => {
    const row = [label, a?.n || 0, b?.n || 0, (a?.n || 0) + (b?.n || 0)];
    const out = { inc: [cnt(a, ['Incomplete Number']), cnt(b, ['Incomplete Number'])], dup: [cnt(a, ['Duplicate']), cnt(b, ['Duplicate'])] };
    const totOut = [out.inc[0] + out.dup[0], out.inc[1] + out.dup[1]];
    const bal = [(a?.n || 0) - totOut[0], (b?.n || 0) - totOut[1]];
    let statusSum = [0, 0];
    for (const [name, names] of B1_GROUPS) {
      let x, y;
      if (name === 'TOTAL Out') { x = totOut[0]; y = totOut[1]; }
      else if (name === 'Balance Available') { x = bal[0]; y = bal[1]; }
      else if (name === 'TOTAL') { x = statusSum[0]; y = statusSum[1]; }
      else { x = cnt(a, names); y = cnt(b, names); if (!['Incomplete Number', 'Duplicate'].includes(name)) { statusSum[0] += x; statusSum[1] += y; } }
      row.push(x, y, x + y);
    }
    return row;
  };
  for (const k of months) { const r = rowFor(monthLabel(k), hw.by[k], rt.by[k]); b1.push(r); r.slice(1).forEach((v, i) => { sums[i] += v; }); }
  b1.push(['TOTAL', ...sums]);
  const b1TotalRow = b1.length;
  const hwOther = Object.values(hw.by).reduce((t, d) => t + cnt(d, ['Came To Office', 'Already In Kotak']), 0);
  const rtOther = Object.values(rt.by).reduce((t, d) => t + cnt(d, ['Came To Office', 'Already In Kotak']), 0);
  notes.push(`Housewives/Retirees leads with a status not shown above (Came To Office / Already In Kotak): ${hwOther} / ${rtOther}`);
  if (hw.noDate || rt.noDate) notes.push(`Leads with no readable date, not counted: Housewives ${hw.noDate}, Retirees ${rt.noDate}`);
  for (const [who, t] of [['Housewives', hw], ['Retirees', rt]]) if (Object.keys(t.unknown).length) notes.push(`${who}: unrecognised status values: ${JSON.stringify(t.unknown)}`);

  // ── Block 2: common report ──
  const vell = new Set((await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: "'Vellore'!N2:N" })).data.values?.flat().filter(Boolean) || []);
  const b2 = [];
  b2.push(['Everyone else: common report']); b2.push([]);
  b2.push(['Audience', 'Month', ...B2_COLS.map(c => c[0])]);
  const b2Rows = [];
  for (const [tab, si] of COMMON) {
    const rows = await readTab(sheets, tab);
    const t = tally(rows, si, tab === 'LAO' ? (r => vell.has(String(r[10] || '').trim())) : undefined); // LAO tab still holds 12 Vellore copies
    const keys = Object.keys(t.by).sort(); if (!keys.length) continue;
    const tot = Array(B2_COLS.length).fill(0);
    for (const k of keys) {
      const d = t.by[k]; const inc = cnt(d, ['Incomplete Number']), dup = cnt(d, ['Duplicate']);
      const vals = B2_COLS.map(([name, names]) => name === 'Total In' ? d.n : name === 'TOTAL Out' ? inc + dup : name === 'Balance Available' ? d.n - inc - dup : cnt(d, names));
      vals.forEach((v, i) => { tot[i] += v; }); b2Rows.push([tab, monthLabel(k), ...vals]);
    }
    b2Rows.push([tab, 'TOTAL', ...tot]);
    if (t.noDate) notes.push(`${tab}: ${t.noDate} lead(s) with no readable date, not counted`);
    if (t.skipped) notes.push(`${tab}: ${t.skipped} lead(s) left out because they are counted under Vellore`);
    if (Object.keys(t.unknown).length) notes.push(`${tab}: unrecognised status values: ${JSON.stringify(t.unknown)}`);
  }
  b2.push(...b2Rows);

  // ── assemble ──
  const values = [...b1, [], ...notes.map(n => [n]), [], [], ...b2];
  const b2HeaderRow = b1.length + 1 + notes.length + 2 + 3; // 1-based row of the block-2 header
  const b2TotalRows = []; b2Rows.forEach((r, i) => { if (r[1] === 'TOTAL') b2TotalRows.push(b2HeaderRow + 1 + i); });
  return { tabName, values, layout: { b1HeaderRows: [4, 5], b1TotalRow, b2HeaderRow, b2TotalRows, cols: Math.max(...values.map(v => v.length)) } };
}

export async function writeReport(sheets, report) {
  const { tabName, values, layout } = report;
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID, fields: 'sheets.properties(sheetId,title,gridProperties)' });
  let sheet = meta.data.sheets.find(s => s.properties.title === tabName)?.properties;
  const rowCount = values.length + 10, colCount = Math.max(layout.cols, 20);
  if (!sheet) {
    const r = await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, resource: { requests: [{ addSheet: { properties: { title: tabName, index: 0, gridProperties: { rowCount, columnCount: colCount } } } }] } });
    sheet = r.data.replies[0].addSheet.properties;
  } else {
    await sheets.spreadsheets.values.clear({ spreadsheetId: SHEET_ID, range: `'${tabName}'` }); // only ever our own report tab
    // Row positions shift day to day, so also wipe old formatting and make sure the grid is big enough.
    await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, resource: { requests: [
      { repeatCell: { range: { sheetId: sheet.sheetId }, cell: {}, fields: 'userEnteredFormat' } },
      { updateSheetProperties: { properties: { sheetId: sheet.sheetId, gridProperties: { rowCount: Math.max(rowCount, sheet.gridProperties?.rowCount || 0), columnCount: Math.max(colCount, sheet.gridProperties?.columnCount || 0) } }, fields: 'gridProperties(rowCount,columnCount)' } },
    ] } });
  }
  await sheets.spreadsheets.values.update({ spreadsheetId: SHEET_ID, range: `'${tabName}'!A1`, valueInputOption: 'RAW', resource: { values: values.map(r => r.map(v => (v === undefined ? '' : v))) } });
  const sid = sheet.sheetId; const fmt = (r0, r1, c1, cell, fields) => ({ repeatCell: { range: { sheetId: sid, startRowIndex: r0, endRowIndex: r1, startColumnIndex: 0, endColumnIndex: c1 }, cell: { userEnteredFormat: cell }, fields } });
  const bold = { textFormat: { bold: true } };
  const requests = [
    fmt(0, 1, 6, { textFormat: { bold: true, fontSize: 14 } }, 'userEnteredFormat.textFormat'),
    fmt(3, 4, 43, { ...bold, backgroundColor: { red: 0.8, green: 0.9, blue: 1 }, horizontalAlignment: 'CENTER' }, 'userEnteredFormat(textFormat,backgroundColor,horizontalAlignment)'),
    fmt(4, 5, 43, { ...bold, backgroundColor: { red: 1, green: 0.96, blue: 0.6 }, horizontalAlignment: 'CENTER' }, 'userEnteredFormat(textFormat,backgroundColor,horizontalAlignment)'),
    fmt(layout.b1TotalRow - 1, layout.b1TotalRow, 43, bold, 'userEnteredFormat.textFormat'),
    fmt(layout.b2HeaderRow - 3, layout.b2HeaderRow - 2, 6, { textFormat: { bold: true, fontSize: 14 } }, 'userEnteredFormat.textFormat'),
    fmt(layout.b2HeaderRow - 1, layout.b2HeaderRow, 19, { ...bold, backgroundColor: { red: 0.8, green: 0.9, blue: 1 }, wrapStrategy: 'WRAP' }, 'userEnteredFormat(textFormat,backgroundColor,wrapStrategy)'),
    ...layout.b2TotalRows.map(r => fmt(r - 1, r, 19, { ...bold, backgroundColor: { red: 0.93, green: 0.93, blue: 0.93 } }, 'userEnteredFormat(textFormat,backgroundColor)')),
    { updateDimensionProperties: { range: { sheetId: sid, dimension: 'COLUMNS', startIndex: 0, endIndex: 2 }, properties: { pixelSize: 140 }, fields: 'pixelSize' } },
  ];
  await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, resource: { requests } });
  return { tabName, rows: values.length };
}
