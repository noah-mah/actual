import * as db from '#server/db';
import * as sheet from '#server/sheet';
import type { Spreadsheet } from '#server/spreadsheet/spreadsheet';
import { resolveName, unresolveName } from '#server/spreadsheet/util';
import { batchMessages } from '#server/sync';
import {
  accountIdFromCreditCardLinkPref,
  CREDIT_CARD_LINK_PREF_PREFIX,
  CREDIT_CARD_PAYMENT_STATUS_CELL,
  CREDIT_CARD_PAYMENT_TABLES,
  creditCardLinkPref,
  formatCreditCardLink,
  isCreditCardLinkPref,
  parseCreditCardLink,
  serializePaymentStatuses,
} from '#shared/credit-cards';
import type {
  CreditCardLink,
  CreditCardPaymentStatuses,
} from '#shared/credit-cards';
import * as monthUtils from '#shared/months';

import { number } from './util';

// YNAB-style credit card payment tracking for envelope budgets.
//
// Each tracked credit card is linked to a payment category (in a "Credit
// Card Payments" group), which works like YNAB's:
// - Spending on the card from a category that has money available moves that
//   money into the payment category, so it is set aside to pay the card.
// - Paying the card (a transfer from an on-budget account) spends from the
//   payment category.
// - You can budget money into the payment category, for example to pay down
//   debt you already had.
// - Spending more than a category has available is credit overspending. It
//   is not moved and does not come out of next month's To Budget: it is debt
//   on the card, so the payment category shows it as underfunded.
// - A card's starting balance doesn't come out of To Budget either. It shows
//   as underfunded until money is budgeted to pay it.
// - Paying more than the payment category holds is overspending like in any
//   other category: it comes out of next month's To Budget.
//
// When a category is overspent with both cash and credit, the overspending
// is counted against the cash spending first, matching YNAB.
//
// How this fits into the spreadsheet (the budget calls only onBudgetBuilt,
// from budget creation in base.ts and from resetting the budget cache in
// budgetfiles/app.ts, and onRowsChanged, from base.ts):
// - Each category's `sum-amount` adds its activity cell (see
//   creditCardActivityCell): funded spending minus payments for a payment
//   category, so its balance and overspending follow the usual rules, and
//   tracked cards' starting balances for an income category, which cancels
//   them out of To Budget.
// - Each month's static `credit-card-overspent-adjustment` cell gives credit
//   overspending back to the following month's `last-month-overspent`
//   (see envelope.ts).
// - Each month's `credit-card-payment-status` cell holds, per payment
//   category, what is owed on the card and how much is underfunded, for the
//   budget table to show.

export const OVERSPENT_ADJUSTMENT_CELL = 'credit-card-overspent-adjustment';

const FEATURE_FLAG_PREF = 'flags.creditCardPayments';

export type TrackedCard = { accountId: string; categoryId: string };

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

export type PaymentCategoryMonth = {
  budgeted: number;
  // Transactions categorized to the payment category itself.
  activity: number;
  carryover: boolean;
};

export type CreditCardMonthInput = {
  month: string;
  categories: CategoryMonthActivity[];
  // Per card, money transferred into the card from on-budget accounts.
  // Positive means the card was paid.
  payments: Record<string, number>;
  // Per card, its payment category this month.
  paymentCategories?: Record<string, PaymentCategoryMonth>;
  // Per card, the change in the card's balance this month.
  balanceChanges?: Record<string, number>;
};

// What carries from one month into the next, per card.
export type CardState = {
  // The payment category's balance.
  available: number;
  carryover: boolean;
  // The card's account balance (negative when money is owed).
  balance: number;
};

export type CreditCardMonthResult = {
  month: string;
  // Money moved into the payment category from funded spending. Negative
  // when refunds on the card moved money back out.
  funded: number;
  // Credit spending that had no money available to cover it.
  unfunded: number;
  payments: number;
  budgeted: number;
  // The payment category's "Spent": funded spending minus payments, plus
  // anything categorized to it directly.
  activity: number;
  // The payment category's balance at the end of the month. Negative when
  // more was paid than it held.
  available: number;
  // What is owed on the card at the end of the month.
  owed: number;
  // How much more needs to be set aside to pay off the card.
  underfunded: number;
};

