// Vercel cron endpoint: refreshes the single "Daily Report" tab in the leads spreadsheet (same tab every day).
// Schedule is in vercel.json (01:30 UTC = 07:00 IST). Vercel's cron calls this with
// "Authorization: Bearer <CRON_SECRET>"; anything else is refused.
//
// Env vars (already set in Vercel for the webhook / daily summary): CRON_SECRET, GOOGLE_SERVICE_ACCOUNT_JSON

import { google } from 'googleapis';
import { computeReport, writeReport } from '../lib/dated-report.js';

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(500).send('CRON_SECRET not configured');
  const given = (req.headers.authorization || '').replace(/^Bearer /, '') || req.query?.key;
  if (given !== secret) return res.status(401).send('Unauthorized');

  try {
    const sa = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    const auth = new google.auth.GoogleAuth({ credentials: sa, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
    const sheets = google.sheets({ version: 'v4', auth });
    const report = await computeReport(sheets);
    const out = await writeReport(sheets, report);
    return res.status(200).send(`Wrote ${out.tabName} (${out.rows} rows)`);
  } catch (e) {
    console.error('daily-report failed:', e.message);
    return res.status(500).send(e.message);
  }
}
