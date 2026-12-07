import * as db from '#server/db';
import * as sheet from '#server/sheet';
import { resolveName } from '#server/spreadsheet/util';
import * as monthUtils from '#shared/months';

// YNAB-style credit card payment tracking for envelope budgets.
//
// Each tracked credit card gets a payment envelope:
// - Spending on the card from a category that has money available moves that
//   money into the envelope, so it is set aside to pay the card.
// - Spending more than a category has available is credit overspending. It
//   is not moved; it shows up as the card being underfunded. Unlike cash
//   overspending it does not come out of next month's To Budget, because it
//   is debt on the card rather than money that left your accounts.
// - Paying the card (a transfer from an on-budget account) spends from the
//   envelope. Paying more than the envelope holds is overspending: it comes
//   out of next month's To Budget and the envelope starts the next month at
//   zero, like any other category without rollover.
// - Debt recorded on the card in an income category (such as a starting
//   balance owed) already came out of To Budget, so it moves into the
//   envelope as well. This keeps paying off old debt from being charged
//   twice. Money coming in on the card in an income category, such as
//   cashback, goes to To Budget as usual and leaves the envelope alone.
//
// When a category is overspent with both cash and credit, the overspending
// is counted against the cash spending first, matching YNAB.
//
// The To Budget adjustments live in each month's static
// `credit-card-overspent-adjustment` cell, which `last-month-overspent` in
// the following month reads (see envelope.ts).

export const CREDIT_CARD_PREF_PREFIX = 'credit-card-';
export const OVERSPENT_ADJUSTMENT_CELL = 'credit-card-overspent-adjustment';

const FEATURE_FLAG_PREF = 'flags.creditCardPayments';

export type CategoryMonthActivity = {
  // Budgeted this month plus what carried over from last month, before any
  // of this month's spending.
  available: number;
  // Net activity from accounts that are not tracked credit cards.
  cash: number;
  // Net activity per tracked credit card account.
  cards: Record<string, number>;
  // Whether the category rolls overspending over to next month instead of
  // taking it out of To Budget.
  carryover?: boolean;
};

export type CreditCardMonthInput = {
  month: string;
  categories: CategoryMonthActivity[];
  // Per card, money transferred into the card from on-budget accounts.
  // Positive means the card was paid.
  payments: Record<string, number>;
  // Per card, debt recorded in income categories, such as a starting
  // balance owed. Negative.
  income?: Record<string, number>;
};

export type CreditCardMonthResult = {
  month: string;
  // Money moved into the payment envelope from funded spending. Negative
  // when refunds on the card moved money back out.
  funded: number;
  // Credit spending that had no money available to cover it.
  unfunded: number;
  payments: number;
  // Payment envelope balance at the end of the month. Negative when more was
  // paid than the envelope held.
  available: number;
};

export type CreditCardPaymentResult = {
  available: number;
  months: CreditCardMonthResult[];
};

export type CreditCardComputation = {
  cards: Record<string, CreditCardPaymentResult>;
  // Per month, the amount to add to the next month's `last-month-overspent`.
  // Positive gives back credit overspending; negative charges payments that
  // overdrew an envelope.
  adjustments: Record<string, number>;
};

// Splits a category's activity into money moved to each card's payment
// envelope and unfunded (overspent) credit spending per card.
export function splitCategoryActivity({
  available,
  cash,
  cards,
}: CategoryMonthActivity): {
  funded: Record<string, number>;
  unfunded: Record<string, number>;
} {
  const funded: Record<string, number> = {};
  const unfunded: Record<string, number> = {};
  const cardIds = Object.keys(cards);

  let creditSpending = 0;
  let creditTotal = 0;
  for (const id of cardIds) {
    creditTotal += cards[id];
    if (cards[id] < 0) {
      creditSpending += -cards[id];
    }
  }

  const overspent = Math.max(0, -(available + cash + creditTotal));
  const cashOverspent = Math.min(overspent, Math.max(0, -cash));
  // Overspending that remains after the cash spending has absorbed its share
  // belongs to the credit spending, capped by how much was spent on credit.
  const creditOverspent = Math.min(overspent - cashOverspent, creditSpending);

  // Share the credit overspending between cards in proportion to what each
  // spent, giving any rounding remainder to the last spending card.
  let unassignedOverspent = creditOverspent;
  const spendingCards = cardIds.filter(id => cards[id] < 0);
  spendingCards.forEach((id, index) => {
    const spent = -cards[id];
    const share =
      index === spendingCards.length - 1
        ? unassignedOverspent
        : Math.round((creditOverspent * spent) / creditSpending);
    unassignedOverspent -= share;
    unfunded[id] = share;
    funded[id] = spent - share;
  });

  // Refunds (net inflows) on a card move money back out of its envelope.
  for (const id of cardIds) {
    if (cards[id] >= 0) {
      funded[id] = -cards[id];
      unfunded[id] = 0;
    }
  }

  return { funded, unfunded };
}

