import type { ComponentPropsWithoutRef, ReactNode } from 'react';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { BalanceWithCarryover } from '#components/budget/BalanceWithCarryover';
import { CellValueText } from '#components/spreadsheet/CellValue';
import { useCreditCardPaymentStatusDescription } from '#hooks/useCreditCardPaymentStatus';

import { MobileSheetCarryoverIndicator } from './MobileSheetCarryoverIndicator';

type MobileSheetBalanceHeaderProps = {
  label: ReactNode;
} & Pick<
  ComponentPropsWithoutRef<typeof BalanceWithCarryover>,
  | 'carryover'
  | 'balance'
  | 'goal'
  | 'budgeted'
  | 'longGoal'
  | 'isIncome'
  | 'categoryId'
>;

export function MobileSheetBalanceHeader({
  label,
  ...bindings
}: MobileSheetBalanceHeaderProps) {
  // Touch screens don't show the balance's tooltip, so spell it out here.
  const paymentStatusDescription = useCreditCardPaymentStatusDescription(
    bindings.categoryId,
  );
  return (
    <View
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        padding: `${spacing.xs}px ${spacing.md}px ${spacing.md}px`,
      }}
    >
      <Text
        style={{
          ...styles.smallText,
          color: theme.pageTextLight,
          marginBottom: spacing.xxs,
        }}
      >
        {label}
      </Text>
      <BalanceWithCarryover
        isDisabled
        shouldInlineGoalStatus
        CarryoverIndicator={MobileSheetCarryoverIndicator}
        {...bindings}
      >
        {props => (
          <CellValueText
            {...props}
            style={{ textAlign: 'center', ...styles.veryLargeText }}
          />
        )}
      </BalanceWithCarryover>
      {paymentStatusDescription && (
        <Text
          style={{
            ...styles.smallText,
            color: theme.pageTextLight,
            marginTop: spacing.xs,
            textAlign: 'center',
          }}
        >
          {paymentStatusDescription}
        </Text>
      )}
    </View>
  );
}
