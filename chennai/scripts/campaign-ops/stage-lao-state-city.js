// LAO India: new lead form = current LAO form (+ Pincode) with the typed "city" question replaced by Meta's standard CITY
// and a standard STATE added. Then builds NEW creatives (identical to the live ones except the form).
// Creates a form + creatives ONLY. No ad is touched, nothing changes in delivery. Swapping is a separate approved step.
// Usage: node scripts/campaign-ops/stage-lao-state-city.js [--dry-run]
import 'dotenv/config';
import { readFileSync, writeFileSync, existsSync } from 'fs';
const token = process.env.META_TOKEN, pageId = process.env.PAGE_ID, acct = process.env.AD_ACCOUNT_ID;
const API = 'https://graph.facebook.com/v21.0', SITE = 'https://www.skilinerecruitment360.in/';
const DRY = process.argv.includes('--dry-run');
const SRC_FORM = '1777702699979712'; // LAO v2 (High Intent) + Pincode
const NAME = 'Skiline – Life Advisory Office (LAO) India Lead Form (High Intent) + State & City';
const ADS = [{ id: '120252264957650744', name: 'LAO – Not An Agent Job (Notice)' }, { id: '120252264957160744', name: 'LAO – Great At Sales (Person)' }];
const get = (p, tok = token) => fetch(`${API}/${p}${p.includes('?') ? '&' : '?'}access_token=${tok}`).then(r => r.json());
const post = (p, body, tok = token) => fetch(`${API}/${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, access_token: tok }) }).then(r => r.json());
const pageToken = (await get(`${pageId}?fields=access_token`)).access_token;
const OUT = 'output/lao-state-city.json'; const state = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};

// 1. form
const src = await get(`${SRC_FORM}?fields=name,questions{key,type,label,options}`, pageToken);
const qs = src.questions.map(q => q.type === 'CUSTOM' ? { type: 'CUSTOM', key: q.key, label: q.label, ...(q.options?.length ? { options: q.options.map(o => ({ key: o.key, value: o.value })) } : {}) } : { type: q.type });
const ci = qs.findIndex(q => q.type === 'CUSTOM' && q.key === 'city');
if (ci < 0) throw new Error('typed city question not found in source form');
qs.splice(ci, 1, { type: 'CITY' }, { type: 'STATE' });
console.log('NEW FORM:', NAME, '\n  ', qs.map(q => q.type + (q.key ? ':' + q.key : '')).join(', '));
if (DRY) process.exit(0);
if (!state.formId) {
  const existing = (await get(`${pageId}/leadgen_forms?fields=id,name&limit=100`, pageToken)).data.find(f => f.name === NAME); // a spurious error can still create the form
  if (existing) state.formId = existing.id;
  else {
    const r = await post(`${pageId}/leadgen_forms`, { name: NAME, locale: 'en_US', is_optimized_for_quality: true, questions: JSON.stringify(qs), privacy_policy: JSON.stringify({ url: `${SITE}privacy`, link_text: 'Privacy Policy' }), follow_up_action_url: SITE }, pageToken);
    if (r.error) { const again = (await get(`${pageId}/leadgen_forms?fields=id,name&limit=100`, pageToken)).data.find(f => f.name === NAME); if (!again) throw new Error('form create failed: ' + JSON.stringify(r.error)); state.formId = again.id; } else state.formId = r.id;
  }
  writeFileSync(OUT, JSON.stringify(state, null, 1));
}
const back = await get(`${state.formId}?fields=name,status,questions{key,type}`, pageToken);
console.log('FORM', state.formId, back.status, back.questions.map(q => q.type + ':' + q.key).join(', '));

// 2. creatives
state.creatives ||= {};
for (const ad of ADS) {
  if (state.creatives[ad.id]) { console.log('creative exists for', ad.name, state.creatives[ad.id].newCreative); continue; }
  const a = await get(`${ad.id}?fields=name,effective_status,creative{id,name,object_story_spec,degrees_of_freedom_spec}`);
  const spec = JSON.parse(JSON.stringify(a.creative.object_story_spec)); const d = spec.link_data || spec.video_data;
  const oldForm = d.call_to_action.value.lead_gen_form_id; d.call_to_action.value.lead_gen_form_id = state.formId;
  const cr = await post(`${acct}/adcreatives`, { name: `${a.creative.name || a.name} + State & City`, ...(a.creative.degrees_of_freedom_spec ? { degrees_of_freedom_spec: a.creative.degrees_of_freedom_spec } : {}), object_story_spec: spec });
  if (cr.error) throw new Error('creative failed: ' + JSON.stringify(cr.error));
  state.creatives[ad.id] = { adName: ad.name, oldCreative: a.creative.id, newCreative: cr.id, oldForm, newForm: state.formId, status: a.effective_status };
  writeFileSync(OUT, JSON.stringify(state, null, 1)); console.log('creative', ad.name, a.creative.id, '->', cr.id, '| form', oldForm, '->', state.formId);
}
