import { useTranslation } from 'react-i18next';

import { parsePaymentStatuses } from '@actual-app/core/shared/credit-cards';
import type {
  CREDIT_CARD_PAYMENT_STATUS_CELL,
  CreditCardPaymentStatus,
} from '@actual-app/core/shared/credit-cards';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { envelopeBudget } from '#spreadsheet/bindings';

import { useFormat } from './useFormat';
import { useSheetValue } from './useSheetValue';

// The month's credit card payment status for a category, or null when the
// category isn't a tracked card's payment category. Reads the month from the
// surrounding budget sheet.
export function useCreditCardPaymentStatus(
  categoryId: CategoryEntity['id'] | undefined,
): CreditCardPaymentStatus | null {
  const value = useSheetValue<
    'envelope-budget',
    typeof CREDIT_CARD_PAYMENT_STATUS_CELL
  >(envelopeBudget.creditCardPaymentStatus);
  if (!categoryId) {
    return null;
  }
  return parsePaymentStatuses(value)[categoryId] ?? null;
}

// A sentence saying what is owed on the card and whether enough is set aside
// to pay it off, or null when the category isn't a payment category.
export function useCreditCardPaymentStatusDescription(
  categoryId: CategoryEntity['id'] | undefined,
): string | null {
  const { t } = useTranslation();
  const format = useFormat();
  const status = useCreditCardPaymentStatus(categoryId);
  if (!status) {
    return null;
  }
  const owed = format(status.owed, 'financial');
  return status.underfunded > 0
    ? t(
        'Owed on this card: {{owed}}. Underfunded: {{underfunded}} more is needed to pay it off.',
        { owed, underfunded: format(status.underfunded, 'financial') },
      )
    : t('Owed on this card: {{owed}}. Enough is set aside to pay it off.', {
        owed,
      });
}
