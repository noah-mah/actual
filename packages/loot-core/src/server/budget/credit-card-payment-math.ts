// The arithmetic of YNAB-style credit card payment tracking, month by
// month, with no database or spreadsheet (see credit-card-payments.ts for
// how it is fed and where its results go).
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
