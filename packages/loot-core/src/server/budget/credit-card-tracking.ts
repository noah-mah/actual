import * as db from '#server/db';
import { batchMessages } from '#server/sync';
import { creditCardLinkPref, formatCreditCardLink } from '#shared/credit-cards';

import {
  getCreditCardLinks,
  isCreditCardTrackingEnabled,
} from './credit-card-payments';

// Starting and stopping tracking an account as a credit card: linking it to
// a payment category, created in a "Credit Card Payments" group when needed.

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
  // Deleted accounts can't be tracked again, so they hold on to nothing.
  const liveAccounts = new Set(
    (
      await db.all<{ id: string }>(
        'SELECT id FROM accounts WHERE tombstone = 0',
      )
    ).map(row => row.id),
  );
  const usedByOtherCards = new Set(
    getCreditCardLinks()
      .filter(
        link =>
          link.accountId !== accountId && liveAccounts.has(link.accountId),
      )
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
}): Promise<{ categoryId: string | null; link: string | null }> {
  const prefId = creditCardLinkPref(accountId);
  let categoryId: string | null = null;
  // The link preference as stored, so the app can show it straight away.
  let link: string | null = null;

  await batchMessages(async () => {
    const previous = getCreditCardLinks().find(
      link => link.accountId === accountId,
    );

    if (!enabled) {
      if (previous) {
        link = formatCreditCardLink({ ...previous, isTracked: false });
        await db.update('preferences', { id: prefId, value: link });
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

    link = formatCreditCardLink({ categoryId, isTracked: true });
    await db.update('preferences', { id: prefId, value: link });
  });

  return { categoryId, link };
}
