// @ts-strict-ignore
import type {
  ComponentPropsWithoutRef,
  ComponentType,
  CSSProperties,
} from 'react';

import { SvgArrowThinRight } from '@actual-app/components/icons/v1';
import { Pill } from '@actual-app/components/pill';
import type { PillVariant } from '@actual-app/components/pill';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { css } from '@emotion/css';

import { CellValue, CellValueText } from '#components/spreadsheet/CellValue';
import {
  useCreditCardPaymentStatus,
  useCreditCardPaymentStatusDescription,
} from '#hooks/useCreditCardPaymentStatus';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useFormat } from '#hooks/useFormat';
import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import type { Binding } from '#spreadsheet';

import { GoalProgressRing } from './GoalProgressRing';
import { GoalStatus } from './GoalStatus';
import {
  getBalanceStatus,
  getGoalRingProgress,
  makeBalanceAmountStyle,
} from './util';

type CarryoverIndicatorProps = {
  style?: CSSProperties;
};

export function CarryoverIndicator({ style }: CarryoverIndicatorProps) {
  return (
    <View
      style={{
        marginLeft: 2,
        position: 'absolute',
        right: '-4px',
        alignSelf: 'center',
        justifyContent: 'center',
        top: 0,
        bottom: 0,
        ...style,
      }}
    >
      <SvgArrowThinRight
        width={style?.width || 7}
        height={style?.height || 7}
        style={style}
      />
    </View>
  );
}

type CellValueChildren = ComponentPropsWithoutRef<typeof CellValue>['children'];

type ChildrenWithClassName = (
  props: Parameters<CellValueChildren>[0] & {
    className: string;
  },
  /**
   * How much of the goal is funded, to draw the goal progress ring beside the
   * balance, or null when the balance has no ring: no goal, overspent or
   * already funded.
   */
  ringProgress: number | null,
) => ReturnType<CellValueChildren>;

type BalanceWithCarryoverProps = Omit<
  ComponentPropsWithoutRef<typeof CellValue>,
  'children' | 'binding'
> & {
  children?: ChildrenWithClassName;
  carryover: Binding<'envelope-budget' | 'tracking-budget', 'carryover'>;
  /**
   * Expense category balance binding is `leftover`,
   * while income category balance binding is `sum-amount`.
   */
  balance: Binding<
    'envelope-budget' | 'tracking-budget',
    'leftover' | 'sum-amount'
  >;
  goal: Binding<'envelope-budget' | 'tracking-budget', 'goal'>;
  budgeted: Binding<'envelope-budget' | 'tracking-budget', 'budget'>;
  longGoal: Binding<'envelope-budget' | 'tracking-budget', 'long-goal'>;
  isDisabled?: boolean;
  /**
   * Only tracking budgets use goals on income categories, so envelope budgets
   * ignore any goal left on one
   */
  isIncome?: boolean;
  shouldInlineGoalStatus?: boolean;
  CarryoverIndicator?: ComponentType<CarryoverIndicatorProps>;
  /**
   * The category being shown. When it is a credit card's payment category,
   * the balance shows whether enough is set aside to pay off the card.
   */
  categoryId?: string;
};

