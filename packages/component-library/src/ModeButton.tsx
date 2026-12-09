import type { ReactNode } from 'react';

import { css } from '@emotion/css';

import { Button } from '#Button';
import type { CSSProperties } from '#styles';
import { theme } from '#theme';
import { radius } from '#tokens';

type ModeButtonProps = {
  selected: boolean;
  children: ReactNode;
  style?: CSSProperties;
  onSelect: () => void;
};

export function ModeButton({
  selected,
  children,
  style,
  onSelect,
}: ModeButtonProps) {
  return (
    <Button
      variant="bare"
      className={css({
        minHeight: 32,
        padding: '0 10px',
        border: '1px solid transparent',
        borderRadius: radius.buttonSm,
        fontSize: 'inherit',
        ...style,
        ...(selected && {
          backgroundColor: theme.accentSubtle,
          borderColor: theme.border,
          color: theme.accentSubtleText,
          '&[data-hovered]': {
            backgroundColor: theme.buttonModeHoverGradientStart,
            backgroundImage: `linear-gradient(in oklab 180deg, ${theme.buttonModeHoverGradientStart} 0%, ${theme.buttonModeHoverGradientEnd} 100%)`,
          },
          '&[data-pressed]': {
            backgroundColor: theme.buttonModePressedFill,
            backgroundImage: 'none',
          },
        }),
      })}
      onPress={onSelect}
    >
      {children}
    </Button>
  );
}
