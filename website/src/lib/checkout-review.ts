import {
  getCheckoutQuotation
} from "./checkout-quotation-browser";

import {
  formatPrice
} from "./currency";

import {
  renderIndicativePricing
} from "./checkout-indicative-display";

export function renderCheckoutReview() {

  const container = document.getElementById(
    "checkout-review-content"
  );

  if (!container) return;

  container.replaceChildren();

  const de =
    window.location.pathname.startsWith("/de/");

  const lang = de ? "de" : "en";

  const t = (en: string, german: string) =>
    de ? german : en;

  const value = (id: string) =>
    (
      document.getElementById(id) as
        HTMLInputElement |
        HTMLSelectElement |
        HTMLTextAreaElement |
        null
    )?.value.trim() || "";

  const quotation = getCheckoutQuotation();

  const selection = quotation.selection;
  const result = quotation.result;

  function section(title: string) {

    const element = document.createElement("section");

    element.className = "checkout-review-section";

    const heading = document.createElement("h3");

    heading.textContent = title;

    element.append(heading);
    container!.append(element);

    return element;
  }

  function row(
    parent: HTMLElement,
    label: string,
    content: string,
    total = false
  ) {

    const element = document.createElement("div");

    element.className = total
      ? "checkout-summary-row checkout-summary-total"
      : "checkout-summary-row";

    const left = document.createElement("span");
    const right = document.createElement("strong");

    left.textContent = label;
    right.textContent = content;

    element.append(left, right);
    parent.append(element);
  }

  function notice(message: string) {

    const element = document.createElement("p");

    element.className = "preview-notice";
    element.textContent = message;

    container!.append(element);
  }

  if (!selection || !quotation.canReview) {

    notice(t(
      "Your selection is no longer valid. Please review your booking details.",
      "Deine Auswahl ist nicht mehr gültig. Bitte überprüfe deine Buchungsdaten."
    ));

    return;
  }

  const experience = section(
    t("Your experience", "Dein Erlebnis")
  );

  row(
    experience,
    t("Experience", "Erlebnis"),
    quotation.experienceTitle || selection.tourId
  );

  row(
    experience,
    t("Booking type", "Buchungsart"),
    selection.mode === "private"
      ? t("Private tour", "Private Tour")
      : t("Shared tour", "Gruppentour")
  );

  row(
    experience,
    t("Travel date", "Reisedatum"),
    new Intl.DateTimeFormat(
      de ? "de-DE" : "en-GB",
      {
        dateStyle: "long",
        timeZone: "UTC"
      }
    ).format(
      new Date(selection.date + "T00:00:00Z")
    )
  );

  const departure =
    selection.departure === "morning"
      ? t("Morning", "Vormittags")
      : selection.departure === "afternoon"
        ? t("Afternoon", "Nachmittags")
        : selection.departure ||
          t("On request", "Auf Anfrage");

  row(
    experience,
    t("Departure", "Abfahrt"),
    departure
  );

  row(
    experience,
    t("Time zone", "Zeitzone"),
    t("Egypt local time", "Ägyptische Ortszeit")
  );

  row(
    experience,
    t("Adults", "Erwachsene"),
    String(selection.participants.adults)
  );

  row(
    experience,
    t("Children", "Kinder"),
    String(selection.participants.children)
  );

  row(
    experience,
    t("Infants", "Kleinkinder"),
    String(selection.participants.infants)
  );

  const customer = section(
    t("Customer details", "Kontaktdaten")
  );

  row(
    customer,
    t("Name", "Name"),
    value("customer-first-name") + " " +
    value("customer-last-name")
  );

  row(
    customer,
    t("Email", "E-Mail"),
    value("customer-email")
  );

  row(
    customer,
    t("Telephone", "Telefon"),
    value("customer-phone")
  );

  if (value("customer-country")) {

    row(
      customer,
      t("Country", "Land"),
      value("customer-country")
    );
  }

  const accommodation = section(
    t("Hotel pickup", "Hoteltransfer")
  );

  row(
    accommodation,
    t("Hotel", "Hotel"),
    value("pickup-hotel")
  );

  const zone = document.querySelector<HTMLSelectElement>(
    "#pickup-zone"
  );

  row(
    accommodation,
    t("Pickup region", "Abholregion"),
    zone?.selectedOptions[0]?.textContent?.trim() ||
    t("Requires confirmation", "Bestätigung erforderlich")
  );

  row(
    accommodation,
    t("Room number", "Zimmernummer"),
    value("pickup-room") ||
    t("Provide later", "Später angeben")
  );

  if (value("customer-special-requests")) {

    const requests = section(
      t("Special requests", "Besondere Wünsche")
    );

    const paragraph = document.createElement("p");

    paragraph.textContent =
      value("customer-special-requests");

    paragraph.className = "checkout-review-requests";

    requests.append(paragraph);
  }

  const payment = section(
    t("Payment preference", "Zahlungsart")
  );

  const method =
    document.querySelector<HTMLInputElement>(
      'input[name="payment-preference"]:checked'
    )?.value;

  row(
    payment,
    t("Payment method", "Zahlungsmethode"),
    method === "online"
      ? t(
          "Online after approval",
          "Online nach Freigabe"
        )
      : method === "cash"
        ? t(
            "Cash on experience day",
            "Bar am Ausflugstag"
          )
        : t("Not selected", "Nicht ausgewählt")
  );

  const pricing = section(
    t("Price breakdown", "Preisübersicht")
  );

  const money = (amount: number) =>
    formatPrice(amount, "EUR", lang);

  if (
    quotation.status === "priced" &&
    result?.valid &&
    result.breakdown
  ) {

    const b = result.breakdown;

    row(
      pricing,
      t("Experience subtotal", "Tourpreis"),
      money(b.tourSubtotal)
    );

    row(
      pricing,
      t("Hotel pickup", "Hoteltransfer"),
      b.pickupSubtotal === 0
        ? t("Included", "Inklusive")
        : money(b.pickupSubtotal)
    );

    row(
      pricing,
      t("Additional services", "Zusatzleistungen"),
      money(b.extrasSubtotal)
    );

    row(
      pricing,
      t("Discount", "Rabatt"),
      b.discount > 0
        ? "-" + money(b.discount)
        : money(0)
    );

    if (result.taxesIncluded) {

      row(
        pricing,
        t("Mandatory taxes", "Gesetzliche Steuern"),
        t("Included", "Inklusive")
      );
    }

    row(
      pricing,
      t("Estimated total", "Geschätzter Gesamtpreis"),
      money(b.total),
      true
    );

    if (
      result.requestedCurrency !== "EUR" &&
      result.convertedTotal !== null
    ) {

      row(
        pricing,
        t(
          "Estimated converted total",
          "Geschätzter Preis in gewählter Währung"
        ),
        formatPrice(
          result.convertedTotal,
          result.requestedCurrency,
          lang
        )
      );
    }

  } else if (
    import.meta.env.DEV &&
    renderIndicativePricing(
      quotation,
      lang,
      (label, content, total) =>
        row(pricing, label, content, total)
    )
  ) {

    // Indicative pricing rendered above.
    // The quotation remains an inquiry.

  } else {

    row(
      pricing,
      t("Total price", "Gesamtpreis"),
      t(
        "Individual quotation required",
        "Individuelles Angebot erforderlich"
      ),
      true
    );
  }

  row(
    pricing,
    t("Payment due today", "Heute fällig"),
    formatPrice(
      0,
      result?.requestedCurrency || "EUR",
      lang
    )
  );

  notice(t(
    "Your price and availability require manual approval. No payment is due today. This preview has not been submitted.",
    "Preis und Verfügbarkeit müssen manuell bestätigt werden. Heute ist keine Zahlung fällig. Diese Vorschau wurde nicht übermittelt."
  ));
}
