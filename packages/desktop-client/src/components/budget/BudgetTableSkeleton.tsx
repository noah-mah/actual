import { useTranslation } from 'react-i18next';

import { Skeleton } from '@actual-app/components/skeleton';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { useGlobalPref } from '#hooks/useGlobalPref';

import { RenderMonths } from './RenderMonths';
import { budgetSidebarWidth, cardSurface, categoryNameIndent } from './styles';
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

const widths = [56, 56, 48];
// Category names indent past the group chevron, plus the table cell's 5px
// padding.
const CATEGORY_INDENT = categoryNameIndent + 5;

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
        backgroundColor: theme.budgetCurrentMonth,
        ...cardSurface,
        borderTop: 0,
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0,
        overflow: 'hidden',
      }}
    >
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
          <RenderMonths>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
            >
              {widths.map((width, column) => (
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
          </RenderMonths>
        </View>
      ))}
    </View>
  );
}
