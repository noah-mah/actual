import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import * as db from '#server/db';
import * as sheet from '#server/sheet';

import { setBudget, setCategoryCarryover } from './actions';
import * as budget from './base';
import {
  computeCreditCardPayments,
  ensureCreditCardAdjustments,
  getCreditCardPaymentSummaries,
  resetCreditCardCache,
  setCreditCardTracking,
  splitCategoryActivity,
  updateCreditCardAdjustments,
} from './credit-card-payments';

describe('splitCategoryActivity', () => {
  it('moves funded credit spending to the payment category', () => {
    expect(
      splitCategoryActivity({
        available: 1000,
        cash: 0,
        cards: { visa: -500 },
      }),
    ).toEqual({ funded: { visa: 500 }, unfunded: { visa: 0 } });
  });

  it('leaves credit overspending unfunded', () => {
    expect(
      splitCategoryActivity({ available: 300, cash: 0, cards: { visa: -500 } }),
    ).toEqual({ funded: { visa: 300 }, unfunded: { visa: 200 } });
  });

  it('counts overspending against cash spending first', () => {
    // 500 available, 400 spent in cash and 400 on credit: 300 overspent, all
    // of it cash, so every credit dollar is funded.
    expect(
      splitCategoryActivity({
        available: 500,
        cash: -400,
        cards: { visa: -400 },
      }),
    ).toEqual({ funded: { visa: 400 }, unfunded: { visa: 0 } });

    // Overspending beyond the cash spending falls on the credit spending.
    expect(
      splitCategoryActivity({
        available: 100,
        cash: -200,
        cards: { visa: -400 },
      }),
    ).toEqual({ funded: { visa: 100 }, unfunded: { visa: 300 } });
  });

  it('treats a negative carryover as nothing available', () => {
    expect(
      splitCategoryActivity({ available: -50, cash: 0, cards: { visa: -100 } }),
    ).toEqual({ funded: { visa: 0 }, unfunded: { visa: 100 } });
  });

  it('splits overspending between cards by how much each spent', () => {
    expect(
      splitCategoryActivity({
        available: 300,
        cash: 0,
        cards: { visa: -300, amex: -100 },
      }),
    ).toEqual({
      funded: { visa: 225, amex: 75 },
      unfunded: { visa: 75, amex: 25 },
    });
  });

  it('moves refunds back out of the payment category', () => {
    expect(
      splitCategoryActivity({ available: 0, cash: 0, cards: { visa: 250 } }),
    ).toEqual({ funded: { visa: -250 }, unfunded: { visa: 0 } });
  });
});

describe('computeCreditCardPayments', () => {
  it('moves funded spending in and takes payments out', () => {
    const result = computeCreditCardPayments(
      ['visa'],
      [
        {
          month: '2024-01',
          categories: [{ available: 1000, cash: 0, cards: { visa: -600 } }],
          payments: {},
          balanceChanges: { visa: -600 },
        },
        {
          month: '2024-02',
          categories: [{ available: 100, cash: 0, cards: { visa: -300 } }],
          payments: { visa: 500 },
          balanceChanges: { visa: 200 },
        },
      ],
    );

    expect(result.cards.visa.months).toEqual([
      {
        month: '2024-01',
        funded: 600,
        unfunded: 0,
        payments: 0,
        budgeted: 0,
        activity: 600,
        available: 600,
        owed: 600,
        underfunded: 0,
      },
      {
        month: '2024-02',
        funded: 100,
        unfunded: 200,
        payments: 500,
        budgeted: 0,
        activity: -400,
        available: 200,
        owed: 400,
        underfunded: 200,
      },
    ]);
    // February's credit overspending is given back to To Budget.
    expect(result.adjustments).toEqual({ '2024-01': 0, '2024-02': 200 });
  });

  it('sets aside all card spending in categories that roll overspending over', () => {
    // The category keeps its overspending, to be covered there later, so
    // the card isn't underfunded for it and nothing is given back.
    const result = computeCreditCardPayments(
      ['visa'],
      [
        {
          month: '2024-01',
          categories: [
            { available: 100, cash: 0, cards: { visa: -300 }, carryover: true },
          ],
          payments: {},
          balanceChanges: { visa: -300 },
        },
      ],
    );
    expect(result.cards.visa.months[0]).toMatchObject({
      funded: 300,
      unfunded: 0,
      available: 300,
      underfunded: 0,
    });
    expect(result.adjustments).toEqual({ '2024-01': 0 });
  });

  it('counts money budgeted to the payment category', () => {
    const result = computeCreditCardPayments(
      ['visa'],
      [
        {
          month: '2024-01',
          categories: [],
          payments: {},
          paymentCategories: {
            visa: { budgeted: 5000, activity: 0, carryover: false },
          },
          balanceChanges: { visa: -8000 },
        },
      ],
    );
    expect(result.cards.visa.months[0]).toMatchObject({
      available: 5000,
      owed: 8000,
      underfunded: 3000,
    });
  });

  it('starts an overdrawn payment category over the next month', () => {
    const result = computeCreditCardPayments(
      ['visa'],
      [
        {
          month: '2024-01',
          categories: [{ available: 1000, cash: 0, cards: { visa: -400 } }],
          payments: { visa: 600 },
        },
        {
          month: '2024-02',
          categories: [{ available: 1000, cash: 0, cards: { visa: -100 } }],
          payments: {},
        },
      ],
    );
    expect(result.cards.visa.months.map(m => m.available)).toEqual([-200, 100]);
  });
});

