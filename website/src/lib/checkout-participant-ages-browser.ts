import {
  readCheckoutSelection
} from "./checkout-selection";

import {
  validateParticipantAges
} from "./booking-participant-ages";

import {
  calculateAgeExtras
} from "./booking-age-extras";

import {
  formatPrice
} from "./currency";

import participantCatalogue
  from "../data/participant-age-config.json";

import admissionCatalogue
  from "../data/age-pricing-config.json";

type ParticipantEntry =
  (typeof participantCatalogue.experiences)["11917"];

type AdmissionEntry =
  (typeof admissionCatalogue.experiences)["11917"];

const participantEntries =
  participantCatalogue.experiences as Record<
    string, ParticipantEntry | undefined
  >;

const admissionEntries =
  admissionCatalogue.experiences as Record<
    string, AdmissionEntry | undefined
  >;

export function requiresParticipantAges(
  tourId: string
): boolean {
  return Object.hasOwn(participantEntries, tourId) &&
    participantEntries[tourId]?.required === true;
}

let initialized = false;

export function initializeCheckoutParticipantAges() {

  if (!import.meta.env.DEV || initialized) return;

  const section = document.getElementById(
    "checkout-participant-ages"
  );

  const fields = document.getElementById(
    "participant-age-fields"
  );

  const admission = document.getElementById(
    "age-admission-options"
  );

  const rates = document.getElementById(
    "age-admission-rates"
  );

  const selection = readCheckoutSelection();

  if (
    !section ||
    !fields ||
    !admission ||
    !rates ||
    !selection
  ) return;

  if (!requiresParticipantAges(selection.tourId)) return;

  if (selection.mode !== "private") return;

  const entry = participantEntries[selection.tourId];

  if (!entry?.required) return;

  const policy = entry.policy;

  const config = Object.hasOwn(
    admissionEntries,
    selection.tourId
  )
    ? admissionEntries[selection.tourId]
    : undefined;

  const participants = selection.participants;

  const count =
    participants.adults +
    participants.children +
    participants.infants;

  if (
    count < policy.minimumParticipants ||
    count > policy.maximumParticipants ||
    participants.adults < policy.minimumAdults ||
    participants.infants !== 0
  ) return;

  initialized = true;

  const de = section.dataset.language === "de";
  const lang = de ? "de" : "en";

  const t = (en: string, german: string) =>
    de ? german : en;

  fields.replaceChildren();
  rates.replaceChildren();

  function addFields(
    category: "adult" | "child",
    quantity: number
  ) {

    for (let index = 0; index < quantity; index++) {

      const label = document.createElement("label");
      const input = document.createElement("input");

      const adult = category === "adult";

      label.textContent =
        (adult
          ? t("Adult", "Erwachsener")
          : t("Child", "Kind")
        ) + " " + (index + 1);

      input.type = "number";
      input.inputMode = "numeric";
      input.step = "1";

      input.min = String(
        adult
          ? policy.adultAge
          : policy.childMinimumAge
      );

      input.max = String(
        adult
          ? policy.maximumAge
          : policy.adultAge - 1
      );

      input.required = true;
      input.autocomplete = "off";

      input.dataset.participantAge = category;

      input.placeholder = t("Age", "Alter");

      label.append(input);
      fields!.append(label);
    }
  }

  addFields("adult", participants.adults);
  addFields("child", participants.children);

  section.hidden = false;
  admission.hidden = true;

  const item = config?.items[0];

  if (!item) return;

  for (const band of item.pricing.bands) {

    const row = document.createElement("div");
    const label = document.createElement("span");
    const price = document.createElement("strong");

    label.textContent =
      band.maximumAge === policy.maximumAge
        ? `${band.minimumAge}+`
        : `${band.minimumAge}–${band.maximumAge}`;

    price.textContent =
      band.unitPrice === 0
        ? t("Free", "Kostenlos")
        : formatPrice(band.unitPrice, "EUR", lang);

    row.append(label, price);
    rates.append(row);
  }

  section.hidden = false;
  admission.hidden = false;
}

export function readCheckoutParticipantAges() {

  if (!import.meta.env.DEV) return null;

  const section = document.getElementById(
    "checkout-participant-ages"
  );

  const selection = readCheckoutSelection();

  if (
    !section ||
    section.hidden ||
    !selection ||
    !requiresParticipantAges(selection.tourId) ||
    selection.mode !== "private"
  ) return null;

  const inputs = Array.from(
    section.querySelectorAll<HTMLInputElement>(
      "input[data-participant-age]"
    )
  );

  const ages = inputs.map(input => {

    const value = input.value.trim();

    return /^\d+$/.test(value) &&
      input.validity.valid
      ? Number(value)
      : Number.NaN;
  });

  const admission =
    section.querySelector<HTMLInputElement>(
      "#age-admission-selected"
    );

  const config = Object.hasOwn(
    admissionEntries,
    selection.tourId
  )
    ? admissionEntries[selection.tourId]
    : undefined;

  const item = config?.items[0];

  return {
    participantAges: ages,

    ageExtras: item && admission?.checked
      ? [{ id: item.id }]
      : []
  };
}

export function renderParticipantAgeValidation() {

  if (!import.meta.env.DEV) return;

  const details = readCheckoutParticipantAges();
  const selection = readCheckoutSelection();

  const section = document.getElementById(
    "checkout-participant-ages"
  );

  const message = document.getElementById(
    "participant-age-validation"
  );

  const estimate = document.getElementById(
    "age-admission-estimate"
  );

  if (
    !details ||
    !selection ||
    !section ||
    !message ||
    !estimate
  ) return;

  const de = section.dataset.language === "de";
  const lang = de ? "de" : "en";

  const entry = participantEntries[selection.tourId];

  if (!entry?.required) return;

  const policy = entry.policy;

  const config = Object.hasOwn(
    admissionEntries,
    selection.tourId
  )
    ? admissionEntries[selection.tourId]
    : undefined;

  const validation = validateParticipantAges(
    policy,
    selection.participants,
    details.participantAges
  );

  const inputs = Array.from(
    section.querySelectorAll<HTMLInputElement>(
      "input[data-participant-age]"
    )
  );

  for (const input of inputs) {

    const invalid =
      input.value !== "" &&
      !input.validity.valid;

    input.setAttribute(
      "aria-invalid",
      String(invalid)
    );
  }

  estimate.hidden = true;
  estimate.textContent = "";

  if (!validation.valid) {

    message.textContent = de
      ? "Bitte gib für alle Teilnehmer ein gültiges Alter an."
      : "Please enter a valid age for every participant.";

    return;
  }

  message.textContent = "";

  if (!config) return;

  const result = calculateAgeExtras(
    config,
    policy,
    selection.mode,
    selection.participants,
    validation.ages,
    details.ageExtras,
    { preview: true }
  );

  if (!result.valid || result.total === null) {

    message.textContent = de
      ? "Die Eintrittspreise konnten nicht berechnet werden."
      : "Admission prices could not be calculated.";

    return;
  }

  if (details.ageExtras.length === 0) {

    estimate.textContent = de
      ? "Nur Transport – keine Eintrittskarten enthalten."
      : "Transportation only – entrance tickets not included.";

  } else {

    estimate.textContent =
      (de
        ? "Geschätzter Eintrittspreis: "
        : "Estimated admission cost: "
      ) +
      formatPrice(result.total, "EUR", lang);
  }

  estimate.hidden = false;
}
