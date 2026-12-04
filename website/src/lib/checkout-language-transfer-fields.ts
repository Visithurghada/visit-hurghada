import {
  CHECKOUT_TRANSFER_FIELDS,
  type CheckoutTransferValues
} from './checkout-language-transfer.ts';

type TransferControl =
  HTMLInputElement |
  HTMLSelectElement |
  HTMLTextAreaElement;

export interface CheckoutFieldRestoreResult {
  restored: string[];
  unavailable: string[];
  complete: boolean;
}

function isTextControl(
  element: Element | null
): element is TransferControl {
  if (
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
  ) {
    return true;
  }

  return element instanceof HTMLInputElement &&
    [
      'text',
      'email',
      'tel',
      'search',
      'number'
    ].includes(element.type);
}

function isEnabled(element: HTMLElement): boolean {
  return !element.matches(':disabled');
}

function getField(
  root: Document,
  id: string
): TransferControl | null {
  const element = root.getElementById(id);

  return isTextControl(element) &&
    isEnabled(element)
    ? element
    : null;
}

function getPaymentControls(
  root: Document
): HTMLInputElement[] {
  return Array.from(
    root.querySelectorAll<HTMLInputElement>(
      'input[type="radio"][name="payment-preference"]'
    )
  ).filter(isEnabled);
}

function getAgeSection(
  root: Document,
  development: boolean
): HTMLElement | null {
  if (development !== true) return null;

  const section = root.getElementById(
    'checkout-participant-ages'
  );

  return section &&
    !section.closest('[hidden]')
    ? section
    : null;
}

function getAgeControls(
  section: HTMLElement | null
): HTMLInputElement[] {
  if (!section) return [];

  return Array.from(
    section.querySelectorAll<HTMLInputElement>(
      'input[type="number"][data-participant-age]'
    )
  );
}

function getAdmissionControl(
  section: HTMLElement | null
): HTMLInputElement | null {
  const element = section?.querySelector(
    '#age-admission-selected'
  );

  return element instanceof HTMLInputElement &&
    element.type === 'checkbox' &&
    isEnabled(element) &&
    !element.closest('[hidden]')
    ? element
    : null;
}

export function captureCheckoutTransferFields(
  root: Document,
  development = false
): CheckoutTransferValues {
  const fields: CheckoutTransferValues['fields'] = {};

  for (const id of CHECKOUT_TRANSFER_FIELDS) {
    const element = getField(root, id);

    if (element) {
      fields[id] = element.value;
    }
  }

  const payment = getPaymentControls(root)
    .find(element => element.checked)?.value;

  const section = getAgeSection(
    root,
    development
  );

  const ages = getAgeControls(section);

  return {
    fields,
    paymentPreference:
      payment === 'online' || payment === 'cash'
        ? payment
        : null,

    participantAges: ages.map(
      element => element.value
    ),

    admissionSelected:
      getAdmissionControl(section)?.checked === true
  };
}

export function restoreCheckoutTransferFields(
  root: Document,
  values: CheckoutTransferValues,
  development = false
): CheckoutFieldRestoreResult {
  const restored: string[] = [];
  const unavailable: string[] = [];

  for (const id of CHECKOUT_TRANSFER_FIELDS) {
    if (!Object.hasOwn(values.fields, id)) {
      continue;
    }

    const value = values.fields[id];

    if (typeof value !== 'string') {
      unavailable.push(id);
      continue;
    }

    const element = getField(root, id);

    if (!element) {
      unavailable.push(id);
      continue;
    }

    if (element instanceof HTMLSelectElement) {
      const option = Array.from(element.options)
        .find(option =>
          option.value === value &&
          !option.disabled &&
          !option.closest('optgroup[disabled]')
        );

      if (!option) {
        unavailable.push(id);
        continue;
      }
    }

    const previous = element.value;

    element.value = value;

    if (element.value === value) {
      restored.push(id);
    } else {
      element.value = previous;
      unavailable.push(id);
    }
  }

  if (values.paymentPreference !== null) {
    const payment = getPaymentControls(root)
      .find(element =>
        element.value === values.paymentPreference
      );

    if (payment) {
      payment.checked = true;
      restored.push('payment-preference');
    } else {
      unavailable.push('payment-preference');
    }
  }

  const section = getAgeSection(
    root,
    development
  );

  const ages = getAgeControls(section);

  if (values.participantAges.length > 0) {
    if (
      ages.length !== values.participantAges.length ||
      ages.some(element => !isEnabled(element))
    ) {
      unavailable.push('participant-ages');
    } else {
      const previous = ages.map(
        element => element.value
      );

      ages.forEach((element, index) => {
        element.value =
          values.participantAges[index];
      });

      const matches = ages.every(
        (element, index) =>
          element.value ===
          values.participantAges[index]
      );

      if (matches) {
        restored.push('participant-ages');
      } else {
        ages.forEach((element, index) => {
          element.value = previous[index];
        });

        unavailable.push('participant-ages');
      }
    }
  }

  const admission = getAdmissionControl(section);

  if (admission) {
    admission.checked = values.admissionSelected;
    restored.push('age-admission-selected');
  } else if (values.admissionSelected) {
    unavailable.push('age-admission-selected');
  }

  return {
    restored,
    unavailable,
    complete: unavailable.length === 0
  };
}
