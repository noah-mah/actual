import {
  creditCardLinkPref,
  parseCreditCardLink,
} from '@actual-app/core/shared/credit-cards';
import type { AccountEntity } from '@actual-app/core/types/models';

import { useFeatureFlag } from './useFeatureFlag';
import { useSyncedPref } from './useSyncedPref';

// Whether the account is tracked as a credit card, with the feature on.
export function useIsTrackedCreditCard(
  accountId: AccountEntity['id'] | undefined,
): boolean {
  const isEnabled = useFeatureFlag('creditCardPayments');
  const [link] = useSyncedPref(creditCardLinkPref(accountId ?? ''));
  return isEnabled && !!accountId && !!parseCreditCardLink(link)?.isTracked;
}