export function computeCreditCardPayments(
  cardIds: string[],
  months: CreditCardMonthInput[],
  // Envelope balances at the end of the month before the first one.
  startEnvelopes: Record<string, number> = {},
): CreditCardComputation & {
  // Envelope balances at the end of each month, in order.
  envelopes: Array<Record<string, number>>;
} {
  const cards: Record<string, CreditCardPaymentResult> = {};
  for (const id of cardIds) {
    cards[id] = { available: startEnvelopes[id] ?? 0, months: [] };
  }
  const adjustments: Record<string, number> = {};
  const envelopes: Array<Record<string, number>> = [];

  for (const { month, categories, payments, income = {} } of months) {
    const funded: Record<string, number> = {};
    const unfunded: Record<string, number> = {};
    // Credit overspending that Actual would otherwise take out of next
    // month's To Budget. Categories that roll overspending over keep it.
    let creditOverspentToGiveBack = 0;

    for (const category of categories) {
      const split = splitCategoryActivity(category);
      for (const id of Object.keys(split.funded)) {
        funded[id] = (funded[id] ?? 0) + split.funded[id];
        unfunded[id] = (unfunded[id] ?? 0) + split.unfunded[id];
        if (!category.carryover) {
          creditOverspentToGiveBack += split.unfunded[id];
        }
      }
    }

    let overdrawn = 0;
    const monthEnvelopes: Record<string, number> = {};
    for (const id of cardIds) {
      const result = cards[id];
      const paid = payments[id] ?? 0;
      // An overdrawn envelope was charged to To Budget, so it starts over.
      const start = Math.max(0, result.available);
      result.available = start + (funded[id] ?? 0) - (income[id] ?? 0) - paid;
      overdrawn += Math.max(0, -result.available);
      monthEnvelopes[id] = result.available;
      result.months.push({
        month,
        funded: funded[id] ?? 0,
        unfunded: unfunded[id] ?? 0,
        payments: paid,
        available: result.available,
      });
    }

    envelopes.push(monthEnvelopes);
    adjustments[month] = creditOverspentToGiveBack - overdrawn;
  }

  return { cards, adjustments, envelopes };
}

function getSyncedPref(id: string): string | null {
  const rows = db.runQuery<{ value: string }>(
    'SELECT value FROM preferences WHERE id = ?',
    [id],
    true,
  );
  return rows[0]?.value ?? null;
}

// The open, on-budget accounts tracked as credit cards. Empty unless the
// feature is turned on and the budget uses envelope budgeting.
export function getTrackedCreditCardIds(): string[] {
  if (getSyncedPref(FEATURE_FLAG_PREF) !== 'true') {
    return [];
  }
  if ((sheet.get().meta().budgetType || 'envelope') !== 'envelope') {
    return [];
  }

  const rows = db.runQuery<{ id: string; value: string }>(
    `SELECT id, value FROM preferences WHERE id LIKE ?`,
    [`${CREDIT_CARD_PREF_PREFIX}%`],
    true,
  );
  const ids = rows
    .filter(row => row.value === 'true')
    .map(row => row.id.slice(CREDIT_CARD_PREF_PREFIX.length));
  if (ids.length === 0) {
    return [];
  }

  const accounts = db.runQuery<{ id: string }>(
    `SELECT id FROM accounts
     WHERE tombstone = 0 AND offbudget = 0 AND closed = 0
       AND id IN (${ids.map(() => '?').join(', ')})`,
    ids,
    true,
  );
  return accounts.map(account => account.id);
}

function getCreatedMonths(): string[] {
  const { createdMonths = new Set<string>() } = sheet.get().meta();
  return [...createdMonths].sort();
}

function dbMonth(month: string) {
  return parseInt(month.replace('-', ''));
}

function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

// Category balances at the end of a month, carried into the next one.
type CategoryBalances = {
  leftover: Map<string, number>;
  carryover: Map<string, boolean>;
};

