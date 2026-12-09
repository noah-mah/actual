import type { ReactNode } from 'react';

import { css, cx } from '@emotion/css';

import { styles } from './styles';
import type { CSSProperties } from './styles';
import { theme } from './theme';
import { radius } from './tokens';

export type PillVariant = 'error' | 'warning';

type PillProps = {
  variant: PillVariant;
  // Leading glyph, such as a goal ring. It sits 4px before the text.
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

const variantStyles: Record<PillVariant, CSSProperties> = {
  error: {
    backgroundColor: theme.errorBackground,
    color: theme.errorText,
  },
  warning: {
    backgroundColor: theme.warningBackground,
    color: theme.warningText,
  },
};

// A compact status chip for short values, such as an overspent balance.
// Text keeps tabular figures so amounts line up with the column around it.
export function Pill({ variant, icon, children, className, style }: PillProps) {
  return (
    <span
      className={cx(
        css({
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          flexShrink: 0,
          height: 22,
          paddingLeft: icon ? 4 : 6,
          paddingRight: 6,
          borderRadius: radius.pill,
          ...styles.smallText,
          fontWeight: 500,
          ...styles.tnum,
          whiteSpace: 'nowrap',
          ...variantStyles[variant],
          ...style,
        }),
        className,
      )}
    >
      {children}
      {icon && (
        // Drawn first but placed after the text in the DOM, so assistive
        // tech reads the value before its status icon.
        <span className={css({ display: 'inline-flex', order: -1 })}>
          {icon}
        </span>
      )}
    </span>
  );
}