export type CreditCardComputation = {
  cards: Record<string, { months: CreditCardMonthResult[] }>;
  // Per month, the credit overspending to give back to the next month's
  // `last-month-overspent`.
  adjustments: Record<string, number>;
  // Per month, in order, each card's state at the end of the month.
  states: Array<Record<string, CardState>>;
};

// Splits a category's activity into money moved to each card's payment
// category and unfunded (overspent) credit spending per card.
export function splitCategoryActivity({
  available,
  cash,
  cards,
  carryover,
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
  // A category that rolls overspending over keeps it, to be covered in that
  // category later, so all of its card spending counts as set aside.
  const creditOverspent = carryover
    ? 0
    : Math.min(overspent - cashOverspent, creditSpending);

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

  // Refunds (net inflows) on a card move money back out of its payment
  // category.
  for (const id of cardIds) {
    if (cards[id] >= 0) {
      funded[id] = -cards[id];
      unfunded[id] = 0;
    }
  }

  return { funded, unfunded };
}

const EMPTY_PAYMENT_CATEGORY: PaymentCategoryMonth = {
  budgeted: 0,
  activity: 0,
  carryover: false,
};

export function computeCreditCardPayments(
  cardIds: string[],
  months: CreditCardMonthInput[],
  // Each card's state at the end of the month before the first one.
  startStates: Record<string, CardState> = {},
): CreditCardComputation {
  const cards: CreditCardComputation['cards'] = {};
  const prev: Record<string, CardState> = {};
  for (const id of cardIds) {
    cards[id] = { months: [] };
    prev[id] = startStates[id] ?? {
      available: 0,
      carryover: false,
      balance: 0,
    };
  }
  const adjustments: Record<string, number> = {};
  const states: CreditCardComputation['states'] = [];

  for (const {
    month,
    categories,
    payments,
    paymentCategories = {},
    balanceChanges = {},
  } of months) {
    const funded: Record<string, number> = {};
    const unfunded: Record<string, number> = {};
    // Credit overspending that Actual would otherwise take out of next
    // month's To Budget. (Categories that roll overspending over have none.)
    let creditOverspentToGiveBack = 0;

    for (const category of categories) {
      const split = splitCategoryActivity(category);
      for (const id of Object.keys(split.funded)) {
        funded[id] = (funded[id] ?? 0) + split.funded[id];
        unfunded[id] = (unfunded[id] ?? 0) + split.unfunded[id];
        creditOverspentToGiveBack += split.unfunded[id];
      }
    }

    const monthStates: Record<string, CardState> = {};
    for (const id of cardIds) {
      const before = prev[id];
      const paymentCategory = paymentCategories[id] ?? EMPTY_PAYMENT_CATEGORY;
      const paid = payments[id] ?? 0;
      // The same rollover rules as any other category.
      const carriedIn = before.carryover
        ? before.available
        : Math.max(0, before.available);
      const activity = (funded[id] ?? 0) - paid + paymentCategory.activity;
      const available = paymentCategory.budgeted + carriedIn + activity;
      const balance = before.balance + (balanceChanges[id] ?? 0);
      const owed = Math.max(0, -balance);

      const state = {
        available,
        carryover: paymentCategory.carryover,
        balance,
      };
      monthStates[id] = state;
      prev[id] = state;
      cards[id].months.push({
        month,
        funded: funded[id] ?? 0,
        unfunded: unfunded[id] ?? 0,
        payments: paid,
        budgeted: paymentCategory.budgeted,
        activity,
        available,
        owed,
        underfunded: Math.max(0, owed - Math.max(0, available)),
      });
    }

    states.push(monthStates);
    adjustments[month] = creditOverspentToGiveBack;
  }

  return { cards, adjustments, states };
}

function getSyncedPref(id: string): string | null {
  const rows = db.runQuery<{ value: string }>(
    'SELECT value FROM preferences WHERE id = ?',
    [id],
    true,
  );
  return rows[0]?.value ?? null;
}

export function isCreditCardTrackingEnabled() {
  return (
    getSyncedPref(FEATURE_FLAG_PREF) === 'true' &&
    (sheet.get()?.meta().budgetType || 'envelope') === 'envelope'
  );
}

// Every card's link to its payment category, tracked or not.
function getCreditCardLinks(): Array<{ accountId: string } & CreditCardLink> {
  return db
    .runQuery<{ id: string; value: string }>(
      `SELECT id, value FROM preferences WHERE id LIKE ?`,
      [`${CREDIT_CARD_LINK_PREF_PREFIX}%`],
      true,
    )
    .flatMap(row => {
      const accountId = accountIdFromCreditCardLinkPref(row.id);
      const link = parseCreditCardLink(row.value);
      return accountId && link ? [{ accountId, ...link }] : [];
    });
}

// The on-budget accounts tracked as credit cards, with their payment
// categories. Empty unless the feature is turned on and the budget uses
// envelope budgeting.
export function getTrackedCards(): TrackedCard[] {
  if (!isCreditCardTrackingEnabled()) {
    return [];
  }

  const links = getCreditCardLinks()
    .filter(link => link.isTracked)
    .map(({ accountId, categoryId }) => ({ accountId, categoryId }));
  if (links.length === 0) {
    return [];
  }

  // Both the account and its payment category have to still be there.
  const liveAccounts = new Set(
    db
      .runQuery<{ id: string }>(
        `SELECT id FROM accounts
         WHERE tombstone = 0 AND offbudget = 0`,
        [],
        true,
      )
      .map(row => row.id),
  );
  const liveCategories = new Set(
    db
      .runQuery<{ id: string }>(
        'SELECT id FROM categories WHERE tombstone = 0 AND is_income = 0',
        [],
        true,
      )
      .map(row => row.id),
  );
  return links
    .filter(
      link =>
        liveAccounts.has(link.accountId) && liveCategories.has(link.categoryId),
    )
    .sort((a, b) => a.accountId.localeCompare(b.accountId));
}

function getCreatedMonths(): string[] {
  const { createdMonths = new Set<string>() } = sheet.get().meta();
  return [...createdMonths].sort();
}

function dbMonth(month: string) {
  return parseInt(month.replace('-', ''));
}

// Category balances at the end of a month, carried into the next one.
type CategoryBalances = {
  leftover: Map<string, number>;
  carryover: Map<string, boolean>;
};

// Builds each month's inputs from the database and the budget's static
// cells, starting from the state at the end of the month before the first
// one. Category balances are worked out here from the same data the
// spreadsheet uses, so this never waits on the spreadsheet to finish
// computing.
function loadMonthInputs(
  trackedCards: TrackedCard[],
  months: string[],
  start: { balances: CategoryBalances; cardBalances: Record<string, number> },
): {
  inputs: CreditCardMonthInput[];
  balances: CategoryBalances[];
  startBalances: Record<string, number>;
  // Per month, in order: starting debt on the cards per income category, as
  // a positive amount.
  startingDebt: Array<Record<string, number>>;
} {
  const cardIds = trackedCards.map(card => card.accountId);
  const cardSet = new Set(cardIds);
  const cardByCategory = new Map(
    trackedCards.map(card => [card.categoryId, card.accountId]),
  );
  const placeholders = cardIds.map(() => '?').join(', ');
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

  // In the queries below, `+t.account` keeps SQLite from looking rows up by
  // account, which would read every transaction ever made on the cards.
  // Looking them up by date reads only the months being recalculated.

  // A payment is money moved into the card from an on-budget account that
  // is not itself a tracked card. Money moved out of the card (a cash
  // advance) isn't a payment: it is new debt, so like YNAB it leaves the
  // payment category alone and shows up as underfunded.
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
        AND t.is_parent = 0 AND t.amount > 0
        AND oa.offbudget = 0
        AND +t.account IN (${placeholders})
        AND other.account NOT IN (${placeholders})
      GROUP BY t.account, t.date / 100`,
    [rangeStart, rangeEnd, ...cardIds, ...cardIds],
    true,
  );

  const balanceChanges = db.runQuery<{
    account: string;
    month: number;
    amount: number;
  }>(
    `SELECT t.account AS account, t.date / 100 AS month,
            SUM(t.amount) AS amount
       FROM v_transactions_internal_alive t
      WHERE t.date >= ? AND t.date <= ?
        AND t.is_parent = 0
        AND +t.account IN (${placeholders})
      GROUP BY t.account, t.date / 100`,
    [rangeStart, rangeEnd, ...cardIds],
    true,
  );

  // Starting balances owed on the cards (money owed before the card was
  // added), per income category. Must match the filters of the `sum-amount`
  // cells in base.ts.
  const startingDebtRows = db.runQuery<{
    category: string;
    month: number;
    amount: number;
  }>(
    `SELECT t.category AS category, t.date / 100 AS month,
            SUM(t.amount) AS amount
       FROM v_transactions_internal_alive t
       JOIN categories c ON c.id = t.category
      WHERE t.date >= ? AND t.date <= ?
        AND c.is_income = 1 AND t.starting_balance_flag = 1 AND t.amount < 0
        AND +t.account IN (${placeholders})
      GROUP BY t.category, t.date / 100`,
    [rangeStart, rangeEnd, ...cardIds],
    true,
  );
  const startingDebtByMonth = groupByMonth(startingDebtRows);

  // Recalculating from the first month: count anything before it too.
  const startBalances = { ...start.cardBalances };
  if (months[0] === getCreatedMonths()[0]) {
    const before = db.runQuery<{ account: string; amount: number }>(
      `SELECT t.account AS account, SUM(t.amount) AS amount
         FROM v_transactions_internal_alive t
        WHERE t.date < ? AND t.is_parent = 0
          AND t.account IN (${placeholders})
        GROUP BY t.account`,
      [rangeStart, ...cardIds],
      true,
    );
    for (const row of before) {
      startBalances[row.account] = row.amount;
    }
  }

  const categoryIds = getExpenseCategoryIds();

  const activityByMonth = groupByMonth(activity);
  const paymentsByMonth = groupByMonth(payments);
  const balanceChangesByMonth = groupByMonth(balanceChanges);

  const prevLeftover = new Map(start.balances.leftover);
  const prevCarryover = new Map(start.balances.carryover);
  const spreadsheet = sheet.get();
  const balances: CategoryBalances[] = [];
  const startingDebt: Array<Record<string, number>> = [];

  const inputs = months.map(month => {
    const key = dbMonth(month);
    const sheetName = monthUtils.sheetForMonth(month);

    const byCategory = new Map<string, CategoryMonthActivity>();
    const paymentCategories: Record<string, PaymentCategoryMonth> = {};
    for (const id of categoryIds) {
      const budgeted = number(
        spreadsheet.getCellValueLoose(sheetName, `budget-${id}`),
      );
      const carryover = !!spreadsheet.getCellValueLoose(
        sheetName,
        `carryover-${id}`,
      );
      const card = cardByCategory.get(id);
      if (card) {
        paymentCategories[card] = { budgeted, activity: 0, carryover };
        continue;
      }
      const leftover = prevLeftover.get(id) ?? 0;
      const carriedIn = prevCarryover.get(id)
        ? leftover
        : Math.max(0, leftover);
      byCategory.set(id, {
        available: budgeted + carriedIn,
        cash: 0,
        cards: {},
        carryover,
      });
    }

    for (const row of activityByMonth.get(key) ?? []) {
      const card = cardByCategory.get(row.category);
      if (card) {
        paymentCategories[card].activity += row.amount;
        continue;
      }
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
    const monthBalanceChanges: Record<string, number> = {};
    for (const row of balanceChangesByMonth.get(key) ?? []) {
      monthBalanceChanges[row.account] = row.amount;
    }
    const monthStartingDebt: Record<string, number> = {};
    for (const row of startingDebtByMonth.get(key) ?? []) {
      monthStartingDebt[row.category] = -row.amount;
    }
    startingDebt.push(monthStartingDebt);

    return {
      month,
      categories: [...byCategory.values()],
      payments: monthPayments,
      paymentCategories,
      balanceChanges: monthBalanceChanges,
    };
  });

  return { inputs, balances, startBalances, startingDebt };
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
  trackedCards: TrackedCard[];
  months: string[];
  monthIndex: Map<string, number>;
  // Per month, in the same order as `months`.
  balances: CategoryBalances[];
  states: Array<Record<string, CardState>>;
  results: Array<Record<string, CreditCardMonthResult>>;
  adjustments: number[];
  startingDebt: Array<Record<string, number>>;
};

// What this module keeps for one loaded budget's spreadsheet. A new
// spreadsheet (another budget, or the same one loaded again) starts with
// fresh state, so nothing has to be reset by hand.
type State = {
  cache: Cache | null;
  // Activity cells holding something other than 0, by full cell name, so
  // they can be put back to 0 when no longer needed.
  activityCells: Set<string>;
  // Whether the spreadsheet might still hold status or adjustment values,
  // so that a pass without tracked cards has something to clear.
  mayHoldValues: boolean;
};

const states = new WeakMap<Spreadsheet, State>();

// The cell, per budget month and category, holding what this feature adds to
// the category's `sum-amount`: funded spending minus payments for a payment
// category, and the starting debt on tracked cards for an income category.
// The `sum-amount` cell depends on it only once it holds something (see
// update), so budgets without tracked cards gain no cells.
const ACTIVITY_CELL_PREFIX = 'credit-card-activity-';

export function creditCardActivityCell(categoryId: string) {
  return `${ACTIVITY_CELL_PREFIX}${categoryId}`;
}

// An activity cell's value, with where it lives.
type ActivityCellValue = {
  sheetName: string;
  categoryId: string;
  value: number;
};

function getState(spreadsheet: Spreadsheet): State {
  let state = states.get(spreadsheet);
  if (!state) {
    // Activity cells may come back from the spreadsheet's saved cache.
    const activityCells = new Set<string>();
    for (const [name, node] of spreadsheet.getNodes()) {
      if (
        unresolveName(name).name.startsWith(ACTIVITY_CELL_PREFIX) &&
        number(node.value) !== 0
      ) {
        activityCells.add(name);
      }
    }
    state = { cache: null, activityCells, mayHoldValues: true };
    states.set(spreadsheet, state);
  }
  return state;
}

function cacheKey(trackedCards: TrackedCard[], months: string[]) {
  return JSON.stringify([trackedCards, months, getExpenseCategoryIds()]);
}

// Brings the cache up to date, recalculating from `fromMonth` onwards, or
// every month when `fromMonth` is omitted or the cache can't be reused.
// Returns the months whose results were recalculated.
function refreshCache(state: State, fromMonth?: string): string[] {
  const trackedCards = getTrackedCards();
  const months = getCreatedMonths();
  if (trackedCards.length === 0 || months.length === 0) {
    state.cache = null;
    return months;
  }

  const cache = state.cache;
  const key = cacheKey(trackedCards, months);
  const canReuse = cache?.key === key;
  let startIndex = 0;
  if (fromMonth && canReuse) {
    startIndex = months.findIndex(month => month >= fromMonth);
    if (startIndex === -1) {
      // The change is after the last month the budget covers.
      return [];
    }
  }

  const previous = startIndex > 0 && canReuse ? cache : null;
  const prevStates = previous ? previous.states[startIndex - 1] : {};
  const cardBalances: Record<string, number> = {};
  for (const [id, cardState] of Object.entries(prevStates)) {
    cardBalances[id] = cardState.balance;
  }

  const monthsToCompute = months.slice(startIndex);
  const cardIds = trackedCards.map(card => card.accountId);
  const { inputs, balances, startBalances, startingDebt } = loadMonthInputs(
    trackedCards,
    monthsToCompute,
    {
      balances: previous
        ? previous.balances[startIndex - 1]
        : { leftover: new Map(), carryover: new Map() },
      cardBalances,
    },
  );
  const startStates: Record<string, CardState> = {};
  for (const id of cardIds) {
    startStates[id] = {
      available: prevStates[id]?.available ?? 0,
      carryover: prevStates[id]?.carryover ?? false,
      balance: startBalances[id] ?? 0,
    };
  }
  const computed = computeCreditCardPayments(cardIds, inputs, startStates);

  const results = monthsToCompute.map((_, index) => {
    const byCard: Record<string, CreditCardMonthResult> = {};
    for (const id of cardIds) {
      byCard[id] = computed.cards[id].months[index];
    }
    return byCard;
  });
  const keep = previous ? startIndex : 0;
  state.cache = {
    key,
    trackedCards,
    months,
    monthIndex: new Map(months.map((month, index) => [month, index])),
    balances: [...(previous?.balances.slice(0, keep) ?? []), ...balances],
    states: [...(previous?.states.slice(0, keep) ?? []), ...computed.states],
    results: [...(previous?.results.slice(0, keep) ?? []), ...results],
    adjustments: [
      ...(previous?.adjustments.slice(0, keep) ?? []),
      ...monthsToCompute.map(month => computed.adjustments[month]),
    ],
    startingDebt: [
      ...(previous?.startingDebt.slice(0, keep) ?? []),
      ...startingDebt,
    ],
  };
  return monthsToCompute;
}

function getPaymentStatuses(cache: Cache, index: number): string {
  const status: CreditCardPaymentStatuses = {};
  for (const { accountId, categoryId } of cache.trackedCards) {
    const result = cache.results[index][accountId];
    status[categoryId] = {
      accountId,
      owed: result.owed,
      underfunded: result.underfunded,
    };
  }
  return serializePaymentStatuses(status);
}

// Every activity cell that should hold something in the given months, by
// full cell name.
function getActivityValues(
  cache: Cache | null,
  months: string[],
): Map<string, ActivityCellValue> {
  const values = new Map<string, ActivityCellValue>();
  if (!cache) {
    return values;
  }
  const add = (month: string, categoryId: string, value: number) => {
    if (value === 0) {
      return;
    }
    const sheetName = monthUtils.sheetForMonth(month);
    const name = resolveName(sheetName, creditCardActivityCell(categoryId));
    const total = (values.get(name)?.value ?? 0) + value;
    values.set(name, { sheetName, categoryId, value: total });
  };
  for (const month of months) {
    const index = cache.monthIndex.get(month);
    if (index === undefined) {
      continue;
    }
    for (const { accountId, categoryId } of cache.trackedCards) {
      const result = cache.results[index][accountId];
      add(month, categoryId, result.funded - result.payments);
    }
    for (const [categoryId, amount] of Object.entries(
      cache.startingDebt[index],
    )) {
      add(month, categoryId, amount);
    }
  }
  return values;
}

// Brings the spreadsheet up to date for `fromMonth` and every later month
// (every month when `fromMonth` is omitted). Without tracked cards every
// cell this feature touches goes back to what it would be without it.
// `rewrite` writes every activity cell even when it already holds the right
// value, so the cells depending on it are recalculated: after a rebuild they
// may hold plain sums seeded without it.
function update(
  spreadsheet: Spreadsheet,
  fromMonth: string | undefined,
  { rewrite }: { rewrite: boolean },
): string[] {
  const state = getState(spreadsheet);
  const months = refreshCache(state, fromMonth);
  const cache = state.cache;
  if (!cache) {
    if (!state.mayHoldValues && state.activityCells.size === 0) {
      return [];
    }
    state.mayHoldValues = false;
  } else {
    state.mayHoldValues = true;
  }

  // A cell that doesn't exist yet counts as holding its default, so budgets
  // without tracked cards don't gain cells.
  const setIfChanged = (
    name: string,
    value: number | string,
    defaultValue: number | string,
  ) => {
    const current = spreadsheet.hasCell(name)
      ? spreadsheet.getValue(name)
      : null;
    if ((current ?? defaultValue) !== value) {
      spreadsheet.set(name, value);
    }
  };

  sheet.startTransaction();
  try {
    const sheetNames = new Set<string>();
    for (const month of months) {
      const sheetName = monthUtils.sheetForMonth(month);
      sheetNames.add(sheetName);
      if (!spreadsheet.hasCell(resolveName(sheetName, 'to-budget'))) {
        continue;
      }
      const index = cache?.monthIndex.get(month);
      setIfChanged(
        resolveName(sheetName, OVERSPENT_ADJUSTMENT_CELL),
        cache && index !== undefined ? cache.adjustments[index] : 0,
        0,
      );
      setIfChanged(
        resolveName(sheetName, CREDIT_CARD_PAYMENT_STATUS_CELL),
        cache && index !== undefined ? getPaymentStatuses(cache, index) : '',
        '',
      );
    }

    const activity = getActivityValues(cache, months);
    for (const [name, { sheetName, categoryId, value }] of activity) {
      const sumAmount = `sum-amount-${categoryId}`;
      if (!spreadsheet.hasCell(resolveName(sheetName, sumAmount))) {
        continue;
      }
      if (
        rewrite ||
        spreadsheet.getCellValueLoose(
          sheetName,
          creditCardActivityCell(categoryId),
        ) !== value
      ) {
        spreadsheet.set(name, value);
      }
      // Adding the dependency recalculates the cell when it is new.
      spreadsheet.addDependencies(sheetName, sumAmount, [
        creditCardActivityCell(categoryId),
      ]);
      state.activityCells.add(name);
    }

    // Cells that held something in these months but no longer should.
    for (const name of state.activityCells) {
      const { sheet: sheetName } = unresolveName(name);
      if (sheetName && sheetNames.has(sheetName) && !activity.has(name)) {
        if (spreadsheet.hasCell(name)) {
          spreadsheet.set(name, 0);
        }
        state.activityCells.delete(name);
      }
    }
  } finally {
    sheet.endTransaction();
  }
  return months;
}

// Call after budget months were created or rebuilt: new months, a budget
// loaded or switched to another budget type, or a rebuilt cache. Works out
// every month from scratch and writes every cell this feature owns. Returns
// the months recalculated.
export function onBudgetBuilt(): string[] {
  const spreadsheet = sheet.get();
  if (!spreadsheet) {
    return [];
  }
  // Cells may have been created or deleted since the state was built.
  states.delete(spreadsheet);
  return update(spreadsheet, undefined, { rewrite: true });
}

// Call after database changes were applied, with the old and new rows per
// table. Recalculates from the earliest month the changes can affect.
// Returns the months recalculated.
export function onRowsChanged(
  oldValues: ChangedRows,
  newValues: ChangedRows,
): string[] {
  const spreadsheet = sheet.get();
  const change = getChangeStart(oldValues, newValues);
  if (!spreadsheet || !change) {
    return [];
  }
  return update(spreadsheet, change.fromMonth, { rewrite: false });
}

// The changed rows `triggerBudgetChanges` receives, per table. They come
// straight from the database without types, so values are checked before
// use.
type ChangedRows = Map<string, Map<string, Record<string, unknown>>>;

// Synced preferences that change which cards are tracked.
function isCreditCardPref(id: string) {
  return (
    id === FEATURE_FLAG_PREF || id === 'budgetType' || isCreditCardLinkPref(id)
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

// Works out which months a batch of database changes can affect: from
// `fromMonth` onwards, every month when `fromMonth` is missing, or none when
// it returns null.
function getChangeStart(
  oldValues: ChangedRows,
  newValues: ChangedRows,
): { fromMonth?: string } | null {
  let earliest: string | null = null;
  const include = (month: string | null) => {
    if (month && (earliest === null || month < earliest)) {
      earliest = month;
    }
  };

  for (const [table, rows] of newValues) {
    if (!CREDIT_CARD_PAYMENT_TABLES.includes(table)) {
      continue;
    }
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
            return {};
          }
          break;
        case 'accounts':
          if (
            !old ||
            old.offbudget !== row.offbudget ||
            old.closed !== row.closed ||
            old.tombstone !== row.tombstone
          ) {
            return {};
          }
          break;
        case 'categories':
          if (
            !old ||
            old.is_income !== row.is_income ||
            old.tombstone !== row.tombstone
          ) {
            return {};
          }
          break;
        case 'category_mapping':
          return {};
        default:
      }
    }
  }

  return earliest === null ? null : { fromMonth: earliest };
}

export type CreditCardPaymentSummary = {
  accountId: string;
  // The payment category's balance at the end of the current month.
  // Negative when more was paid than it held.
  available: number;
  // Amount owed on the card at the end of the current month.
  owed: number;
  // How much more needs to be set aside to pay off the card.
  underfunded: number;
};

export async function getCreditCardPaymentSummaries(): Promise<
  CreditCardPaymentSummary[]
> {
  const spreadsheet = sheet.get();
  const trackedCards = getTrackedCards();
  if (!spreadsheet || trackedCards.length === 0) {
    return [];
  }
  // Every change keeps the cache up to date, so this normally reuses it.
  const state = getState(spreadsheet);
  if (state.cache?.key !== cacheKey(trackedCards, getCreatedMonths())) {
    update(spreadsheet, undefined, { rewrite: false });
  }
  const cache = state.cache;
  if (!cache) {
    return [];
  }

  const currentMonth = monthUtils.currentMonth();
  // The last month up to the current one (months are sorted).
  const latest = cache.months.filter(month => month <= currentMonth).length - 1;
  return cache.trackedCards.map(({ accountId }) => {
    const result = latest === -1 ? null : cache.results[latest][accountId];
    return {
      accountId,
      available: result?.available ?? 0,
      owed: result?.owed ?? 0,
      underfunded: result?.underfunded ?? 0,
    };
  });
}

// Finds the group to put a new payment category in: the group of another
// card's payment category, then a group with the payment group's name, and
// otherwise a new group at the top of the budget.
async function getOrCreatePaymentGroup(groupName: string): Promise<string> {
  const categoryIds = getCreditCardLinks().map(link => link.categoryId);
  if (categoryIds.length > 0) {
    const linked = await db.first<{ cat_group: string }>(
      `SELECT c.cat_group FROM categories c
       JOIN category_groups g ON g.id = c.cat_group
       WHERE c.tombstone = 0 AND g.tombstone = 0 AND g.is_income = 0
         AND c.id IN (${categoryIds.map(() => '?').join(', ')})
       LIMIT 1`,
      categoryIds,
    );
    if (linked) {
      return linked.cat_group;
    }
  }

  const existing = await db.first<{ id: string }>(
    `SELECT id FROM category_groups
     WHERE UPPER(name) = ? AND is_income = 0 AND tombstone = 0 LIMIT 1`,
    [groupName.toUpperCase()],
  );
  if (existing) {
    return existing.id;
  }

  const id = await db.insertCategoryGroup({ name: groupName, is_income: 0 });
  const first = await db.first<{ id: string }>(
    `SELECT id FROM category_groups
     WHERE tombstone = 0 AND id != ? ORDER BY sort_order, id LIMIT 1`,
    [id],
  );
  if (first) {
    await db.moveCategoryGroup(id, first.id);
  }
  return id;
}

// The payment category for a card that has none: an unlinked category with
// the card's name in the payment group (people copying YNAB by hand often
// have one), or a new one. A category another card uses is never shared;
// a card with the same name as another gets "Name (2)" and so on.
async function getOrCreateCardCategory(
  groupId: string,
  cardName: string,
  accountId: string,
): Promise<string> {
  const usedByOtherCards = new Set(
    getCreditCardLinks()
      .filter(link => link.accountId !== accountId)
      .map(link => link.categoryId),
  );
  const existing = await db.all<{ id: string; name: string }>(
    'SELECT id, name FROM categories WHERE cat_group = ? AND tombstone = 0',
    [groupId],
  );
  const byName = new Map(
    existing.map(category => [category.name.toUpperCase(), category.id]),
  );

  for (let n = 1; ; n++) {
    const name = n === 1 ? cardName : `${cardName} (${n})`;
    const id = byName.get(name.toUpperCase());
    if (id === undefined) {
      return db.insertCategory({ name, cat_group: groupId });
    }
    if (!usedByOtherCards.has(id)) {
      return id;
    }
  }
}

// Starts or stops tracking an account as a credit card. Starting gives the
// card a payment category named after it, reusing the one it had before.
// Stopping keeps the category, which goes back to being an ordinary one.
export async function setCreditCardTracking({
  accountId,
  enabled,
  groupName,
}: {
  accountId: string;
  enabled: boolean;
  // The name for the payment group if it has to be created, translated.
  groupName: string;
}): Promise<{ categoryId: string | null }> {
  const prefId = creditCardLinkPref(accountId);
  let categoryId: string | null = null;

  await batchMessages(async () => {
    const previous = parseCreditCardLink(getSyncedPref(prefId));

    if (!enabled) {
      if (previous) {
        await db.update('preferences', {
          id: prefId,
          value: formatCreditCardLink({ ...previous, isTracked: false }),
        });
      }
      return;
    }

    if (!isCreditCardTrackingEnabled()) {
      throw new Error(
        'Credit card tracking needs the feature turned on and envelope budgeting',
      );
    }
    const account = await db.first<{ name: string }>(
      `SELECT name FROM accounts
       WHERE id = ? AND tombstone = 0 AND offbudget = 0 AND closed = 0`,
      [accountId],
    );
    if (!account) {
      throw new Error(
        'Only open, on-budget accounts can be tracked as credit cards',
      );
    }

    // Reuse the card's category, even if it was renamed or moved since.
    const reusable =
      previous &&
      (await db.first<{ id: string }>(
        'SELECT id FROM categories WHERE id = ? AND tombstone = 0 AND is_income = 0',
        [previous.categoryId],
      ));
    if (reusable) {
      categoryId = reusable.id;
    } else {
      const groupId = await getOrCreatePaymentGroup(groupName);
      categoryId = await getOrCreateCardCategory(
        groupId,
        account.name,
        accountId,
      );
    }

    await db.update('preferences', {
      id: prefId,
      value: formatCreditCardLink({ categoryId, isTracked: true }),
    });
  });

  return { categoryId };
}
