import {
  getIndicativePricing
} from "./checkout-indicative-pricing";

import type {
  CheckoutQuotation
} from "./checkout-quotation";

import {
  formatPrice
} from "./currency";

export function renderIndicativePricing(
  quotation: CheckoutQuotation,
  lang: "en" | "de",
  addRow: (
    label: string,
    value: string,
    strong?: boolean
  ) => void,
  includeTransport = true
): boolean {

  const estimate = getIndicativePricing(
    quotation
  );

  if (!estimate) return false;

  const t = (en: string, de: string) =>
    lang === "de" ? de : en;

  const money = (amount: number) =>
    formatPrice(amount, "EUR", lang);

  if (includeTransport) {
    addRow(
      t("Private transportation", "Privattransfer"),
      money(estimate.transport)
    );
  }

  addRow(
    t("Hotel pickup surcharge", "Transferzuschlag"),
    estimate.pickup === 0
      ? t("Included", "Inklusive")
      : money(estimate.pickup)
  );

  if (estimate.admissionSelected) {

    for (const line of estimate.admissionLines) {

      if (line.quantity === 0) continue;

      const ageLabel = line.maximumAge === 120
        ? `${line.minimumAge}+`
        : `${line.minimumAge}–${line.maximumAge}`;

      addRow(
        `${line.quantity} × ` +
        t("Ages ", "Alter ") +
        ageLabel,

        line.subtotal === 0
          ? t("Free", "Kostenlos")
          : money(line.subtotal)
      );
    }

    addRow(
      t("Entrance tickets", "Eintrittskarten"),
      money(estimate.admission)
    );

  } else {

    addRow(
      t("Entrance tickets", "Eintrittskarten"),
      t("Not included", "Nicht enthalten")
    );
  }

  if (estimate.extras > 0) {

    addRow(
      t("Additional services", "Zusatzleistungen"),
      money(estimate.extras)
    );
  }

  if (estimate.discount > 0) {

    addRow(
      t("Discount", "Rabatt"),
      "-" + money(estimate.discount)
    );
  }

  addRow(
    t("Mandatory taxes", "Gesetzliche Steuern"),
    t("Included", "Inklusive")
  );

  addRow(
    t("Indicative total", "Voraussichtlicher Gesamtpreis"),
    money(estimate.total),
    true
  );

  if (
    estimate.convertedCurrency !== "EUR" &&
    estimate.convertedTotal !== null
  ) {

    addRow(
      t(
        "Estimated converted total",
        "Geschätzter Preis in gewählter Währung"
      ),
      formatPrice(
        estimate.convertedTotal,
        estimate.convertedCurrency,
        lang
      )
    );
  }

  return true;
}
