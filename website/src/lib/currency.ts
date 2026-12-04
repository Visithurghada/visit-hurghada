import settings from '../data/platform-settings.json' with { type: 'json' };

export function getSupportedCurrencies() {
  return settings.currency.supported.filter(
    currency => currency.enabled
  );
}

export function getExchangeRate(code: string): number | null {
  const currency = getSupportedCurrencies().find(
    item => item.code === code
  );

  if (!currency) return null;

  if (code === settings.currency.base) return 1;

  const overrides = settings.currency.manualOverrides as
    Record<string, number>;

  const rate = overrides[code] ?? currency.exchangeRate;

  if (
    typeof rate !== 'number' ||
    !Number.isFinite(rate) ||
    rate <= 0
  ) {
    return null;
  }

  return rate;
}

export function convertPrice(
  amount: number,
  requestedCurrency: string
) {
  const baseCents = Math.round(amount * 100);

  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    !Number.isSafeInteger(baseCents)
  ) {
    throw new Error('Invalid price');
  }

  const rate = getExchangeRate(requestedCurrency);

  if (rate === null) {
    return {
      amount,
      currency: settings.currency.base,
      exchangeRate: 1,
      fallback: true
    };
  }

  const convertedCents = Math.round(
    amount * rate * 100
  );

  if (
    !Number.isSafeInteger(convertedCents) ||
    convertedCents < 0
  ) {
    throw new Error('Currency conversion exceeds safe limits');
  }

  return {
    amount: convertedCents / 100,
    currency: requestedCurrency,
    exchangeRate: rate,
    fallback: false
  };
}

export function formatPrice(
  amount: number,
  currency: string,
  lang: string = 'en'
) {
  return new Intl.NumberFormat(
    lang === 'de' ? 'de-DE' : 'en-IE',
    {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }
  ).format(amount);
}

export function getSelectedCurrency(): string {

  const fallback = settings.currency.default;

  if (typeof document === "undefined") {
    return fallback;
  }

  const selected =
    document.documentElement.dataset.currency;

  if (
    selected &&
    getSupportedCurrencies().some(
      currency => currency.code === selected
    )
  ) {
    return selected;
  }

  return fallback;
}
