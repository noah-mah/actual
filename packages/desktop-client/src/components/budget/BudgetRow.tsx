import type { ComponentProps } from 'react';

import { theme } from '@actual-app/components/theme';
import * as monthUtils from '@actual-app/core/shared/months';

import { Row } from '#components/table';

import { useBudgetRowHeight } from './useBudgetRowDensity';

// Rows set these variables on hover and while a cell in the row is being
// edited. Cells read them, so the tint covers the sidebar and every month
// column without an overlay.
const TINT_VARIABLE = '--budget-row-tint';
const FIELD_VARIABLE = '--budget-row-field';

export function budgetRowBackground(fallback: string) {
  return `var(${TINT_VARIABLE}, ${fallback})`;
}

// A month cell's background: the current month is lighter than the others,
// and the row's tint wins over both.
export function budgetMonthBackground(month: string) {
  return budgetRowBackground(
    monthUtils.isCurrentMonth(month)
      ? theme.budgetCurrentMonth
      : theme.budgetOtherMonth,
  );
}

// The budgeted amount shows a field background while its row is hovered,
// so the cell reads as editable before it is clicked.
export const budgetRowFieldBackground = `var(${FIELD_VARIABLE}, transparent)`;

type BudgetRowProps = ComponentProps<typeof Row> & {
  // Category rows tint on hover; group rows don't.
  interactive?: boolean;
  selected?: boolean;
};

export function BudgetRow({
  interactive = false,
  selected = false,
  style,
  ...props
}: BudgetRowProps) {
  const height = useBudgetRowHeight();

  return (
    <Row
      height={height}
      style={{
        ...(interactive && {
          '&:hover': {
            [TINT_VARIABLE]: theme.tableRowBackgroundHover,
            [FIELD_VARIABLE]: theme.inputBackground,
          },
        }),
        // An inset ring, so focusing a control in the row never shifts it.
        // Text inputs match :focus-visible even when clicked, and editing
        // already shows the selected tint and the Input's own focus ring.
        '&:has(:focus-visible:not(input))::after': {
          content: '""',
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none',
          boxShadow: `inset 0 0 0 2px ${theme.accentSubtleText}`,
        },
        ...(selected && {
          [TINT_VARIABLE]: theme.tableRowBackgroundHighlight,
          '&:hover': {
            [TINT_VARIABLE]: theme.tableRowBackgroundHighlight,
          },
        }),
        ...style,
      }}
      {...props}
    />
  );
}
