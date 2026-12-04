import type {
  ExperienceStartingPrice
} from './booking-starting-price.ts';

import {
  getSelectedCurrency
} from './currency.ts';

import {
  getStartingPricePresentation
} from './booking-price-presentation.ts';

export function updateBookingStartingPrice(
  widget: HTMLElement
): void {

  const root = widget.querySelector<HTMLElement>(
    '[data-starting-price]'
  );

  if (!root) return;

  try {

    const pricing: ExperienceStartingPrice =
      JSON.parse(root.dataset.pricing ?? '');

    if (
      !pricing ||
      pricing.status !== 'priced' ||
      !Array.isArray(pricing.modes)
    ) {
      throw new Error('Invalid pricing presentation');
    }

    const mode = widget.querySelector<HTMLSelectElement>(
      '[data-mode]'
    )?.value;

    const selected = pricing.modes.find(
      item => item && item.mode === mode
    );

    if (!selected) {
      root.hidden = true;
      return;
    }

    const language =
      widget.dataset.lang === 'de' ? 'de' : 'en';

    const currency = getSelectedCurrency();

    const presentation =
      getStartingPricePresentation(
        selected,
        language,
        currency
      );

    const setText = (
      selector: string,
      value: string
    ) => {

      const element =
        root.querySelector<HTMLElement>(selector);

      if (element) {
        element.textContent = value;
      }
    };

    setText(
      '[data-starting-amount]',
      presentation.amount
    );

    setText(
      '[data-starting-condition]',
      presentation.condition
    );

    setText(
      '[data-starting-minimum]',
      presentation.minimum
    );

    const solo = root.querySelector<HTMLElement>(
      '[data-starting-solo]'
    );

    if (solo) {
      solo.hidden = presentation.solo === null;
      solo.textContent = presentation.solo ?? '';
    }

    const note = root.querySelector<HTMLElement>(
      '[data-starting-currency-note]'
    );

    if (note) {
      note.hidden = presentation.currencyNote === null;
      note.textContent =
        presentation.currencyNote ?? '';
    }

    root.hidden = false;

  } catch {

    root.hidden = true;
  }
}
