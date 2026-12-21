import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(
  fs.readFileSync(path, "utf8")
);

const config = read("src/data/liveaboard-config.json");

const booking = read(
  "src/data/booking-config.json"
)["11911"];

const metadata = read(
  "src/data/experiences/metadata.json"
).experiences["11911"];

test("Liveaboard module remains inactive", () => {
  assert.equal(config.enabled, false);
  assert.equal(config.inquirySubmissionEnabled, false);
  assert.equal(config.directReservationsEnabled, false);
  assert.equal(config.onlinePaymentsEnabled, false);
});

test("Liveaboard uses dedicated reservation model", () => {
  assert.equal(config.currentBookingModel, "inquiry-only");
  assert.equal(config.targetBookingModel, "separate-liveaboard-system");
  assert.equal(booking.bookingModule, "liveaboard");
  assert.equal(booking.inquiryOnly, true);
  assert.equal(booking.bookingEnabled, false);
  assert.equal(booking.private.enabled, false);
  assert.equal(booking.shared.enabled, false);
});

test("Confirmed product categories registered", () => {
  assert.equal(config.products.length, 5);

  assert.deepEqual(
    config.products.map(product => product.id).sort(),
    [
      "seven-night-diving",
      "three-night-diving",
      "dolphin-snorkeling",
      "group-booking",
      "full-charter"
    ].sort()
  );
});

test("Confirmed destination inventory registered", () => {
  assert.equal(config.destinations.length, 12);

  assert.equal(
    new Set(config.destinations.map(item => item.id)).size,
    12
  );
});

test("Liveaboard duration options preserved", () => {
  assert.deepEqual(metadata.durationOptionsNights, [3, 7]);
  assert.equal(metadata.durationMinutes, null);
});

test("No unconfirmed inventory or prices exposed", () => {
  assert.deepEqual(config.vessels, []);
  assert.deepEqual(config.departures, []);
  assert.equal(config.pricing.staticStartingPrice, null);
  assert.equal(config.pricing.displayMode, "on-request");
});

test("Inventory safeguards required", () => {
  assert.equal(config.inventory.enabled, false);
  assert.equal(config.inventory.allocationModel, "cabin-and-berth");
  assert.equal(config.inventory.transactionalLockingRequired, true);
  assert.equal(config.inventory.overbookingAllowed, false);
  assert.equal(
    config.inventory.externalInventoryVerificationRequired,
    true
  );
});

test("Operator configuration and branding", () => {
  const operator = config.operators["sea-pirates-egypt"];

  assert.equal(operator.name, "Sea Pirates Egypt");
  assert.equal(operator.website, "https://seapiratesegypt.com/");
  assert.equal(operator.branding, "co-branded");
  assert.equal(operator.inventorySynchronizationEnabled, false);
  assert.equal(operator.apiIntegrationEnabled, false);
});

test("Owner-approved replacement identity preserves protected booking and SEO routes", () => {
  const registry = read("src/data/seo-url-registry.json");
  assert.deepEqual(config.primaryVessel, { name: "M.Y. TOPAZ", operatorId: "sea-pirates-egypt" });
  assert.equal(registry.experiences["11911"].ownerReplacementApproval.identity, "Sea Pirates Egypt M.Y. TOPAZ liveaboard");
  assert.equal(registry.experiences["11714"].ownerReplacementApproval.identity, "Orange Bay excursion");
  for (const id of ["11911", "11714"]) {
    assert.equal(registry.experiences[id].publicationApproved, false);
    assert.equal(registry.experiences[id].redirectActive, false);
  }
});

test("Liveaboard transfer pricing requires confirmation", () => {
  const pickup = read("src/data/pickup-config.json")["11911"];
  assert.equal(pickup.confirmed, false);
});

test("Liveaboard content remains unpublished", () => {
  assert.equal(config.publication.approved, false);
  assert.equal(metadata.publicationApproved, false);

  for (const language of ["en", "de"]) {
    const content = read(
      `src/data/experiences/${language}/11911.json`
    );

    assert.equal(content.status, "draft");
    assert.deepEqual(content.itinerary, []);
    assert.deepEqual(content.included, []);
    assert.deepEqual(content.excluded, []);
  }
});