// Builds each month's inputs from the database and the budget's static
// cells, starting from the category balances at the end of the month before
// the first one. Category balances are worked out here from the same data
// the spreadsheet uses, so this never waits on the spreadsheet to finish
// computing.
function loadMonthInputs(
  cardIds: string[],
  months: string[],
  start: CategoryBalances,
): { inputs: CreditCardMonthInput[]; balances: CategoryBalances[] } {
  const cardSet = new Set(cardIds);
  const placeholders = cardIds.map(() => '?').join(', ');
  // In the queries below, `+t.account` keeps SQLite from looking rows up by
  // account, which would read every transaction ever made on the cards.
  // Looking them up by date reads only the months being recalculated.
  const rangeStart = monthUtils.bounds(months[0]).start;
  const rangeEnd = monthUtils.bounds(months[months.length - 1]).end;

  // Must match the filters of the `sum-amount` cells in base.ts.
  const activity = db.runQuery<{
    category: string;
    account: string;
    month: number;
    amount: number;
  }>(
    `SELECT t.category AS category, t.account AS account,
            t.date / 100 AS month, SUM(t.amount) AS amount
       FROM v_transactions_internal_alive t
       LEFT JOIN accounts a ON a.id = t.account
       JOIN categories c ON c.id = t.category
      WHERE t.date >= ? AND t.date <= ?
        AND a.offbudget = 0 AND c.tombstone = 0 AND c.is_income = 0
      GROUP BY t.category, t.account, t.date / 100`,
    [rangeStart, rangeEnd],
    true,
  );

  // Debt recorded on a card in an income category, transaction by
  // transaction so that cashback in the same month doesn't offset it.
  const cardDebt = db.runQuery<{
    account: string;
    month: number;
    amount: number;
  }>(
    `SELECT t.account AS account, t.date / 100 AS month,
            SUM(t.amount) AS amount
       FROM v_transactions_internal_alive t
       JOIN categories c ON c.id = t.category
      WHERE t.date >= ? AND t.date <= ?
        AND c.is_income = 1 AND t.amount < 0
        AND +t.account IN (${placeholders})
      GROUP BY t.account, t.date / 100`,
    [rangeStart, rangeEnd, ...cardIds],
    true,
  );

  // A payment is the card side of a transfer whose other side is an
  // on-budget account that is not itself a tracked card.
  const payments = db.runQuery<{
    account: string;
    month: number;
    amount: number;
  }>(
    `SELECT t.account AS account, t.date / 100 AS month,
            SUM(t.amount) AS amount
       FROM v_transactions_internal_alive t
       JOIN v_transactions_internal_alive other ON other.id = t.transfer_id
       JOIN accounts oa ON oa.id = other.account
      WHERE t.date >= ? AND t.date <= ?
        AND t.is_parent = 0
        AND oa.offbudget = 0
        AND +t.account IN (${placeholders})
        AND other.account NOT IN (${placeholders})
      GROUP BY t.account, t.date / 100`,
    [rangeStart, rangeEnd, ...cardIds, ...cardIds],
    true,
  );

  const categoryIds = getExpenseCategoryIds();

  const activityByMonth = groupByMonth(activity);
  const debtByMonth = groupByMonth(cardDebt);
  const paymentsByMonth = groupByMonth(payments);

  const prevLeftover = new Map(start.leftover);
  const prevCarryover = new Map(start.carryover);
  const spreadsheet = sheet.get();
  const balances: CategoryBalances[] = [];

  const inputs = months.map(month => {
    const key = dbMonth(month);
    const sheetName = monthUtils.sheetForMonth(month);

    const byCategory = new Map<string, CategoryMonthActivity>();
    for (const id of categoryIds) {
      const budgeted = number(
        spreadsheet.getCellValueLoose(sheetName, `budget-${id}`),
      );
      const leftover = prevLeftover.get(id) ?? 0;
      const carriedIn = prevCarryover.get(id)
        ? leftover
        : Math.max(0, leftover);
      byCategory.set(id, {
        available: budgeted + carriedIn,
        cash: 0,
        cards: {},
        carryover: !!spreadsheet.getCellValueLoose(
          sheetName,
          `carryover-${id}`,
        ),
      });
    }

    const income: Record<string, number> = {};
    for (const row of debtByMonth.get(key) ?? []) {
      income[row.account] = row.amount;
    }

    for (const row of activityByMonth.get(key) ?? []) {
      const category = byCategory.get(row.category);
      if (!category) {
        continue;
      }
      if (cardSet.has(row.account)) {
        category.cards[row.account] =
          (category.cards[row.account] ?? 0) + row.amount;
      } else {
        category.cash += row.amount;
      }
    }

    for (const [id, category] of byCategory) {
      let spent = category.cash;
      for (const amount of Object.values(category.cards)) {
        spent += amount;
      }
      prevLeftover.set(id, category.available + spent);
      prevCarryover.set(id, !!category.carryover);
    }
    balances.push({
      leftover: new Map(prevLeftover),
      carryover: new Map(prevCarryover),
    });

    const monthPayments: Record<string, number> = {};
    for (const row of paymentsByMonth.get(key) ?? []) {
      monthPayments[row.account] = row.amount;
    }

    return {
      month,
      categories: [...byCategory.values()],
      payments: monthPayments,
      income,
    };
  });

  return { inputs, balances };
}

