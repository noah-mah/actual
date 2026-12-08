import { useTranslation } from 'react-i18next';

import { send } from '@actual-app/core/platform/client/connection';
import { creditCardLinkPref } from '@actual-app/core/shared/credit-cards';
import type { AccountEntity } from '@actual-app/core/types/models';

import { addNotification } from '#notifications/notificationsSlice';
import { mergeSyncedPrefs } from '#prefs/prefsSlice';
import { useDispatch } from '#redux';

import { useFeatureFlag } from './useFeatureFlag';
import { useIsTrackedCreditCard } from './useIsTrackedCreditCard';
import { useSyncedPref } from './useSyncedPref';

// Whether an account is tracked as a credit card, and a way to start or stop
// tracking it.
export function useCreditCardTracking(account: AccountEntity) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const isEnabled = useFeatureFlag('creditCardPayments');
  const [budgetType = 'envelope'] = useSyncedPref('budgetType');
  const isTracked = useIsTrackedCreditCard(account.id);

  const setTracked = async (tracked: boolean) => {
    try {
      await send('budget/set-credit-card-tracking', {
        accountId: account.id,
        enabled: tracked,
        groupName: t('Credit Card Payments'),
      });
      // The server saved the link; load it rather than wait for a reload
      const linkPref = creditCardLinkPref(account.id);
      const prefs = await send('preferences/get');
      dispatch(mergeSyncedPrefs({ [linkPref]: prefs[linkPref] }));
    } catch {
      dispatch(
        addNotification({
          notification: {
            type: 'error',
            message: t(
              'Could not change credit card tracking for this account.',
            ),
          },
        }),
      );
    }
  };

  return {
    // Only open, on-budget accounts of envelope budgets can start being
    // tracked. Any tracked account can stop.
    canTrack:
      isEnabled &&
      budgetType === 'envelope' &&
      !account.offbudget &&
      !account.closed,
    isTracked,
    setTracked,
  };
}
