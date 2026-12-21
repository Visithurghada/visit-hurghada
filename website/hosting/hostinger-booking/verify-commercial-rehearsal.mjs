import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { connectBookingDatabase } from "../../src/server/booking-database.ts";
import { reviewBooking } from "../../src/server/booking-review.ts";
import { resolvePaymentTerms, publishPaymentPolicy, readPaymentPolicy } from "../../src/server/payment-terms.ts";
import { getAdminBooking } from "../../src/server/booking-admin-data.ts";
import { appendManualPaymentEvent, getFlexiblePayment } from "../../src/server/flexible-manual-payments.ts";
import { bookingPdfModel, renderBookingPdf } from "../../src/server/booking-pdfs.ts";
import { syntheticPaymentRehearsalBooking } from "../../src/server/payment-mode.ts";
import { loadAvailability } from "../../src/server/admin-availability.ts";

assert.equal(process.env.CI, "true");
assert.equal(process.env.BOOKING_DB_HOST, "127.0.0.1");
assert.equal(process.env.BOOKING_DB_NAME, "vhbookingpay");
process.env.VH_HOSTINGER_BOOKING_RUNTIME = "https://payment-rehearsal.invalid";
process.env.VH_HOSTINGER_PAYMENT_REHEARSAL = "1";
const pool = connectBookingDatabase();
const day = new Date(Date.now() + 7 * 86400000);
while (day.getUTCDay() !== 1) day.setUTCDate(day.getUTCDate() + 1);
const date = day.toISOString().slice(0,10);
try {
  for (const [product, capacity, time, kind, extra] of [
    ["11809", 4, "09:00", "full", {}],
    ["3072", 8, "05:00", "percentage", {deposit_percentage:"25",deposit_after_days:"1",balance_before_days:"2"}],
    ["airport:sahl-hasheesh", 0, "", "fixed", {deposit_minor:"500",deposit_after_days:"1"}]
  ]) {
    const policy = readPaymentPolicy(new URLSearchParams({kind, approval_evidence:"REHEARSAL-COMMERCIAL-CI", approved:"yes",balance_before_days:"0",...extra}));
    assert(policy);
    await publishPaymentPolicy(pool,"product",product,policy,"synthetic-commercial-fixture");
    if (capacity) {
      await pool.execute("INSERT INTO admin_availability_days VALUES (?,'shared',?,FALSE,1)",[product,date]);
      await pool.execute("INSERT INTO admin_availability_departures VALUES (?,'shared',?,?,?,1,24,NULL)",[product,date,time,capacity]);
      await pool.execute("INSERT INTO admin_availability_audit VALUES (?,'shared',?,1,'synthetic-commercial-fixture',UTC_TIMESTAMP(3),?)",[product,date,JSON.stringify({action:"capacity",source:"REHEARSAL-COMMERCIAL-CI"})]);
    }
  }
  const sql = execFileSync(process.execPath, ["hosting/hostinger-booking/seed-commercial-rehearsal.mjs","vhbookingpay",date], {encoding:"utf8"});
  // Execute statements through the schema-scoped CI account, with no DDL or global privileges.
  const statements = sql.split("\n").filter(line=>!line.startsWith("--")).join("\n").split(";").map(s=>s.trim()).filter(Boolean);
  for (let i=0;i<2;i++) {
    const c=await pool.getConnection();
    try { for (const statement of statements) await c.query(statement); } finally { c.release(); }
  }
  const [rows] = await pool.execute("SELECT reference,request_key,payload FROM booking_requests WHERE request_key LIKE 'hostinger-commercial-rehearsal-%'");
  assert.equal(rows.length,5);
  for (const row of rows) {
    const payload = typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload;
    assert(syntheticPaymentRehearsalBooking(row.request_key,payload));
    assert(!syntheticPaymentRehearsalBooking(Buffer.from("hostinger-negative"),payload));
    assert(!syntheticPaymentRehearsalBooking(row.request_key,{...payload,liveaboard:{}}));
    assert(!syntheticPaymentRehearsalBooking(row.request_key,{...payload,draft:{...payload.draft,customer:{...payload.draft.customer,email:"real@example.test"}}}));
  }
  const items = Object.fromEntries(rows.map(row=>[row.request_key.toString().split("-").slice(3,-3).join("-"),row]));
  async function approve(name) {
    const row=items[name]; assert(row);
    const pending=await getAdminBooking(pool,row.reference);
    assert(syntheticPaymentRehearsalBooking(row.request_key,pending.request));
    const terms=await resolvePaymentTerms(pool,pending.request);
    assert.equal(typeof terms,"object");
    const result=await reviewBooking(pool,"approve",row.reference,{operatorId:"fixture-admin",availabilityConfirmed:true,acceptedPaymentPolicy:terms.policyId});
    return {row,pending,terms,result};
  }
  const activity=await approve("parasail-1");
  assert.equal(activity.result.status,"approved");
  const competing=await Promise.all([approve("parasail-2"),approve("parasail-3")]);
  assert.deepEqual(competing.map(v=>v.result.status).sort(),["approved","inventory-full"]);
  const excursion=await approve("luxor"), transfer=await approve("sahl");
  for (const [name,fixture,expected] of [["parasail",activity,0],["luxor",excursion,Math.round(excursion.terms.totalMinor/4)],["sahl",transfer,500]]) {
    const {row,pending,terms,result}=fixture;
    assert.equal(result.status,"approved"); assert.equal(terms.depositMinor,expected);
    const record = (part, amount) => ({kind:"payment",amount,related:null,reason:"",evidence:"REHEARSAL-COMMERCIAL-"+name.toUpperCase()+"-"+part});
    const first=record("FIRST",expected||terms.totalMinor);
    assert.equal(await appendManualPaymentEvent(pool,row.reference,first,"fixture-admin"),"recorded");
    assert.equal(await appendManualPaymentEvent(pool,row.reference,first,"fixture-admin"),"duplicate");
    if(expected) {
      assert.equal(Number((await getFlexiblePayment(pool,row.reference)).summary.outstanding_minor),terms.totalMinor-expected);
      assert.equal(await appendManualPaymentEvent(pool,row.reference,record("BALANCE",terms.totalMinor-expected),"fixture-admin"),"recorded");
    }
    const paid=await getFlexiblePayment(pool,row.reference);
    assert.equal(paid.summary.payment_status,"fully-paid");
    for(const entry of paid.entries) assert.equal(await appendManualPaymentEvent(pool,row.reference,{kind:"refund",amount:Number(entry.delta_minor),related:Number(entry.event_id),reason:"Synthetic refund",evidence:"REHEARSAL-COMMERCIAL-REFUND-"+entry.event_id},"fixture-admin"),"recorded");
    const refunded=await getFlexiblePayment(pool,row.reference);
    assert.equal(refunded.summary.payment_status,"refunded");
    for(const lang of ["en","de"]) for(const kind of ["confirmation","receipt"]) {
      const pdf=await renderBookingPdf(bookingPdfModel(kind,lang,row.reference,pending.request,null,null,refunded));
      const text=execFileSync("pdftotext",["-","-"],{input:pdf,encoding:"utf8"});
      assert(text.includes("PRIVATE SIMULATION")&&text.includes(row.reference));
    }
  }
  const inventory=await loadAvailability(pool,date,date,["11809","3072"],false);
  assert.equal(inventory.days.filter(v=>v.product_id==="11809").length,1);
  assert.equal(Number(inventory.bookings.find(v=>v.product_id==="11809").allocated),4);
  assert.equal(Number(inventory.bookings.find(v=>v.product_id==="3072").allocated),2);
  console.log("Commercial rehearsal: repeat seed, scoped capacity race, full/deposit/balance/refund and bilingual simulation PDFs passed");
} finally { await pool.end(); }