function groupByMonth<T extends { month: number }>(rows: T[]) {
  const byMonth = new Map<number, T[]>();
  for (const row of rows) {
    const monthRows = byMonth.get(row.month) ?? [];
    monthRows.push(row);
    byMonth.set(row.month, monthRows);
  }
  return byMonth;
}

function getExpenseCategoryIds(): string[] {
  return db
    .runQuery<{
      id: string;
    }>(
      'SELECT id FROM categories WHERE is_income = 0 AND tombstone = 0 ORDER BY id',
      [],
      true,
    )
    .map(row => row.id);
}

// The results of the last calculation, kept so that a change only
// recalculates its own month and the months after it. Each month depends
// only on the months before it, so the state at the end of the month before
// a change is all that is needed to continue from there.
type Cache = {
  // What the cache was built for. Any difference means starting over.
  key: string;
  cardIds: string[];
  months: string[];
  // Per month, in the same order as `months`.
  balances: CategoryBalances[];
  envelopes: Array<Record<string, number>>;
  results: Array<Record<string, CreditCardMonthResult>>;
  adjustments: number[];
};

let cache: Cache | null = null;
// Whether any month's adjustment cell might hold something other than 0.
let mayHaveAdjustments = true;

function cacheKey(cardIds: string[], months: string[]) {
  return JSON.stringify([cardIds, months, getExpenseCategoryIds()]);
}

// Brings the cache up to date, recalculating from `fromMonth` onwards, or
// every month when `fromMonth` is omitted or the cache can't be reused.
// Returns the months whose results were recalculated.
function refreshCache(fromMonth?: string): string[] {
  const cardIds = getTrackedCreditCardIds();
  const months = getCreatedMonths();
  if (cardIds.length === 0 || months.length === 0) {
    cache = null;
    return months;
  }

  const key = cacheKey(cardIds, months);
  let startIndex = 0;
  if (fromMonth && cache?.key === key) {
    startIndex = months.findIndex(month => month >= fromMonth);
    if (startIndex === -1) {
      // The change is after the last month the budget covers.
      return [];
    }
  }

  const reuse = startIndex > 0 && cache?.key === key;
  const prevBalances: CategoryBalances =
    reuse && cache
      ? cache.balances[startIndex - 1]
      : { leftover: new Map(), carryover: new Map() };
  const prevEnvelopes = reuse && cache ? cache.envelopes[startIndex - 1] : {};

  const monthsToCompute = months.slice(startIndex);
  const { inputs, balances } = loadMonthInputs(
    cardIds,
    monthsToCompute,
    prevBalances,
  );
  const computed = computeCreditCardPayments(cardIds, inputs, prevEnvelopes);

  const results = monthsToCompute.map((_, index) => {
    const byCard: Record<string, CreditCardMonthResult> = {};
    for (const id of cardIds) {
      byCard[id] = computed.cards[id].months[index];
    }
    return byCard;
  });
  const adjustments = monthsToCompute.map(month => computed.adjustments[month]);

  const keep = reuse && cache ? startIndex : 0;
  cache = {
    key,
    cardIds,
    months,
    balances: [...(cache?.balances.slice(0, keep) ?? []), ...balances],
    envelopes: [
      ...(cache?.envelopes.slice(0, keep) ?? []),
      ...computed.envelopes,
    ],
    results: [...(cache?.results.slice(0, keep) ?? []), ...results],
    adjustments: [...(cache?.adjustments.slice(0, keep) ?? []), ...adjustments],
  };
  return monthsToCompute;
}

// Forgets the cached results, so the next update recalculates every month.
export function resetCreditCardCache() {
  cache = null;
  mayHaveAdjustments = true;
}

