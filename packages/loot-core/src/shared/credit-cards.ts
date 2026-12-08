// Shared between the server and the app for credit card payment tracking
// (see loot-core/src/server/budget/credit-card-payments.ts).

// The tables whose changes can change credit card payment results. The
// server works out which months to recalculate from these, and the app
// refreshes card summaries when they change.
export const CREDIT_CARD_PAYMENT_TABLES = [
  'transactions',
  'zero_budgets',
  'preferences',
  'accounts',
  'categories',
  'category_mapping',
] as const;

export type CreditCardPaymentTable =
  (typeof CREDIT_CARD_PAYMENT_TABLES)[number];

export function isCreditCardPaymentTable(
  table: string,
): table is CreditCardPaymentTable {
  return CREDIT_CARD_PAYMENT_TABLES.some(name => name === table);
}

// The synced preferences linking credit cards to payment categories all
// start with this, followed by the account id.
export const CREDIT_CARD_LINK_PREF_PREFIX = 'credit-card-category-';
const UNTRACKED_PREFIX = 'untracked:';

// The synced preference linking a credit card account to its payment
// category.
export function creditCardLinkPref(accountId: string) {
  return `${CREDIT_CARD_LINK_PREF_PREFIX}${accountId}` as const;
}

export function accountIdFromCreditCardLinkPref(prefId: string): string | null {
  return prefId.startsWith(CREDIT_CARD_LINK_PREF_PREFIX)
    ? prefId.slice(CREDIT_CARD_LINK_PREF_PREFIX.length)
    : null;
}

export function isCreditCardLinkPref(prefId: string) {
  return accountIdFromCreditCardLinkPref(prefId) !== null;
}

// A card's payment category, and whether the card is tracked. The link is
// kept after tracking stops, so tracking the card again reuses its category.
export type CreditCardLink = { categoryId: string; isTracked: boolean };

export function parseCreditCardLink(
  value: string | null | undefined,
): CreditCardLink | null {
  if (!value) {
    return null;
  }
  return value.startsWith(UNTRACKED_PREFIX)
    ? { categoryId: value.slice(UNTRACKED_PREFIX.length), isTracked: false }
    : { categoryId: value, isTracked: true };
}

export function formatCreditCardLink({
  categoryId,
  isTracked,
}: CreditCardLink): string {
  return isTracked ? categoryId : `${UNTRACKED_PREFIX}${categoryId}`;
}

// The spreadsheet cell, one per budget month, holding every payment
// category's status as JSON.
export const CREDIT_CARD_PAYMENT_STATUS_CELL = 'credit-card-payment-status';

// A month's state of one card's payment category.
export type CreditCardPaymentStatus = {
  accountId: string;
  // What is owed on the card at the end of the month.
  owed: number;
  // How much more needs to be set aside to pay off the card.
  underfunded: number;
};

// Per payment category id. Stored as JSON in each month's
// CREDIT_CARD_PAYMENT_STATUS_CELL.
export type CreditCardPaymentStatuses = Record<string, CreditCardPaymentStatus>;

export function serializePaymentStatuses(
  statuses: CreditCardPaymentStatuses,
): string {
  return JSON.stringify(statuses);
}

function isPaymentStatus(value: unknown): value is CreditCardPaymentStatus {
  return (
    typeof value === 'object' &&
    value !== null &&
    'accountId' in value &&
    typeof value.accountId === 'string' &&
    'owed' in value &&
    typeof value.owed === 'number' &&
    'underfunded' in value &&
    typeof value.underfunded === 'number'
  );
}

// Reads a CREDIT_CARD_PAYMENT_STATUS_CELL value, keeping only well-formed
// entries.
export function parsePaymentStatuses(
  value: string | null | undefined,
): CreditCardPaymentStatuses {
  if (!value) {
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return {};
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(parsed).filter(([, status]) => isPaymentStatus(status)),
  );
}
