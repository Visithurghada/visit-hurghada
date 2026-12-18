import checkout from "../data/checkout-config.json";
import { initializeTransferRequest } from "./transfer-request-browser";
import { convertPrice, formatPrice } from "./currency";
import {
  getTransferExtrasCity,
  getReviewedTransferPrice,
  quotePrivateTransfer,
  transferRoutes,
  transferVehicles,
  type TransferPlace,
  type TransferSelection,
  type TransferVehicle
} from "./private-transfers";

export function initializeTransferCheckout() {
  const form = document.querySelector<HTMLFormElement>("[data-transfer-checkout]");
  if (!form) return;
  const showRequest = initializeTransferRequest();
  const contactPreview = document.querySelector<HTMLElement>("[data-transfer-contact-preview]");

  const messages = JSON.parse(form.dataset.messages ?? "{}") as Record<string, string>;
  const select = (name: string) => form.elements.namedItem(name) as HTMLSelectElement;
  const from = select("from");
  const to = select("to");
  const trip = select("trip");
  const vehicle = select("vehicle");
  const returning = form.querySelector<HTMLFieldSetElement>('[data-leg="returning"]')!;
  const extras = form.querySelector<HTMLFieldSetElement>("[data-extras]")!;
  const summary = form.querySelector<HTMLElement>("[data-summary]")!;

  function updateFields() {
    const destinations = new Set(transferRoutes.filter(route => route.from === from.value).map(route => route.to));
    to.disabled = !from.value;
    for (const option of to.options) {
      if (option.value) option.disabled = option.hidden = !destinations.has(option.value as TransferPlace);
    }
    if (!destinations.has(to.value as TransferPlace)) to.value = "";

    const roundTrip = trip.value === "round-trip";
    returning.disabled = returning.hidden = !roundTrip;
    const airport = from.value === "airport" || to.value === "airport";
    for (const label of form!.querySelectorAll<HTMLLabelElement>("[data-flight]")) {
      label.hidden = !airport;
      label.querySelector("input")!.disabled = !airport;
    }

    extras.disabled = extras.hidden = !getTransferExtrasCity(from.value, to.value);
    const limits = transferVehicles[vehicle.value as TransferVehicle];
    for (const name of ["passengers", "suitcases"] as const) {
      const count = select(name);
      count.disabled = !limits;
      for (const option of count.options) {
        if (option.value) option.disabled = option.hidden = !limits || Number(option.value) > limits[name];
      }
      if (!limits || Number(count.value) > limits[name]) count.value = "";
    }
  }

  form.addEventListener("input", () => {
    summary.replaceChildren();
    showRequest?.();
    if (contactPreview) contactPreview.hidden = true;
  });
  form.addEventListener("change", event => {
    if (event.target === from) to.value = "";
    updateFields();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    showRequest?.();
    if (contactPreview) contactPreview.hidden = true;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    const leg = (direction: string) => ({
      dateTime: value(direction + "-date"),
      pickup: value(direction + "-pickup"),
      dropoff: value(direction + "-dropoff"),
      flightNumber: value(direction + "-flight")
    });

    const selection: TransferSelection = {
      from: from.value as TransferPlace,
      to: to.value as TransferPlace,
      trip: trip.value as TransferSelection["trip"],
      vehicle: vehicle.value as TransferVehicle,
      passengers: Number(value("passengers")),
      suitcases: Number(value("suitcases") || NaN),
      outbound: leg("outbound"),
      returning: returning.disabled ? undefined : leg("returning"),
      extras: data.getAll("extras") as TransferSelection["extras"]
    };
    const quote = quotePrivateTransfer(selection);
    summary.replaceChildren();

    function line(content: string) {
      const row = document.createElement("p");
      row.textContent = content;
      summary.append(row);
    }

    if (quote.status === "invalid") {
      line(messages[quote.reason]);
      return;
    }

    line([from.selectedOptions[0].text, to.selectedOptions[0].text].join(selection.returning ? " ↔ " : " → "));
    line(vehicle.selectedOptions[0].text.split(" · ")[0]);
    line(`${messages.passengers} · ${selection.passengers}`);
    line(`${messages.suitcases} · ${selection.suitcases}`);
    for (const extra of extras.querySelectorAll<HTMLInputElement>("input:checked:enabled")) {
      line(extra.labels?.[0]?.textContent?.trim() ?? extra.value);
    }
    for (const journey of [selection.outbound, selection.returning]) {
      if (!journey) continue;
      line([journey.dateTime.replace("T", " "), `${journey.pickup} → ${journey.dropoff}`, journey.flightNumber].filter(Boolean).join(" · "));
    }

    if (quote.status === "unpriced") {
      line(messages[quote.reason]);
      return;
    }

    const currency = value("currency");
    if (!checkout.currency.paymentCurrencies.includes(currency)) {
      line(messages.currency);
      return;
    }
    try {
      const converted = convertPrice(quote.totalCents / 100, currency);
      if (converted.fallback) {
        line(messages.currency);
      } else {
        const lang = document.documentElement.lang;
        line(`${messages.review} · ${formatPrice(converted.amount, converted.currency, lang)}`);
        showRequest?.(selection, getReviewedTransferPrice(quote.totalCents, converted.currency, converted.amount));
        if (contactPreview) contactPreview.hidden = false;
      }
    } catch {
      line(messages.currency);
    }
  });

  updateFields();
  form.querySelector("button")!.disabled = false;
}
