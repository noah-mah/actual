import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import * as db from '#server/db';
import * as sheet from '#server/sheet';

import { setBudget } from './actions';
import * as budget from './base';
import {
  computeCreditCardPayments,
  getCreditCardPaymentSummaries,
  resetCreditCardCache,
  splitCategoryActivity,
  updateCreditCardAdjustments,
} from './credit-card-payments';

describe('splitCategoryActivity', () => {
  it('moves funded credit spending to the payment envelope', () => {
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

  it('moves refunds back out of the payment envelope', () => {
    expect(
      splitCategoryActivity({ available: 0, cash: 0, cards: { visa: 250 } }),
    ).toEqual({ funded: { visa: -250 }, unfunded: { visa: 0 } });
  });
});

describe('computeCreditCardPayments', () => {
  it('accumulates funded spending and subtracts payments across months', () => {
    const result = computeCreditCardPayments(
      ['visa'],
      [
        {
          month: '2024-01',
          categories: [{ available: 1000, cash: 0, cards: { visa: -600 } }],
          payments: {},
        },
        {
          month: '2024-02',
          categories: [{ available: 100, cash: 0, cards: { visa: -300 } }],
          payments: { visa: 500 },
        },
      ],
    );

    expect(result.cards.visa.available).toBe(200);
    expect(result.cards.visa.months).toEqual([
      {
        month: '2024-01',
        funded: 600,
        unfunded: 0,
        payments: 0,
        available: 600,
      },
      {
        month: '2024-02',
        funded: 100,
        unfunded: 200,
        payments: 500,
        available: 200,
      },
    ]);
    // February's credit overspending is given back to To Budget.
    expect(result.adjustments).toEqual({ '2024-01': 0, '2024-02': 200 });
  });

  it('keeps credit overspending in categories that roll it over', () => {
    const result = computeCreditCardPayments(
      ['visa'],
      [
        {
          month: '2024-01',
          categories: [
            { available: 100, cash: 0, cards: { visa: -300 }, carryover: true },
          ],
          payments: {},
        },
      ],
    );
    expect(result.adjustments).toEqual({ '2024-01': 0 });
  });

  it('charges an overdrawn envelope to To Budget and starts it over', () => {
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
    expect(result.adjustments).toEqual({ '2024-01': -200, '2024-02': 0 });
  });

  it('moves income-categorized card activity into the envelope', () => {
    const result = computeCreditCardPayments(
      ['visa'],
      [
        {
          month: '2024-01',
          categories: [],
          payments: { visa: 3000 },
          income: { visa: -5000 },
        },
      ],
    );
    expect(result.cards.visa.available).toBe(2000);
    expect(result.adjustments).toEqual({ '2024-01': 0 });
  });
});

describe('credit card payments in the budget', () => {
  beforeEach(global.emptyDatabase());
  afterEach(global.emptyDatabase());
  afterEach(() => {
    global.currentMonth = null;
  });

  async function setup({ trackVisa = true } = {}) {
    global.currentMonth = '2024-02';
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
    await db.insertCategoryGroup({ id: 'group', name: 'Expenses' });
    await db.insertCategory({ id: 'food', name: 'Food', cat_group: 'group' });
    await db.insertCategory({ id: 'fun', name: 'Fun', cat_group: 'group' });
    await db.insertAccount({ id: 'checking', name: 'Checking', offbudget: 0 });
    await db.insertAccount({ id: 'visa', name: 'Visa', offbudget: 0 });
    await db.insertAccount({ id: 'savings', name: 'Savings', offbudget: 1 });
    db.runQuery(
      "INSERT INTO preferences (id, value) VALUES ('flags.creditCardPayments', 'true')",
    );
    if (trackVisa) {
      db.runQuery(
        "INSERT INTO preferences (id, value) VALUES ('credit-card-visa', 'true')",
      );
    }
    await sheet.loadSpreadsheet(db);
    await budget.createBudget(['2024-01', '2024-02', '2024-03']);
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

  // Starting debt of 5000, 4000 of funded food spending, and 3000 of fun
  // spending with only 2000 available.
  async function addJanuaryActivity() {
    await setBudget({ category: 'food', month: '2024-01', amount: 10000 });
    await setBudget({ category: 'fun', month: '2024-01', amount: 2000 });
    await db.insertTransaction({
      date: '2024-01-01',
      amount: -5000,
      account: 'visa',
      category: 'income',
    });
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

  it('returns nothing when no account is tracked as a credit card', async () => {
    await setup({ trackVisa: false });
    expect(await getCreditCardPaymentSummaries()).toEqual([]);
  });

  it('tracks funded spending, payments and underfunding', async () => {
    await setup();
    await addJanuaryActivity();
    await payVisa('2024-02-01', 2500);
    await sheet.waitOnSpreadsheet();

    const [summary] = await getCreditCardPaymentSummaries();

    expect(summary.accountId).toBe('visa');
    expect(summary.months.map(({ month }) => month)).toEqual([
      '2024-01',
      '2024-02',
    ]);
    // The starting debt already came out of To Budget, so it is set aside.
    expect(summary.months[0]).toMatchObject({
      funded: 6000,
      unfunded: 1000,
      payments: 0,
      available: 11000,
    });
    expect(summary.months[1]).toMatchObject({
      funded: 0,
      payments: 2500,
      available: 8500,
    });
    // Owed: 5000 starting + 7000 spent - 2500 paid.
    expect(summary.owed).toBe(9500);
    expect(summary.available).toBe(8500);
    // Only the fun overspending is left to cover.
    expect(summary.underfunded).toBe(1000);
  });

  it('does not take credit overspending out of To Budget', async () => {
    await setup();
    await addJanuaryActivity();
    await sheet.waitOnSpreadsheet();

    expect(sheet.getCellValue('budget202402', 'last-month-overspent')).toBe(0);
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
    // overspending is counted against the cash spending, so it stays. Fun's
    // 1000 of credit overspending does not.
    expect(sheet.getCellValue('budget202402', 'last-month-overspent')).toBe(
      -4500,
    );
  });

  it('takes credit overspending out of To Budget when no card is tracked', async () => {
    await setup({ trackVisa: false });
    await addJanuaryActivity();
    await sheet.waitOnSpreadsheet();

    expect(sheet.getCellValue('budget202402', 'last-month-overspent')).toBe(
      -1000,
    );
  });

  it('takes payments beyond the envelope out of next month', async () => {
    await setup();
    await addJanuaryActivity();
    // 11000 is set aside; paying 12000 overdraws it by 1000.
    await payVisa('2024-02-01', 12000);
    await sheet.waitOnSpreadsheet();

    expect(sheet.getCellValue('budget202402', 'last-month-overspent')).toBe(0);
    expect(sheet.getCellValue('budget202403', 'last-month-overspent')).toBe(
      -1000,
    );
  });

  it('leaves cashback on the card to To Budget', async () => {
    await setup();
    await addJanuaryActivity();
    await db.insertTransaction({
      date: '2024-01-09',
      amount: 700,
      account: 'visa',
      category: 'income',
    });
    await sheet.waitOnSpreadsheet();

    const [summary] = await getCreditCardPaymentSummaries();
    expect(summary.months[0].available).toBe(11000);
    expect(sheet.getCellValue('budget202402', 'last-month-overspent')).toBe(0);
  });

  it('gives the same results recalculating only changed months', async () => {
    await setup();
    await addJanuaryActivity();
    await setBudget({ category: 'fun', month: '2024-01', amount: 500 });
    // These later edits each recalculate from their own month, reusing the
    // cached January.
    await payVisa('2024-02-01', 2500);
    await setBudget({ category: 'fun', month: '2024-02', amount: 500 });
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

    const read = () => ({
      overspent: ['budget202402', 'budget202403'].map(name =>
        sheet.getCellValue(name, 'last-month-overspent'),
      ),
      summaries: getCreditCardPaymentSummaries(),
    });
    const incremental = read();
    const incrementalSummaries = await incremental.summaries;

    resetCreditCardCache();
    updateCreditCardAdjustments();
    await sheet.waitOnSpreadsheet();
    const full = read();

    expect(incremental.overspent).toEqual(full.overspent);
    expect(incrementalSummaries).toEqual(await full.summaries);
    // Fun was overspent on credit by 2500 in January and by 1000 in
    // February, none of which comes out of To Budget.
    expect(full.overspent).toEqual([0, 0]);
  });
});
