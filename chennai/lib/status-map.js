// One spelling per lead status, plus every spelling the team has used (aliases), so reports can
// understand old/mistyped values. `name` is what the dropdown shows and what gets written to the sheet.
// `col` = the partner-summary column the status feeds (null = not in the partner summary).
export const STATUSES = [
  { name: 'YTC',                  rating: '',   col: 'YTC',               meaning: 'Yet to call: lead not contacted yet',                    aliases: ['yet to connect', 'yet to call'] },
  { name: 'New Leads',            rating: '',   col: 'YTC',               meaning: 'New lead, not worked yet (a blank status counts as this)', aliases: ['new lead'] },
  { name: 'TRIED MULTIPLE TIMES', rating: '1',  col: 'Tried Multiple Times', meaning: 'Called several times, no answer / RNR',               aliases: ['tmt', 'tried multiple time'] },
  { name: 'NI Over the Phone',    rating: '2',  col: 'NI over the phone', meaning: 'Spoke on the phone, not interested',                     aliases: ['ni', 'not interested'] },
  { name: 'Pipeline Before',      rating: '3',  col: 'Pipeline Before',   meaning: 'Interested, in pipeline, has not come to office yet',    aliases: ['pipeline before bop'] },
  { name: 'Pipeline After',       rating: '',   col: 'Pipeline After',    meaning: 'Came to office, still in pipeline afterwards',           aliases: ['pipline after'] },
  { name: 'After NI',             rating: '',   col: 'NI After',          meaning: 'Came to office / met, then not interested',              aliases: ['ni after', 'ne after', 'ne - after'] },
  { name: 'Came To Office',       rating: '4',  col: null,                meaning: 'Visited the office',                                      aliases: ['came to office', 'visited'] },
  { name: 'Lacode',               rating: '5',  col: 'LACODE',            meaning: 'Got LA code / PHF',                                       aliases: ['la code', 'phf', 'phf / lacode'] },
  { name: 'Logged',               rating: '',   col: 'Logged',            meaning: 'Logged in the system (PHF logged)',                       aliases: ['phf logged', 'phf logged dead'] },
  { name: 'Already In Kotak',     rating: '5+', col: null,                meaning: 'Already an advisor elsewhere (excluded from conversions)', aliases: ['already in kotak'] },
  { name: 'Incomplete Number',    rating: '',   col: 'Incomplete Number', meaning: 'Phone number incomplete, wrong or missing',               aliases: ['incomplete', 'wrong number', 'wr.no', 'wr no', 'no number', 'wrong no'] },
  { name: 'Duplicate',            rating: '',   col: 'Duplicate',         meaning: 'Same person already a lead',                              aliases: [] },
  { name: 'Pending With Manager', rating: '',   col: null,                meaning: 'LAO: handed to manager, awaiting outcome',                aliases: [] },
  { name: 'NI By Manager',        rating: '',   col: null,                meaning: 'LAO: manager spoke, not interested',                      aliases: ['ni by manger'] },
  { name: 'NI - MHN',             rating: '',   col: null,                meaning: 'LAO: not interested, marked MHN (kept as the team uses it)', aliases: ['ni mhn'] },
];
export const norm = s => String(s ?? '').toLowerCase().replace(/[\s\-._/]+/g, ' ').trim();
const index = new Map();
for (const s of STATUSES) { index.set(norm(s.name), s.name); for (const a of s.aliases) index.set(norm(a), s.name); }
// Blank status = a new lead (left blank in the sheet; only reports treat it as 'New Leads').
export const canonical = raw => (norm(raw) === '' ? 'New Leads' : index.get(norm(raw)) || null);
