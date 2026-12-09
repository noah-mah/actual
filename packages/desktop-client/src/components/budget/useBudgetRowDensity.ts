import { radius, spacing } from '@actual-app/components/tokens';

import { useSyncedPref } from '#hooks/useSyncedPref';

export type BudgetRowDensity = 'comfortable' | 'compact';

type BudgetRowMetrics = {
  rowHeight: number;
  // The amount field's height inside a row: a Small Input in comfortable
  // rows, a 26px field in compact ones.
  fieldHeight: number;
};

const ROW_METRICS: Record<BudgetRowDensity, BudgetRowMetrics> = {
  comfortable: { rowHeight: 40, fieldHeight: 32 },
  compact: { rowHeight: 32, fieldHeight: 26 },
};

// Every table cell draws a 1px border above and below its content.
const CELL_BORDERS = 2;
// The Input draws a 1px border inside the field's padding.
const INPUT_BORDER = 1;
const FIELD_PADDING_X = spacing.sm;

export function useBudgetRowDensity(): [
  BudgetRowDensity,
  (density: BudgetRowDensity) => void,
] {
  const [pref, setPref] = useSyncedPref('budget-row-density');
  const density: BudgetRowDensity =
    pref === 'compact' ? 'compact' : 'comfortable';
  return [density, setPref];
}

export function useBudgetRowHeight(): number {
  const [density] = useBudgetRowDensity();
  return ROW_METRICS[density].rowHeight;
}

// Styles for the budgeted amount: the resting value and the Input that
// replaces it while editing. Both fill the field box centred in the row, and
// the typed amount lines up with the resting one.
export function useBudgetAmountFieldStyles() {
  const [density] = useBudgetRowDensity();
  const { rowHeight, fieldHeight } = ROW_METRICS[density];
  const margin = `${(rowHeight - CELL_BORDERS - fieldHeight) / 2}px ${spacing.xs}px`;

  return {
    value: {
      margin,
      padding: `0 ${FIELD_PADDING_X}px`,
      borderRadius: radius.buttonSm,
    },
    input: {
      margin,
      height: fieldHeight,
      padding: `0 ${FIELD_PADDING_X - INPUT_BORDER}px`,
      borderRadius: radius.buttonSm,
    },
  };
}
