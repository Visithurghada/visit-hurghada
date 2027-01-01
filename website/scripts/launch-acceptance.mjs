// Offline launch evidence handoff. No database, network, deployment or gate writes.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { commercialProducts } from '../src/server/commercial-readiness.ts';

export const requiredEvidence = Object.freeze({
  source: 'Exact candidate SHA, build/package checksums and verified CI results for that revision',
  hosted: 'Authenticated EN/DE end-to-end walkthrough on the exact candidate and approved isolated target',
  commercial: 'Approved supplier assignments, costs, selling rates, availability, cancellation and payment rules for every launch product/route',
  vouchers: 'Approved meeting instructions, emergency contact and operational voucher details',
  legal: 'Legal reviewer approval of EN/DE terms, privacy, cancellation, business identity and effective dates',
  mediaSeo: 'Approved media rights, publication scope, canonical/hreflang/sitemap and complete legacy URL decisions',
  customerIdentity: 'Approved verified-channel handoff, revocation and support procedure',
  finance: 'Approved manual settlement, refund and reconciliation procedures; fiscal invoices and online payments remain off',
  hosting: 'Exact production application, canonical ingress, isolated production database, TLS, rate limits and permission checks',
  recovery: 'Named operators, encrypted backup, retention, recovery targets and verified separate restore',
  operations: 'Named support, monitoring, escalation, cancellation/amendment handling and rollback owners',
  cutover: 'Fresh written owner authorization for exact revision, production target, scope and cutover window'
});
const sha = /^[a-f0-9]{40}$/;
const synthetic = /\b(?:rehearsal|synthetic|private simulation|placeholder|todo|tbd)\b/i;
const hasText = v => typeof v === 'string' && v.trim().length > 0;
const ref = v => hasText(v) && !synthetic.test(v) && !/[\r\n]/.test(v);
const date = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
const dateTime = v => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().replace('.000Z','Z') === v;

export function makeRegister(revision) {
  if (typeof revision !== 'string' || !sha.test(revision)) throw new Error('Exact full lowercase candidate SHA required');
  return {
    revision, origin: 'https://visit-hurghada.de',
    scope: { activities: true, excursions: true, transfers: true, liveaboard: false,
      onlinePayments: false, fiscalInvoicing: false, manualSettlement: true },
    productionApplication: '', productionDatabase: '', cutoverStartUtc: '', cutoverEndUtc: '',
    evidence: Object.fromEntries(Object.keys(requiredEvidence).map(key => [key, {
      status: 'pending', revision: '', approver: '', approvedOn: '', reference: ''
    }]))
  };
}

export function inspectRegister(record, revision) {
  const expected = makeRegister(revision);
  const problems = [];
  if (!record || typeof record !== 'object' || Array.isArray(record))
    return { complete: false, problems: ['Invalid evidence register'] };
  if (record.revision !== revision) problems.push('Candidate revision mismatch');
  if (record.origin !== expected.origin) problems.push('Production origin mismatch');
  if (!record.scope || Object.keys(record.scope).length !== Object.keys(expected.scope).length ||
      Object.entries(expected.scope).some(([key, value]) => record.scope[key] !== value))
    problems.push('Scope mismatch: ordinary booking and manual settlement only');
  if (!ref(record.productionApplication) || /booking-(?:payment-)?(?:staging-)?test|hostingersite\.com/i.test(record.productionApplication))
    problems.push('Dedicated production application not recorded');
  if (!ref(record.productionDatabase) || /vhbooking(?:pay|stag)|(?:^|[_-])(?:test|ci|staging)(?:$|[_-])/i.test(record.productionDatabase))
    problems.push('Dedicated production database not recorded');
  if (!dateTime(record.cutoverStartUtc) || !dateTime(record.cutoverEndUtc) ||
      record.cutoverEndUtc <= record.cutoverStartUtc) problems.push('Valid UTC cutover window not recorded');
  for (const key of Object.keys(requiredEvidence)) {
    const item = record.evidence?.[key];
    if (item?.status !== 'approved' || item.revision !== revision || !ref(item.approver) ||
        !date(item.approvedOn) || !ref(item.reference)) problems.push(`Missing exact-revision approval: ${key}`);
  }
  return { complete: problems.length === 0, problems };
}

const csv = rows => rows.map(row => row.map(value => {
  const raw = String(value ?? '');
  // Keep spreadsheet clients from evaluating any catalog text as a formula.
  const safe = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}).join(',')).join('\r\n') + '\r\n';

export function commercialTemplates(products = commercialProducts()) {
  const productRows = [['product_id','category','catalog_title','supplier_name','contract_reference','valid_from','valid_to',
    'supplier_currency','supplier_net_cost','cost_basis','payment_terms','deposit_percent_or_eur','deposit_due_days',
    'balance_due_days_before','cancellation_terms_reference','availability_method','availability_evidence',
    'owner_approval_reference']];
  const rateRows = [['product_id','rate_id','catalog_label','charging_basis','current_catalog_eur_reference_only',
    'approved_selling_eur','approved_rate_reference','valid_from','valid_to','owner_approval_reference']];
  const slotRows = [['product_id','category','egypt_travel_date','egypt_departure_time','booking_mode_or_vehicle',
    'capacity_or_manual_verification','minimum_party','cutoff_hours','supplier_confirmation_reference','owner_approval_reference']];
  for (const p of products) {
    productRows.push([p.id,p.kind,p.title,...Array(15).fill('')]);
    slotRows.push([p.id,p.kind,...Array(8).fill('')]);
    for (const r of p.rates) rateRows.push([p.id,r.id,r.label,r.basis,(r.minorUnits/100).toFixed(2),...Array(5).fill('')]);
  }
  return { 'supplier-onboarding.csv': csv(productRows), 'selling-rate-review.csv': csv(rateRows), 'availability-review.csv': csv(slotRows) };
}

function main() {
  const [action, revision, path, ...extra] = process.argv.slice(2);
  if (!path || extra.length || !['prepare','check'].includes(action)) throw new Error(
    'Usage: node --experimental-strip-types scripts/launch-acceptance.mjs prepare|check FULL_SHA DIRECTORY_OR_REGISTER');
  if (action === 'prepare') {
    const record = makeRegister(revision);
    mkdirSync(path, { mode: 0o700 });
    for (const [name, content] of Object.entries(commercialTemplates())) writeFileSync(join(path,name), content,{ mode: 0o600, flag:'wx' });
    writeFileSync(join(path,'launch-evidence.json'), JSON.stringify(record,null,2)+'\n',{ mode: 0o600, flag:'wx' });
    console.log('Blank private review templates created; no approval or deployment performed.');
  } else {
    const result = inspectRegister(JSON.parse(readFileSync(path,'utf8')),revision);
    if (!result.complete) {
      console.log('BLOCKED: '+result.problems.join('\nBLOCKED: '));
      process.exitCode = 1;
    } else console.log('Evidence register structurally complete. Independently verify all references and actual target; this is not deployment authorization.');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