export function BalanceWithCarryover({
  carryover,
  balance,
  goal,
  budgeted,
  longGoal,
  isDisabled,
  isIncome,
  shouldInlineGoalStatus,
  CarryoverIndicator: CarryoverIndicatorComponent = CarryoverIndicator,
  categoryId,
  children,
  ...props
}: BalanceWithCarryoverProps) {
  const paymentStatus = useCreditCardPaymentStatus(categoryId);
  const carryoverValue = useSheetValue(carryover);
  const goalValue = useSheetValue(goal);
  const budgetedValue = useSheetValue(budgeted);
  const longGoalValue = useSheetValue(longGoal);
  const isGoalTemplatesEnabled = useFeatureFlag('goalTemplatesEnabled');
  const { decimalPlaces } = useFormat().currency;

  const [budgetType = 'envelope'] = useSyncedPref('budgetType');
  const canShowGoal =
    isGoalTemplatesEnabled && !(isIncome && budgetType !== 'tracking');
  // Long goals count the balance towards the goal, others the budgeted amount
  const getHave = (balanceValue: number) =>
    longGoalValue === 1 ? balanceValue : budgetedValue;

  const getRingProgress = (balanceValue: number) =>
    canShowGoal
      ? getGoalRingProgress(
          balanceValue,
          goalValue,
          getHave(balanceValue),
          decimalPlaces,
        )
      : null;

  // Like YNAB, a payment category that holds less than what is owed on the
  // card is underfunded. An overspent one shows as overspent instead.
  const isPaymentUnderfunded = !!paymentStatus && paymentStatus.underfunded > 0;

  const getBalanceAmountStyle = (balanceValue: number) =>
    isPaymentUnderfunded && balanceValue >= 0
      ? { color: theme.templateNumberUnderFunded }
      : makeBalanceAmountStyle(
          balanceValue,
          canShowGoal ? goalValue : null,
          getHave(balanceValue),
          decimalPlaces,
        );

  // Overspent and underfunded balances read as a status, so they sit in a
  // pill; other balances stay plain text.
  const getPillVariant = (balanceValue: number): PillVariant | null => {
    const status = getBalanceStatus(
      balanceValue,
      canShowGoal ? goalValue : null,
      getHave(balanceValue),
      decimalPlaces,
    );
    if (status === 'overspent') {
      return 'error';
    }
    if (status === 'underfunded' || isPaymentUnderfunded) {
      return 'warning';
    }
    return null;
  };

  const paymentStatusDescription =
    useCreditCardPaymentStatusDescription(categoryId);

  const getDefaultClassName = (balanceValue: number) =>
    css({
      ...getBalanceAmountStyle(balanceValue),
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      textAlign: 'right',
      ...(!isDisabled && {
        cursor: 'pointer',
        ':hover': { textDecoration: 'underline' },
      }),
    });

  return (
    <CellValue binding={balance} type="financial" {...props}>
      {({ type, name, value: balanceValue }) => {
        const ringProgress = getRingProgress(balanceValue);
        // Income shows what was received rather than a balance, so it stays
        // plain text.
        const pillVariant =
          children || isIncome ? null : getPillVariant(balanceValue);
        const ring = ringProgress != null && (
          <GoalProgressRing
            progress={ringProgress}
            size={pillVariant ? 12 : undefined}
            style={pillVariant ? undefined : { order: -1, marginRight: 4 }}
          />
        );
        return (
          <>
            <View
              title={paymentStatusDescription ?? undefined}
              style={{
                minHeight: 'auto',
                maxWidth: '100%',
                // Let a long amount give way to the ring rather than push it
                // out of the column
                ...(ringProgress != null && !children
                  ? { flexShrink: 1, minWidth: 0 }
                  : { flexShrink: 0 }),
              }}
            >
              {children ? (
                children(
                  {
                    type,
                    name,
                    value: balanceValue,
                    className: getDefaultClassName(balanceValue),
                  },
                  ringProgress,
                )
              ) : pillVariant ? (
                <Pill variant={pillVariant} icon={ring || undefined}>
                  <CellValueText
                    type={type}
                    name={name}
                    value={balanceValue}
                    className={css([
                      getDefaultClassName(balanceValue),
                      { color: 'inherit' },
                    ])}
                  />
                </Pill>
              ) : (
                <CellValueText
                  type={type}
                  name={name}
                  value={balanceValue}
                  className={getDefaultClassName(balanceValue)}
                />
              )}
            </View>
            {!children && !pillVariant && ring}

            {carryoverValue && (
              <CarryoverIndicatorComponent
                style={getBalanceAmountStyle(balanceValue)}
              />
            )}
            {shouldInlineGoalStatus && canShowGoal && goalValue != null && (
              <>
                <View
                  style={{
                    borderTop: '1px solid ' + theme.tableBorderSeparator,
                    width: '160px',
                    margin: '3px 0px',
                  }}
                />
                <GoalStatus
                  balance={balance}
                  goal={goal}
                  budgeted={budgeted}
                  longGoal={longGoal}
                />
              </>
            )}
          </>
        );
      }}
    </CellValue>
  );
}
