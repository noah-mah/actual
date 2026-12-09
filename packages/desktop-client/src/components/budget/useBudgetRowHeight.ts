import { useSyncedPref } from '#hooks/useSyncedPref';

export type BudgetRowDensity = 'comfortable' | 'compact';

export const BUDGET_ROW_HEIGHT: Record<BudgetRowDensity, number> = {
  comfortable: 40,
  compact: 32,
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

export function useBudgetRowHeight(): number {
  const [density] = useBudgetRowDensity();
  return BUDGET_ROW_HEIGHT[density];
}
