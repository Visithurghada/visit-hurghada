import test from "node:test";
import assert from "node:assert/strict";
import { euroToMinor, minorToEuro, normalizeEuroForm } from "../src/server/admin-euro-input.ts";

test("staff input is exact EUR, not cents", () => {
  for (const [value, minor] of [["12",1200],["12.00",1200],["5,00",500],["0.01",1],["0,1",10],["11.88",1188],["9999999999.99",999999999999]]) {
    assert.equal(euroToMinor(value), minor);
    assert.equal(euroToMinor(minorToEuro(minor)), minor);
  }
  for (const value of ["","0","0.00","-1","+1","1e2","1.234","1,234","1,000.00"," 12 ","12 EUR","12.","12\n","10000000000","NaN"]) {
    assert.equal(euroToMinor(value), null, JSON.stringify(value));
  }
});
test("reject stale, missing, mixed and ambiguous form fields", () => {
  for (const query of ["amount=1200","amount_eur=12&amount=1200","amount_eur=12&amount_eur=13","", "amount_eur="]) {
    assert.equal(normalizeEuroForm(new URLSearchParams(query), "amount_eur", "amount"), null);
  }
  const normalized = normalizeEuroForm(new URLSearchParams("amount_eur=12.00&evidence=TEST"),"amount_eur","amount");
  assert.equal(normalized.get("amount"), "1200");
  assert.equal(normalized.get("evidence"), "TEST");
  assert.equal(normalized.has("amount_eur"), false);
  assert.equal(normalizeEuroForm(new URLSearchParams("deposit_eur="),"deposit_eur","deposit_minor",true).get("deposit_minor"), "");
  assert.equal(normalizeEuroForm(new URLSearchParams("deposit_eur=5"),"deposit_eur","deposit_minor").get("deposit_minor"), "500");
});
