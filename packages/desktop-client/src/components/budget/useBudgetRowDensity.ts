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

export function useBudgetRowDensity(): [
  BudgetRowDensity,
  (density: BudgetRowDensity) => void,
] {
  const [pref, setPref] = useSyncedPref('budget-row-density');
  const density: BudgetRowDensity =
    pref === 'compact' ? 'compact' : 'comfortable';
  return [density, setPref];
}

export function useBudgetRowMetrics(): BudgetRowMetrics & {
  // Space above and below the amount field so it sits centred in the row.
  fieldMargin: number;
} {
  const [density] = useBudgetRowDensity();
  const { rowHeight, fieldHeight } = ROW_METRICS[density];
  return { rowHeight, fieldHeight, fieldMargin: (rowHeight - fieldHeight) / 2 };
}

export function useBudgetRowHeight(): number {
  return useBudgetRowMetrics().rowHeight;
}
