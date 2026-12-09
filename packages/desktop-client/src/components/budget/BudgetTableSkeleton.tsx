import { Trans, useTranslation } from 'react-i18next';

import { Skeleton } from '@actual-app/components/skeleton';
import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { useGlobalPref } from '#hooks/useGlobalPref';

import {
  budgetSidebarWidth,
  cardSurface,
  categoryNameIndent,
  secondaryLabelStyle,
} from './styles';
import { useBudgetRowHeight } from './useBudgetRowDensity';

// Widths cycle so the placeholder rows don't look stamped out.
const ROWS = [
  { group: true, name: 120 },
  { group: false, name: 96 },
  { group: false, name: 72 },
  { group: false, name: 108 },
  { group: true, name: 88 },
  { group: false, name: 116 },
  { group: false, name: 80 },
];

const COLUMNS = [
  { label: <Trans>Budgeted</Trans>, width: 56 },
  { label: <Trans>Spent</Trans>, width: 56 },
  { label: <Trans>Balance</Trans>, width: 48 },
];

// The real page pads by 8px and the table by another 5px.
const PAGE_INSET = spacing.sm + 5;
// Category names indent past the group chevron, plus the table cell's 5px
// padding.
const CATEGORY_INDENT = categoryNameIndent + 5;

// Shown in place of the budget page until its data has loaded. It draws the
// table's card, header band and rows at the real widths and heights; the
// month summaries above the table appear once the data arrives.
export function BudgetTableSkeleton() {
  const { t } = useTranslation();
  const rowHeight = useBudgetRowHeight();
  const [categoryExpandedStatePref] = useGlobalPref('categoryExpandedState');
  const sidebarWidth = budgetSidebarWidth(categoryExpandedStatePref ?? 0);

  return (
    <View
      role="status"
      aria-label={t('Loading budget')}
      style={{
        ...styles.page,
        padding: `${PAGE_INSET}px ${PAGE_INSET}px 0`,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          backgroundColor: theme.budgetCurrentMonth,
          ...cardSurface,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingTop: spacing.sm,
            paddingBottom: spacing.sm,
            backgroundColor: theme.tableRowHeaderBackground,
            borderBottom: '1px solid ' + theme.tableBorder,
            ...secondaryLabelStyle,
          }}
        >
          <View style={{ width: sidebarWidth, paddingLeft: spacing.sm }}>
            <Trans>Category</Trans>
          </View>
          {COLUMNS.map(({ label, width }, column) => (
            <View
              key={column}
              style={{
                flex: 1,
                alignItems: 'flex-end',
                gap: spacing.xs,
                paddingRight: spacing.md,
              }}
            >
              {label}
              <Skeleton width={width} height={14} />
            </View>
          ))}
        </View>
        {ROWS.map(({ group, name }, index) => (
          <View
            key={index}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              height: rowHeight,
              ...(index < ROWS.length - 1 && {
                borderBottom: '1px solid ' + theme.tableBorder,
              }),
            }}
          >
            <View
              style={{
                width: sidebarWidth,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                paddingLeft: group ? spacing.md : CATEGORY_INDENT,
              }}
            >
              {group && <Skeleton width={12} height={12} shape="block" />}
              <Skeleton width={name} />
            </View>
            {COLUMNS.map(({ width }, column) => (
              <View
                key={column}
                style={{
                  flex: 1,
                  alignItems: 'flex-end',
                  paddingRight: spacing.md,
                }}
              >
                <Skeleton width={width} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}
