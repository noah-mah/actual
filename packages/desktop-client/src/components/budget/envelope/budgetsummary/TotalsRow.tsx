import type { ReactNode } from 'react';

import { Block } from '@actual-app/components/block';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { secondaryLabelStyle } from '#components/budget/styles';

type TotalsRowProps = {
  label: ReactNode;
  children: ReactNode;
};

// One label and value pair in a month summary, with the label in secondary
// text and the value aligned to the right edge.
export function TotalsRow({ label, children }: TotalsRowProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: spacing.lg,
      }}
    >
      <Block style={{ color: secondaryLabelStyle.color }}>{label}</Block>
      {children}
    </View>
  );
}
