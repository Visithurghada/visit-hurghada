import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRegister, inspectRegister, requiredEvidence, commercialTemplates } from '../scripts/launch-acceptance.mjs';
import { commercialProducts } from '../src/server/commercial-readiness.ts';
const sha = 'a'.repeat(40);
function completeRecord() {
  const r = makeRegister(sha);
  Object.assign(r,{productionApplication:'dedicated-production-app',productionDatabase:'vhbookingprod',cutoverStartUtc:'2027-01-03T08:00:00Z',cutoverEndUtc:'2027-01-03T09:00:00Z'});
  for (const key of Object.keys(r.evidence)) Object.assign(r.evidence[key],{
    status:'approved',revision:sha,approver:'example approver',approvedOn:'2027-01-01',reference:'example-evidence-001'
  });
  return r;
}
test('blank register blocks all required approvals and target details',()=>{
  const result = inspectRegister(makeRegister(sha),sha);
  assert.equal(result.complete,false);
  for(const key of Object.keys(requiredEvidence)) assert.ok(result.problems.includes('Missing exact-revision approval: '+key));
  assert.throws(()=>makeRegister('abc'));
});
test('structural completeness requires exact revision on every record',()=>{
  const r=completeRecord();
  assert.equal(inspectRegister(r,sha).complete,true);
  r.evidence.source.revision='b'.repeat(40);
  assert.equal(inspectRegister(r,sha).complete,false);
  assert.equal(inspectRegister(completeRecord(),'b'.repeat(40)).complete,false);
});
test('cannot reuse rehearsal target, opt into excluded features, or approve synthetic evidence',()=>{
  const r=completeRecord();
  r.productionApplication='booking-payment-test.visit-hurghada.de';
  r.productionDatabase='u123_vhbookingpay';
  r.scope.liveaboard=true;
  r.scope.onlinePayments=true;
  r.evidence.commercial.reference='REHEARSAL-123';
  r.cutoverEndUtc=r.cutoverStartUtc;
  assert.equal(inspectRegister(r,sha).problems.length,5);
});
test('missing approval, malformed dates and invalid records fail',()=>{
  const r=completeRecord();
  delete r.evidence.cutover;
  r.evidence.legal.approvedOn='2027-02-30';
  assert.equal(inspectRegister(r,sha).problems.length,2);
  assert.equal(inspectRegister(null,sha).complete,false);
});
test('commercial templates follow ordinary catalog exactly; approval columns are blank',()=>{
  const products=commercialProducts();
  const templates=commercialTemplates(products);
  const rows=s=>s.trimEnd().split('\r\n').map(line=>line.slice(1,-1).split('","'));
  const suppliers=rows(templates['supplier-onboarding.csv']);
  const rates=rows(templates['selling-rate-review.csv']);
  const slots=rows(templates['availability-review.csv']);
  assert.deepEqual(suppliers.slice(1).map(x=>x[0]),products.map(x=>x.id));
  assert.deepEqual(rates.slice(1).map(x=>x[1]),products.flatMap(p=>p.rates.map(r=>r.id)));
  assert.equal(slots.length,products.length+1);
  for(const [table,filled] of [[suppliers,3],[rates,5],[slots,2]]) {
    assert.ok(table.slice(1).every(row=>row.length===table[0].length&&row.slice(filled).every(v=>v==='')));
  }
  assert.equal(products.filter(x=>x.kind==='transfers').length,30);
});
test('CSV formula-like title is escaped',()=>{
  const t=commercialTemplates([{id:'x',kind:'activities',title:'=1+1',rates:[]}]);
  assert.match(t['supplier-onboarding.csv'],/"'=1\+1"/);
});
