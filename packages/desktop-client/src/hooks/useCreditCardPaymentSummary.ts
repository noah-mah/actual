import { useEffect, useEffectEvent } from 'react';

import { listen, send } from '@actual-app/core/platform/client/connection';
import type { AccountEntity } from '@actual-app/core/types/models';
import type { ServerEvents } from '@actual-app/core/types/server-events';
import { useQuery } from '@tanstack/react-query';

import { useFeatureFlag } from './useFeatureFlag';
import { useSyncedPref } from './useSyncedPref';

// Tables whose changes can move money in or out of a payment envelope.
const AFFECTING_TABLES = [
  'transactions',
  'accounts',
  'categories',
  'category_groups',
  'category_mapping',
  'zero_budgets',
  'zero_budget_months',
  'preferences',
];

export function useCreditCardPaymentSummary(accountId?: AccountEntity['id']) {
  const isEnabled = useFeatureFlag('creditCardPayments');
  const [isCreditCard] = useSyncedPref(`credit-card-${accountId ?? ''}`);
  const enabled = isEnabled && !!accountId && isCreditCard === 'true';

  const result = useQuery({
    queryKey: ['credit-card-payment-summaries', accountId],
    queryFn: () => send('budget/credit-card-payment-summaries'),
    enabled,
  });

  const onSyncEvent = useEffectEvent((event: ServerEvents['sync-event']) => {
    if (
      enabled &&
      (event.type === 'applied' || event.type === 'success') &&
      event.tables.some(table => AFFECTING_TABLES.includes(table))
    ) {
      void result.refetch();
    }
  });
  useEffect(() => listen('sync-event', onSyncEvent), []);

  if (!enabled) {
    return null;
  }
  return result.data?.find(summary => summary.accountId === accountId) ?? null;
}
