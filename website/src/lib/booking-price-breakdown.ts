import { convertPrice } from './currency.ts';

export interface PriceBreakdownItem {
  category: 'adults' | 'children' | 'infants';
  count: number;
  unitPrice: number | null;
}

export function buildPriceBreakdown(
  items: PriceBreakdownItem[],
  baseTotal: number,
  requestedCurrency: string
) {
  const toCents = (amount: number) => {
    const cents = Math.round(amount * 100);

    if (
      !Number.isFinite(amount) ||
      amount < 0 ||
      !Number.isSafeInteger(cents) ||
      Math.abs(amount * 100 - cents) > 0.000001
    ) {
      throw new Error('Invalid monetary amount');
    }

    return cents;
  };

  const baseCents = toCents(baseTotal);

  const active = items.filter(item => {
    if (
      !Number.isSafeInteger(item.count) ||
      item.count < 0
    ) {
      throw new Error('Invalid participant count');
    }

    return item.count > 0;
  });

  if (!active.length) {
    throw new Error('No participants');
  }

  const rows = active.map(item => {
    if (item.unitPrice === null) {
      throw new Error('Participant price unavailable');
    }

    const subtotalCents =
      toCents(item.unitPrice) * item.count;

    if (!Number.isSafeInteger(subtotalCents)) {
      throw new Error('Subtotal exceeds calculation limits');
    }

    return {
      category: item.category,
      count: item.count,
      baseUnitPrice: item.unitPrice,
      baseSubtotal: subtotalCents / 100
    };
  });

  const sum = rows.reduce(
    (total, row) => total + toCents(row.baseSubtotal),
    0
  );

  if (sum !== baseCents) {
    throw new Error('Pricing subtotal mismatch');
  }

  const converted = convertPrice(
    baseTotal,
    requestedCurrency
  );

  const totalCents = toCents(converted.amount);

  let allocatedCents = 0;
  let cumulativeBaseCents = 0;

  const convertedRows = rows.map(row => {
    cumulativeBaseCents += toCents(row.baseSubtotal);

    const cumulativeConvertedCents = toCents(
      convertPrice(
        cumulativeBaseCents / 100,
        converted.currency
      ).amount
    );

    const subtotalCents =
      cumulativeConvertedCents - allocatedCents;

    allocatedCents = cumulativeConvertedCents;

    return {
      ...row,
      subtotal: subtotalCents / 100
    };
  });

  if (allocatedCents !== totalCents) {
    throw new Error('Currency reconciliation failed');
  }

  return {
    currency: converted.currency,
    requestedCurrency,
    exchangeRate: converted.exchangeRate,
    fallback: converted.fallback,
    baseCurrency: 'EUR',
    baseTotal,
    total: converted.amount,
    rows: convertedRows,
    priceGuaranteed: false as const,
    exchangeRateLocked: false as const
  };
}
