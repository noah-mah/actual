import React from 'react';
import type { CSSProperties } from 'react';

import { css } from '@emotion/css';

import { focusRing, gradient, reducedMotion } from './styles';
import { theme } from './theme';
import { radius } from './tokens';
import { View } from './View';

export type ToggleSize = 'small' | 'medium' | 'large';

type ToggleProps = {
  id: string;
  isOn: boolean;
  isDisabled?: boolean;
  /**
   * Small (28 × 16) fits compact rows such as menus and lists, medium
   * (42 × 24) suits settings forms, and large (56 × 32) gives touch targets
   * more room. Defaults to small, the size closest to the original toggle, so
   * existing callers keep their row heights.
   */
  size?: ToggleSize;
  onToggle?: (isOn: boolean) => void;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
};

export const Toggle = ({
  id,
  isOn,
  isDisabled = false,
  size = 'small',
  onToggle,
  className,
  style,
  'aria-label': ariaLabel,
}: ToggleProps) => {
  const { width, height, inset, thumb } = sizes[size];

  return (
    <View style={style} className={className}>
      <input
        id={id}
        aria-label={ariaLabel}
        checked={isOn}
        disabled={isDisabled}
        onChange={e => onToggle?.(e.target.checked)}
        className={css({
          height: 0,
          width: 0,
          opacity: 0,
          '&:focus-visible + label': focusRing(theme.formInputBorderSelected),
        })}
        type="checkbox"
      />
      {/* oxlint-disable-next-line eslint-plugin-jsx-a11y(label-has-associated-control) */}
      <label
        data-toggle-container
        data-on={isOn}
        className={css(
          {
            display: 'flex',
            flexShrink: 0,
            alignItems: 'center',
            boxSizing: 'border-box',
            position: 'relative',
            width,
            height,
            borderRadius: radius.pill,
            cursor: isDisabled ? 'default' : 'pointer',
          },
          isOn
            ? {
                backgroundColor: theme.checkboxToggleBackgroundSelected,
                backgroundImage: gradient(
                  theme.checkboxToggleBackgroundSelectedTop,
                  theme.checkboxToggleBackgroundSelected,
                ),
                boxShadow: `inset 0 1px 0 ${theme.checkboxToggleHighlightSelected}, inset 0 0 0 1px ${theme.checkboxToggleBorderSelected}`,
              }
            : {
                backgroundColor: theme.checkboxToggleBackground,
                boxShadow: `inset 0 0 0 1px ${theme.checkboxToggleBorder}`,
              },
          isDisabled && { opacity: 0.5 },
        )}
        htmlFor={id}
      >
        <span
          data-toggle
          data-on={isOn}
          className={css({
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            position: 'absolute',
            top: '50%',
            // The on position is relative to the track's right edge, so the
            // thumb still lands flush when a caller resizes the track or thumb
            // through the data attributes.
            left: isOn ? `calc(100% - ${inset}px)` : inset,
            transform: isOn ? 'translate(-100%, -50%)' : 'translateY(-50%)',
            width: thumb,
            height: thumb,
            borderRadius: radius.pill,
            backgroundColor: theme.checkboxToggleThumb,
            backgroundImage: gradient(
              [theme.checkboxToggleThumb, '43%'],
              theme.checkboxToggleThumbShade,
            ),
            boxShadow: `0 1px 2px ${theme.checkboxToggleThumbShadow}`,
            transition: 'left 200ms ease, transform 200ms ease',
            [reducedMotion]: {
              transition: 'none',
            },
          })}
        >
          <span
            className={css(
              {
                // Paper sizes the dot at 5/12 of the thumb in every size.
                width: '41.667%',
                height: '41.667%',
                borderRadius: radius.pill,
              },
              isOn
                ? {
                    backgroundColor: theme.checkboxToggleBackgroundSelected,
                    backgroundImage: gradient(
                      theme.checkboxToggleIndicatorSelected,
                      theme.checkboxToggleBackgroundSelectedTop,
                    ),
                    boxShadow: `inset 0 0 0 0.5px ${theme.checkboxToggleIndicatorSelected}`,
                  }
                : {
                    backgroundColor: theme.checkboxToggleIndicator,
                    boxShadow: `inset 0 0 0 0.5px ${theme.checkboxToggleBorder}`,
                  },
            )}
          />
        </span>
      </label>
    </View>
  );
};

const sizes: Record<
  ToggleSize,
  { width: number; height: number; inset: number; thumb: number }
> = {
  small: { width: 28, height: 16, inset: 2, thumb: 12 },
  medium: { width: 42, height: 24, inset: 3, thumb: 18 },
  large: { width: 56, height: 32, inset: 4, thumb: 24 },
};
