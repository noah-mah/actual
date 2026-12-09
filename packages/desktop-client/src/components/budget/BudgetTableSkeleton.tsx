import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Skeleton } from '@actual-app/components/skeleton';
import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { cardSurface } from './cardSurface';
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

const AMOUNT_WIDTHS = [56, 56, 48];

// Shown in place of the budget table until its data has loaded. It keeps the
// table's card, header band and row height so nothing jumps when the real
// table replaces it.
export function BudgetTableSkeleton() {
  const { t } = useTranslation();
  const rowHeight = useBudgetRowHeight();

  return (
    <View
      role="status"
      aria-label={t('Loading budget')}
      style={{
        ...styles.page,
        paddingLeft: 13,
        paddingRight: 13,
        paddingTop: 13,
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
            height: 36,
            justifyContent: 'center',
            paddingLeft: 12,
            backgroundColor: theme.tableRowHeaderBackground,
            borderBottom: '1px solid ' + theme.tableBorder,
            color: theme.textSecondary,
            ...styles.smallText,
            fontWeight: 500,
          }}
        >
          <Trans>Category</Trans>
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
                width: 200,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingLeft: group ? 12 : 32,
              }}
            >
              {group && <Skeleton width={12} height={12} shape="block" />}
              <Skeleton width={name} />
            </View>
            {AMOUNT_WIDTHS.map((width, column) => (
              <View
                key={column}
                style={{ flex: 1, alignItems: 'flex-end', paddingRight: 12 }}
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
