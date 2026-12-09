import { css, cx, keyframes } from '@emotion/css';

import type { CSSProperties } from './styles';
import { theme } from './theme';
import { radius } from './tokens';

type SkeletonProps = {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  // Pill bars stand in for text; a small radius suits icons and avatars.
  shape?: 'bar' | 'block';
  className?: string;
  style?: CSSProperties;
};

const pulse = keyframes({
  '0%, 100%': { opacity: 1 },
  '50%': { opacity: 0.55 },
});

// A placeholder shape shown while content loads. Size it like the content
// that will replace it so nothing moves when the data arrives.
export function Skeleton({
  width = '100%',
  height = 10,
  shape = 'bar',
  className,
  style,
}: SkeletonProps) {
  return (
    <span
      aria-hidden
      className={cx(
        css({
          display: 'block',
          flexShrink: 0,
          width,
          height,
          borderRadius: shape === 'bar' ? radius.pill : radius.sm,
          backgroundColor: theme.border,
          animation: `${pulse} 1.6s ease-in-out infinite`,
          '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
          },
          ...style,
        }),
        className,
      )}
    />
  );
}