// Writes the To Budget adjustment of `fromMonth` and every later month into
// the spreadsheet (every month when `fromMonth` is omitted). Months without
// tracked cards get 0, which leaves the budget exactly as it would be
// without this feature.
export function updateCreditCardAdjustments(fromMonth?: string) {
  const spreadsheet = sheet.get();
  if (!spreadsheet) {
    return;
  }

  const months = refreshCache(fromMonth);
  if (!cache) {
    if (!mayHaveAdjustments) {
      return;
    }
    mayHaveAdjustments = false;
  } else {
    mayHaveAdjustments = true;
  }

  const offset = cache ? cache.months.length - months.length : 0;
  const changes: Array<[string, number]> = [];
  months.forEach((month, index) => {
    const name = resolveName(
      monthUtils.sheetForMonth(month),
      OVERSPENT_ADJUSTMENT_CELL,
    );
    if (!spreadsheet.hasCell(name)) {
      return;
    }
    const value = cache ? cache.adjustments[offset + index] : 0;
    if (spreadsheet.getValue(name) !== value) {
      changes.push([name, value]);
    }
  });

  if (changes.length === 0) {
    return;
  }

  sheet.startTransaction();
  try {
    for (const [name, value] of changes) {
      spreadsheet.set(name, value);
    }
  } finally {
    sheet.endTransaction();
  }
}

type ChangedRows = Map<string, Map<string, Record<string, unknown>>>;

// Synced preferences that change which cards are tracked.
function isCreditCardPref(id: string) {
  return (
    id === FEATURE_FLAG_PREF ||
    id === 'budgetType' ||
    id.startsWith(CREDIT_CARD_PREF_PREFIX)
  );
}

function monthOfDbDate(date: unknown): string | null {
  return typeof date === 'number'
    ? monthUtils.monthFromDate(db.fromDateRepr(date))
    : null;
}

function monthOfDbMonth(month: unknown): string | null {
  if (typeof month !== 'number') {
    return null;
  }
  const value = String(month);
  return `${value.slice(0, 4)}-${value.slice(4)}`;
}

// Works out which months a batch of database changes can affect. Returns
// the earliest one, 'all' when every month needs recalculating, or null
// when nothing does.
export function getCreditCardChangeStart(
  oldValues: ChangedRows,
  newValues: ChangedRows,
): string | 'all' | null {
  let earliest: string | null = null;
  const include = (month: string | null) => {
    if (month && (earliest === null || month < earliest)) {
      earliest = month;
    }
  };

  for (const [table, rows] of newValues) {
    const oldRows = oldValues.get(table);
    for (const [id, row] of rows) {
      const old = oldRows?.get(id);
      switch (table) {
        case 'transactions':
          include(monthOfDbDate(old?.date));
          include(monthOfDbDate(row.date));
          break;
        case 'zero_budgets':
          include(monthOfDbMonth(old?.month));
          include(monthOfDbMonth(row.month));
          break;
        case 'preferences':
          if (isCreditCardPref(id)) {
            return 'all';
          }
          break;
        case 'accounts':
          if (
            !old ||
            old.offbudget !== row.offbudget ||
            old.closed !== row.closed ||
            old.tombstone !== row.tombstone
          ) {
            return 'all';
          }
          break;
        case 'categories':
          if (
            !old ||
            old.is_income !== row.is_income ||
            old.tombstone !== row.tombstone
          ) {
            return 'all';
          }
          break;
        case 'category_mapping':
          return 'all';
        default:
      }
    }
  }

  return earliest;
}

export type CreditCardPaymentSummary = {
  accountId: string;
  // Money set aside to pay the card at the end of the current month.
  // Negative when more was paid than was set aside.
  available: number;
  // Amount owed on the card (positive when the card has a balance).
  owed: number;
  // How much more needs to be set aside to pay off the card.
  underfunded: number;
  months: CreditCardMonthResult[];
};

export async function getCreditCardPaymentSummaries(): Promise<
  CreditCardPaymentSummary[]
> {
  const cardIds = getTrackedCreditCardIds();
  if (cardIds.length === 0) {
    return [];
  }
  // Every change keeps the cache up to date, so this normally reuses it.
  if (cache?.key !== cacheKey(cardIds, getCreatedMonths())) {
    updateCreditCardAdjustments();
  }
  const current = cache;
  if (!current) {
    return [];
  }

  const currentMonth = monthUtils.currentMonth();
  const balances = await db.all<{ account: string; balance: number }>(
    `SELECT t.account AS account, SUM(t.amount) AS balance
       FROM v_transactions_internal_alive t
      WHERE t.is_parent = 0
        AND t.account IN (${cardIds.map(() => '?').join(', ')})
      GROUP BY t.account`,
    cardIds,
  );
  const balanceByAccount = new Map(
    balances.map(row => [row.account, row.balance ?? 0]),
  );

  return cardIds.map(accountId => {
    const owed = Math.max(0, -(balanceByAccount.get(accountId) ?? 0));
    const months = current.months
      .map((_, index) => current.results[index][accountId])
      .filter(result => result.month <= currentMonth);
    const available = months[months.length - 1]?.available ?? 0;
    return {
      accountId,
      available,
      owed,
      underfunded: Math.max(0, owed - Math.max(0, available)),
      months,
    };
  });
}
