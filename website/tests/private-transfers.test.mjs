import assert from "node:assert/strict";
import test from "node:test";
import { quotePrivateTransfer, transferRoutes } from "../src/lib/private-transfers.ts";

const now = new Date("2030-01-01T10:00:00Z");
const outbound = {
  dateTime: "2030-01-02T13:00",
  pickup: "Airport terminal",
  dropoff: "Hotel entrance",
  flightNumber: "EX123"
};
const returning = {
  dateTime: "2030-01-03T13:00",
  pickup: outbound.dropoff,
  dropoff: outbound.pickup,
  flightNumber: "EX124"
};
const selection = {
  from: "airport", to: "hurghada", trip: "one-way",
  vehicle: "sedan", passengers: 3, suitcases: 2, outbound
};
const approved = cents => ({ cents, approved: true, source: "Test fixture" });
const tariffs = {
  currency: "EUR",
  routes: {
    "airport:hurghada": { sedan: approved(2000), minivan: approved(3500) },
    "hurghada:airport": { sedan: approved(2500) },
    "hurghada:luxor": { sedan: approved(6000) }
  },
  extras: { luxor: { guide: { ...approved(3000), basis: "booking" } } }
};
const quote = (changes = {}, prices = tariffs) =>
  quotePrivateTransfer({ ...selection, ...changes }, prices, now);

test("catalog contains exactly the requested bidirectional airport and intercity routes", () => {
  const expected = {
    airport: ["hurghada", "el-gouna", "sahl-hasheesh", "makadi-bay", "soma-bay", "safaga", "marsa-alam"],
    hurghada: ["el-gouna", "sahl-hasheesh", "makadi-bay", "soma-bay", "safaga", "marsa-alam", "luxor", "cairo"]
  };
  assert.deepEqual(transferRoutes.map(route => route.id).sort(),
    Object.entries(expected).flatMap(([from, cities]) =>
      cities.flatMap(to => [`${from}:${to}`, `${to}:${from}`])).sort());
});

test("quotes once per vehicle and separately prices each round-trip direction", () => {
  assert.equal(quote().totalCents, 2000);
  assert.equal(quote({ passengers: 1, suitcases: 0 }).totalCents, 2000);
  assert.equal(quote({ vehicle: "minivan", passengers: 8, suitcases: 8 }).totalCents, 3500);
  const round = quote({ trip: "round-trip", returning });
  assert.equal(round.totalCents, 4500);
  assert.equal(round.inventoryConfirmed, false);
  assert.equal(round.canPay, false);
  assert.equal(quote({ trip: "round-trip", returning, vehicle: "minivan" }).status, "unpriced");
});

test("invalid routes, capacities, and flight or itinerary details cannot be priced", () => {
  for (const changes of [
    { to: "cairo" }, { to: "airport" }, { vehicle: "constructor" },
    { passengers: 4 }, { passengers: 1.5 }, { suitcases: 3 }, { suitcases: -1 },
    { vehicle: "minivan", passengers: 9 }, { vehicle: "minivan", suitcases: 9 },
    { outbound: { ...outbound, flightNumber: "" } },
    { outbound: { ...outbound, pickup: "  " } },
    { outbound: { ...outbound, dateTime: "2030-02-31T13:00" } },
    { outbound: { ...outbound, dateTime: "2030-01-01T12:00" } },
    { returning }, { trip: "round-trip" }, { trip: "round-trip", returning: outbound }
  ]) assert.equal(quote(changes).status, "invalid", JSON.stringify(changes));
});

test("rejects skipped or repeated Egypt pickup times and prices adjacent times", () => {
  const clock = new Date("2027-01-01T10:00:00Z");
  const outboundDate = dateTime => quotePrivateTransfer({
    ...selection, outbound: { ...outbound, dateTime }
  }, tariffs, clock);
  const returnDate = dateTime => quotePrivateTransfer({
    ...selection, trip: "round-trip",
    outbound: { ...outbound, dateTime: "2027-04-29T22:00" },
    returning: { ...returning, dateTime }
  }, tariffs, clock);

  for (const localTime of ["2027-04-30T00:30", "2027-10-28T23:30"]) {
    assert.deepEqual(outboundDate(localTime), { status: "invalid", reason: "localTime" });
    assert.deepEqual(returnDate(localTime), { status: "invalid", reason: "localTime" });
  }
  for (const localTime of ["2027-04-29T23:59", "2027-04-30T01:00", "2027-10-28T22:59", "2027-10-29T00:00"]) {
    assert.equal(outboundDate(localTime).status, "priced");
    assert.equal(returnDate(localTime).status, "priced");
  }
});

test("compares the resolved Egypt pickup against the current instant", () => {
  const summer = { ...selection, outbound: { ...outbound, dateTime: "2027-04-30T01:00" } };
  assert.equal(quotePrivateTransfer(summer, tariffs, new Date("2027-04-29T21:59:59Z")).status, "priced");
  assert.deepEqual(quotePrivateTransfer(summer, tariffs, new Date("2027-04-29T22:00:00Z")), {
    status: "invalid", reason: "itinerary"
  });
});

test("missing and unapproved prices fail closed", () => {
  for (const price of [null, approved(0), approved(20.5), { ...approved(2000), approved: false }]) {
    assert.equal(quote({}, { ...tariffs, routes: { "airport:hurghada": { sedan: price } } }).status, "unpriced");
  }
});

test("guide and ticket add-ons are restricted to cultural routes and require independent prices", () => {
  const city = {
    from: "hurghada", to: "luxor",
    outbound: { ...outbound, flightNumber: undefined }
  };
  assert.equal(quote({ extras: ["guide"] }).status, "invalid");
  assert.equal(quote({ ...city, extras: ["guide"] }).totalCents, 9000);
  assert.equal(quote({ ...city, extras: ["guide", "guide"] }).status, "invalid");
  assert.equal(quote({ ...city, extras: ["tickets"] }).status, "unpriced");
});

test("approved catalogue preserves asymmetric minivan tariffs in both directions", () => {
  for (const to of ["luxor", "cairo"]) {
    const round = quotePrivateTransfer({
      ...selection,
      from: "hurghada",
      to,
      vehicle: "minivan",
      trip: "round-trip",
      outbound: { ...outbound, flightNumber: undefined },
      returning: { ...returning, flightNumber: undefined }
    }, undefined, now);

    assert.equal(round.status, "priced");
    assert.equal(round.outboundCents, 17500);
    assert.equal(round.returnCents, 14900);
    assert.equal(round.totalCents, 32400);
  }
});


test("every directional route has both approved prices and resort city fares match airport fares", async () => {
  const { default: catalogue } = await import("../src/data/transfer-tariffs.json", { with: { type: "json" } });
  assert.equal(Object.keys(catalogue.routes).length, transferRoutes.length);
  for (const { id, from, to } of transferRoutes) {
    for (const vehicle of ["sedan", "minivan"]) {
      const rate = catalogue.routes[id]?.[vehicle];
      assert.equal(rate?.approved, true, id + " " + vehicle);
      assert.ok(Number.isSafeInteger(rate.cents) && rate.cents > 0);
      if (from === "hurghada" && catalogue.routes["airport:" + to]) {
        assert.equal(rate.cents, catalogue.routes["airport:" + to][vehicle].cents);
        assert.equal(catalogue.routes[to + ":hurghada"][vehicle].cents,
          catalogue.routes[to + ":airport"][vehicle].cents);
      }
    }
  }
});
