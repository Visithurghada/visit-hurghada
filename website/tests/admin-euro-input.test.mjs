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

import { commercialAmountToMinor, commercialMinorToAmount, normalizeCommercialMoneyForm } from "../src/server/commercial-money.ts";

test("commercial amounts use exact currency precision, preserve zero and the existing storage limit", () => {
  for (const [value, currency, minor] of [
    ["123.45", "EUR", 12345], ["43,21", "EUR", 4321], ["0", "EUR", 0], ["0.00", "EUR", 0],
    ["100", "JPY", 100], ["1.234", "KWD", 1234], ["1.2", "KWD", 1200],
    ["9999999999999.99", "EUR", 999999999999999]
  ]) {
    assert.equal(commercialAmountToMinor(value, currency), minor);
    assert.equal(commercialAmountToMinor(commercialMinorToAmount(minor, currency), currency), minor);
  }
  for (const [value, currency] of [
    ["1.00", "JPY"], ["1.234", "EUR"], ["1.2345", "KWD"], ["10000000000000", "EUR"],
    ["1e2", "EUR"], ["-1", "EUR"], ["1,000.00", "EUR"], [" 1", "EUR"], ["1", "ZZZ"], ["", "EUR"]
  ]) assert.equal(commercialAmountToMinor(value,currency), null);
});

test("commercial forms reject stale cents, duplicates and mixed values", () => {
  for (const query of [
    "currency=EUR&minorUnits=12345", "currency=EUR&amount_eur=123.45&minorUnits=12345",
    "currency=EUR&amount_eur=12&amount_eur=13", "currency=EUR&currency=USD&amount_eur=12"
  ]) assert.equal(normalizeCommercialMoneyForm(new URLSearchParams(query), "amount_eur", "minorUnits"), null);
  const normalized = normalizeCommercialMoneyForm(new URLSearchParams("currency=EUR&amount_eur=123,45&effectiveFrom=2027-01-01"), "amount_eur", "minorUnits");
  assert.equal(normalized.get("minorUnits"), "12345");
  assert.equal(normalized.get("effectiveFrom"), "2027-01-01");
  assert.equal(normalized.has("amount_eur"), false);
  assert.equal(normalizeCommercialMoneyForm(new URLSearchParams("currency=KWD&cost_amount=1.234"), "cost_amount", "minor_units").get("minor_units"), "1234");
  assert.equal(normalizeCommercialMoneyForm(new URLSearchParams("currency=EUR&minor_units=4321"), "cost_amount", "minor_units"), null);
});
