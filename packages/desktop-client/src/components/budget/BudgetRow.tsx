import React, { forwardRef } from 'react';
import type { ComponentProps } from 'react';

import { theme } from '@actual-app/components/theme';

import { Row } from '#components/table';

import { useBudgetRowHeight } from './useBudgetRowHeight';

// Rows set this variable on hover and while a cell in the row is being
// edited. Cells paint their background through `budgetRowBackground`, so the
// tint covers the sidebar and every month column without an overlay.
const TINT_VARIABLE = '--budget-row-tint';

export function budgetRowBackground(fallback: string) {
  return `var(${TINT_VARIABLE}, ${fallback})`;
}

type BudgetRowProps = ComponentProps<typeof Row> & {
  // Category rows tint on hover; group rows don't.
  interactive?: boolean;
  selected?: boolean;
};

export const BudgetRow = forwardRef<HTMLDivElement, BudgetRowProps>(
  function BudgetRow(
    { interactive = false, selected = false, style, ...props },
    ref,
  ) {
    const height = useBudgetRowHeight();

    return (
      <Row
        ref={ref}
        height={height}
        style={{
          ...(interactive && {
            '&:hover': { [TINT_VARIABLE]: theme.tableRowBackgroundHover },
          }),
          ...(selected && {
            [TINT_VARIABLE]: theme.tableRowBackgroundHighlight,
            '&:hover': { [TINT_VARIABLE]: theme.tableRowBackgroundHighlight },
          }),
          ...style,
        }}
        {...props}
      />
    );
  },
);