const GROUP_NAME = 'Credit Card Payments';

describe('credit card payments in the budget', () => {
  beforeEach(global.emptyDatabase());
  afterEach(global.emptyDatabase());
  afterEach(() => {
    global.currentMonth = null;
  });

  let paymentCategory: string;

  async function setup({ trackVisa = true } = {}) {
    global.currentMonth = '2024-02';
    await db.insertCategoryGroup({ id: 'group', name: 'Expenses' });
    await db.insertCategory({ id: 'food', name: 'Food', cat_group: 'group' });
    await db.insertCategory({ id: 'fun', name: 'Fun', cat_group: 'group' });
    await db.insertCategoryGroup({
      id: 'income-group',
      name: 'Income',
      is_income: 1,
    });
    await db.insertCategory({
      id: 'income',
      name: 'Income',
      cat_group: 'income-group',
      is_income: 1,
    });
    await db.insertAccount({ id: 'checking', name: 'Checking', offbudget: 0 });
    await db.insertAccount({ id: 'visa', name: 'Visa', offbudget: 0 });
    await db.insertAccount({ id: 'savings', name: 'Savings', offbudget: 1 });
    db.runQuery(
      "INSERT INTO preferences (id, value) VALUES ('flags.creditCardPayments', 'true')",
    );
    await sheet.loadSpreadsheet(db);
    await budget.createBudget(['2024-01', '2024-02', '2024-03']);
    if (trackVisa) {
      await trackVisaCard();
    }
  }

  async function trackVisaCard() {
    const { categoryId } = await setCreditCardTracking({
      accountId: 'visa',
      enabled: true,
      groupName: GROUP_NAME,
    });
    paymentCategory = categoryId ?? '';
    await sheet.waitOnSpreadsheet();
  }

  async function payVisa(date: string, amount: number) {
    const fromChecking = await db.insertTransaction({
      date,
      amount: -amount,
      account: 'checking',
    });
    const toVisa = await db.insertTransaction({
      date,
      amount,
      account: 'visa',
      transfer_id: fromChecking,
    });
    await db.updateTransaction({ id: fromChecking, transfer_id: toVisa });
  }

  // 4000 of funded food spending on the card, and 3000 of fun spending
  // with only 2000 available.
  async function addJanuaryActivity() {
    await setBudget({ category: 'food', month: '2024-01', amount: 10000 });
    await setBudget({ category: 'fun', month: '2024-01', amount: 2000 });
    await db.insertTransaction({
      date: '2024-01-05',
      amount: -4000,
      account: 'visa',
      category: 'food',
    });
    await db.insertTransaction({
      date: '2024-01-06',
      amount: -3000,
      account: 'visa',
      category: 'fun',
    });
    await db.insertTransaction({
      date: '2024-01-07',
      amount: -1000,
      account: 'checking',
      category: 'food',
    });
  }

  async function addStartingDebt() {
    await db.insertTransaction({
      date: '2024-01-01',
      amount: -5000,
      account: 'visa',
      category: 'income',
      starting_balance_flag: true,
    });
  }

  const cell = (month: string, name: string) =>
    sheet.getCellValue(`budget${month.replace('-', '')}`, name);

  const status = (month: string) =>
    JSON.parse(String(cell(month, 'credit-card-payment-status')))[
      paymentCategory
    ];

  it('gives the card a payment category at the top of the budget', async () => {
    await setup();

    const group = await db.first<{ id: string; name: string }>(
      'SELECT id, name FROM category_groups WHERE tombstone = 0 ORDER BY sort_order LIMIT 1',
    );
    const category = await db.first<{ name: string; cat_group: string }>(
      'SELECT name, cat_group FROM categories WHERE id = ?',
      [paymentCategory],
    );
    expect(group?.name).toBe(GROUP_NAME);
    expect(category).toEqual({ name: 'Visa', cat_group: group?.id });

    // Tracking the card again reuses its category.
    await setCreditCardTracking({
      accountId: 'visa',
      enabled: false,
      groupName: GROUP_NAME,
    });
    const { categoryId } = await setCreditCardTracking({
      accountId: 'visa',
      enabled: true,
      groupName: GROUP_NAME,
    });
    expect(categoryId).toBe(paymentCategory);
  });

  it('returns nothing when no account is tracked as a credit card', async () => {
    await setup({ trackVisa: false });
    expect(await getCreditCardPaymentSummaries()).toEqual([]);
  });

  it('moves funded spending into the payment category', async () => {
    await setup();
    await addJanuaryActivity();
    await payVisa('2024-02-01', 2500);
    await sheet.waitOnSpreadsheet();

    // Spent: 6000 of funded spending in, then 2500 paid out.
    expect(cell('2024-01', `sum-amount-${paymentCategory}`)).toBe(6000);
    expect(cell('2024-01', `leftover-${paymentCategory}`)).toBe(6000);
    expect(cell('2024-02', `sum-amount-${paymentCategory}`)).toBe(-2500);
    expect(cell('2024-02', `leftover-${paymentCategory}`)).toBe(3500);

    // Owed: 7000 spent - 2500 paid. Only fun's 1000 of credit overspending
    // isn't set aside.
    expect(status('2024-02')).toEqual({
      accountId: 'visa',
      owed: 4500,
      underfunded: 1000,
    });
    const [summary] = await getCreditCardPaymentSummaries();
    expect(summary).toMatchObject({
      accountId: 'visa',
      available: 3500,
      owed: 4500,
      underfunded: 1000,
    });
  });

  it('does not take credit overspending out of To Budget', async () => {
    await setup();
    await addJanuaryActivity();
    await sheet.waitOnSpreadsheet();

    expect(cell('2024-02', 'last-month-overspent')).toBe(0);
  });

  it('still takes cash overspending out of To Budget', async () => {
    await setup();
    await addJanuaryActivity();
    await db.insertTransaction({
      date: '2024-01-08',
      amount: -9500,
      account: 'checking',
      category: 'food',
    });
    await sheet.waitOnSpreadsheet();

    // Food: 10000 available, 10500 cash and 4000 credit spent. All 4500 of
    // overspending is counted against the cash spending, so it stays, and
    // all of the food spending on the card is funded.
    expect(cell('2024-02', 'last-month-overspent')).toBe(-4500);
    expect(cell('2024-01', `sum-amount-${paymentCategory}`)).toBe(6000);
  });

  it('takes paying more than the payment category holds out of next month', async () => {
    await setup();
    await addJanuaryActivity();
    // 6000 is set aside; paying 7000 overspends the category by 1000.
    await payVisa('2024-02-01', 7000);
    await sheet.waitOnSpreadsheet();

    expect(cell('2024-02', `leftover-${paymentCategory}`)).toBe(-1000);
    expect(cell('2024-02', 'last-month-overspent')).toBe(0);
    expect(cell('2024-03', 'last-month-overspent')).toBe(-1000);
  });

  it('shows starting debt as underfunded instead of taking it from To Budget', async () => {
    await setup();
    await addStartingDebt();
    await sheet.waitOnSpreadsheet();

    expect(cell('2024-01', 'total-income')).toBe(0);
    expect(cell('2024-01', 'to-budget')).toBe(0);
    expect(status('2024-01')).toMatchObject({ owed: 5000, underfunded: 5000 });

    // Budgeting money to pay the debt covers it.
    await setBudget({
      category: paymentCategory,
      month: '2024-01',
      amount: 5000,
    });
    await sheet.waitOnSpreadsheet();
    expect(cell('2024-01', 'to-budget')).toBe(-5000);
    expect(status('2024-01')).toMatchObject({ owed: 5000, underfunded: 0 });

    // Paying it off uses up the budgeted money without any overspending.
    await payVisa('2024-02-01', 5000);
    await sheet.waitOnSpreadsheet();
    expect(cell('2024-02', `leftover-${paymentCategory}`)).toBe(0);
    expect(cell('2024-03', 'last-month-overspent')).toBe(0);
  });

  it('leaves cashback on the card to To Budget', async () => {
    await setup();
    await db.insertTransaction({
      date: '2024-01-09',
      amount: 700,
      account: 'visa',
      category: 'income',
    });
    await sheet.waitOnSpreadsheet();

    expect(cell('2024-01', 'total-income')).toBe(700);
    expect(cell('2024-01', `leftover-${paymentCategory}`)).toBe(0);
  });

  it('goes back to the usual budget when the card stops being tracked', async () => {
    await setup();
    await addStartingDebt();
    await addJanuaryActivity();
    await sheet.waitOnSpreadsheet();

    await setCreditCardTracking({
      accountId: 'visa',
      enabled: false,
      groupName: GROUP_NAME,
    });
    await sheet.waitOnSpreadsheet();

    expect(cell('2024-01', 'total-income')).toBe(-5000);
    expect(cell('2024-01', `sum-amount-${paymentCategory}`)).toBe(0);
    expect(cell('2024-02', 'last-month-overspent')).toBe(-1000);
    expect(cell('2024-02', 'credit-card-payment-status')).toBe('');
  });

  it('gives the same results recalculating only changed months', async () => {
    await setup();
    await addStartingDebt();
    await addJanuaryActivity();
    await setBudget({ category: 'fun', month: '2024-01', amount: 500 });
    // These later edits each recalculate from their own month, reusing the
    // cached January.
    await payVisa('2024-02-01', 2500);
    await setBudget({ category: 'fun', month: '2024-02', amount: 500 });
    await setBudget({
      category: paymentCategory,
      month: '2024-02',
      amount: 1200,
    });
    await db.insertTransaction({
      date: '2024-02-10',
      amount: -1500,
      account: 'visa',
      category: 'fun',
    });
    await db.insertTransaction({
      date: '2024-03-03',
      amount: -800,
      account: 'visa',
      category: 'food',
    });
    await sheet.waitOnSpreadsheet();

    const read = async () => ({
      cells: ['2024-01', '2024-02', '2024-03'].flatMap(month => [
        cell(month, 'last-month-overspent'),
        cell(month, 'to-budget'),
        cell(month, `leftover-${paymentCategory}`),
        cell(month, 'credit-card-payment-status'),
      ]),
      summaries: await getCreditCardPaymentSummaries(),
    });
    const incremental = await read();

    resetCreditCardCache();
    updateCreditCardAdjustments();
    await sheet.waitOnSpreadsheet();

    expect(incremental).toEqual(await read());
  });

  it('treats a cash advance as new debt, not a payment', async () => {
    await setup();
    await addJanuaryActivity();
    // Move 2000 from the card to checking.
    const fromVisa = await db.insertTransaction({
      date: '2024-02-03',
      amount: -2000,
      account: 'visa',
    });
    const toChecking = await db.insertTransaction({
      date: '2024-02-03',
      amount: 2000,
      account: 'checking',
      transfer_id: fromVisa,
    });
    await db.updateTransaction({ id: fromVisa, transfer_id: toChecking });
    await sheet.waitOnSpreadsheet();

    expect(cell('2024-02', `leftover-${paymentCategory}`)).toBe(6000);
    // Owed: 7000 spent + 2000 advanced. Fun's 1000 and the advance aren't
    // set aside.
    expect(status('2024-02')).toMatchObject({ owed: 9000, underfunded: 3000 });
  });

  it('reuses the payment category after it is renamed', async () => {
    await setup();
    await db.update('categories', { id: paymentCategory, name: 'Old Visa' });
    await setCreditCardTracking({
      accountId: 'visa',
      enabled: false,
      groupName: GROUP_NAME,
    });
    const { categoryId } = await setCreditCardTracking({
      accountId: 'visa',
      enabled: true,
      groupName: GROUP_NAME,
    });
    expect(categoryId).toBe(paymentCategory);
  });

  it('adds no status cells to budgets without tracked cards', async () => {
    await setup({ trackVisa: false });
    await addJanuaryActivity();
    await sheet.waitOnSpreadsheet();

    expect(sheet.get().hasCell('budget202401!credit-card-payment-status')).toBe(
      false,
    );
  });

  it('leaves starting debt out of income again after a cold rebuild', async () => {
    await setup();
    await addStartingDebt();
    await sheet.waitOnSpreadsheet();
    expect(cell('2024-01', 'total-income')).toBe(0);

    // A cold build seeds spend totals from a plain query, which includes
    // the starting debt, then starts the credit card results over.
    sheet.get().load('budget202401!sum-amount-income', -5000);
    resetCreditCardCache();
    updateCreditCardAdjustments();
    await sheet.waitOnSpreadsheet();

    expect(cell('2024-01', 'sum-amount-income')).toBe(0);
  });

  it('does not count rollover overspending on the card twice', async () => {
    await setup();
    await setCategoryCarryover({
      startMonth: '2024-01',
      category: 'fun',
      flag: true,
    });
    await addJanuaryActivity();
    await sheet.waitOnSpreadsheet();

    // Fun carries its 1000 of overspending into February, so all 7000 spent
    // on the card is set aside and the card isn't underfunded.
    expect(cell('2024-02', 'leftover-fun')).toBe(-1000);
    expect(cell('2024-01', `leftover-${paymentCategory}`)).toBe(7000);
    expect(status('2024-01')).toMatchObject({ owed: 7000, underfunded: 0 });
    expect(cell('2024-02', 'last-month-overspent')).toBe(0);
  });

  it('only recalculates when the cached results are stale', async () => {
    await setup();
    await addJanuaryActivity();
    await budget.createAllBudgets();
    await sheet.waitOnSpreadsheet();
    expect(ensureCreditCardAdjustments()).toEqual([]);
    expect(status('2024-01')).toMatchObject({ owed: 7000 });

    // Change a card transaction behind the change hook's back, so that only
    // a full recalculation would notice.
    db.runQuery(
      'UPDATE transactions SET amount = -5000 WHERE acct = ? AND amount = -4000',
      ['visa'],
    );

    // The app calls createAllBudgets after edits. With its months already
    // there, it keeps the cached results.
    await budget.createAllBudgets();
    await sheet.waitOnSpreadsheet();
    expect(status('2024-01')).toMatchObject({ owed: 7000 });

    // Stale results are recalculated for every month.
    resetCreditCardCache();
    expect(ensureCreditCardAdjustments()).toEqual(
      [...sheet.get().meta().createdMonths].sort(),
    );
    await sheet.waitOnSpreadsheet();
    expect(status('2024-01')).toMatchObject({ owed: 8000 });
  });

  it('keeps tracking a card after it is closed', async () => {
    await setup();
    await addJanuaryActivity();
    await sheet.waitOnSpreadsheet();
    expect(cell('2024-02', 'last-month-overspent')).toBe(0);

    // Closing the card must not rewrite the months it was used in.
    await db.update('accounts', { id: 'visa', closed: 1 });
    await sheet.waitOnSpreadsheet();
    expect(cell('2024-01', `leftover-${paymentCategory}`)).toBe(6000);
    expect(cell('2024-02', 'last-month-overspent')).toBe(0);
  });

  it('only starts tracking with the feature on and envelope budgeting', async () => {
    await setup({ trackVisa: false });
    db.runQuery(
      "UPDATE preferences SET value = 'false' WHERE id = 'flags.creditCardPayments'",
    );
    await expect(
      setCreditCardTracking({
        accountId: 'visa',
        enabled: true,
        groupName: GROUP_NAME,
      }),
    ).rejects.toThrow();
    expect(
      await db.first('SELECT id FROM category_groups WHERE name = ?', [
        GROUP_NAME,
      ]),
    ).toBeNull();
  });
});
