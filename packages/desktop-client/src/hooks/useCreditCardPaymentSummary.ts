import type { AccountEntity } from '@actual-app/core/types/models';
import { useQuery } from '@tanstack/react-query';

import { creditCardPaymentQueries } from '#budget';

import { useIsTrackedCreditCard } from './useIsTrackedCreditCard';

// The payment summary of an account tracked as a credit card, or null.
export function useCreditCardPaymentSummary(accountId?: AccountEntity['id']) {
  const isTracked = useIsTrackedCreditCard(accountId);
  const { data } = useQuery({
    ...creditCardPaymentQueries.summaries(),
    enabled: isTracked,
  });

  if (!isTracked) {
    return null;
  }
  return data?.find(summary => summary.accountId === accountId) ?? null;
}
