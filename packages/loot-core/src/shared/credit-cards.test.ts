import { describe, expect, it } from 'vitest';

import {
  formatCreditCardLink,
  parseCreditCardLink,
  parsePaymentStatuses,
  serializePaymentStatuses,
} from './credit-cards';

describe('credit card links', () => {
  it('round-trips tracked and untracked links', () => {
    for (const link of [
      { categoryId: 'cat', isTracked: true },
      { categoryId: 'cat', isTracked: false },
    ]) {
      expect(parseCreditCardLink(formatCreditCardLink(link))).toEqual(link);
    }
    expect(parseCreditCardLink('')).toBeNull();
    expect(parseCreditCardLink(undefined)).toBeNull();
  });
});

describe('parsePaymentStatuses', () => {
  it('reads what the server writes', () => {
    const statuses = {
      cat: { accountId: 'visa', owed: 500, underfunded: 200 },
    };
    expect(parsePaymentStatuses(serializePaymentStatuses(statuses))).toEqual(
      statuses,
    );
  });

  it('ignores empty, invalid and malformed values', () => {
    expect(parsePaymentStatuses('')).toEqual({});
    expect(parsePaymentStatuses('not json')).toEqual({});
    expect(parsePaymentStatuses('[1]')).toEqual({});
    expect(
      parsePaymentStatuses(
        JSON.stringify({
          good: { accountId: 'visa', owed: 1, underfunded: 0 },
          bad: { accountId: 'visa', owed: '1' },
        }),
      ),
    ).toEqual({ good: { accountId: 'visa', owed: 1, underfunded: 0 } });
  });
});
