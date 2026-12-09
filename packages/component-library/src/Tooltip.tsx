import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { Tooltip as AriaTooltip, TooltipTrigger } from 'react-aria-components';

import { OverlayCaret } from './OverlayCaret';
import { styles } from './styles';
import type { CSSProperties } from './styles';
import { theme } from './theme';
import { radius, spacing } from './tokens';
import { View } from './View';

/**
 * `compact` (the default) suits short labels; `medium` suits a longer hint.
 */
export type TooltipSize = 'compact' | 'medium';

type TooltipProps = Partial<ComponentProps<typeof AriaTooltip>> & {
  children: ReactNode;
  content: ReactNode;
  triggerProps?: Partial<ComponentProps<typeof TooltipTrigger>>;
  disablePointerEvents?: boolean;
  shouldOpen?: () => boolean;
  size?: TooltipSize;
  /**
   * Draw a caret pointing at the trigger. The tooltip stops scrolling its own
   * overflow while the caret shows.
   */
  showArrow?: boolean;
};

// Paper's Compact surface is `styles.tooltip`; Medium steps up the text,
// padding and radius.
const sizeStyles: Record<TooltipSize, CSSProperties> = {
  compact: {
    fontSize: 12,
    lineHeight: '16px',
  },
  medium: {
    fontSize: 14,
    lineHeight: '20px',
    padding: `${spacing.sm}px ${spacing.md}px`,
    borderRadius: radius.buttonMd,
  },
};

// Paper: 12 x 6 caret, with a 2 px gap between its tip and the trigger, so
// the tooltip sits 8 px from the trigger with or without it.
const CARET_WIDTH = 12;
const CARET_HEIGHT = 6;

export const Tooltip = ({
  children,
  content,
  triggerProps = {},
  disablePointerEvents = false,
  shouldOpen,
  size = 'compact',
  showArrow = false,
  style,
  ...props
}: TooltipProps) => {
  const triggerRef = useRef(null);
  const [isHovered, setIsHover] = useState(false);

  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);

  const handlePointerEnter = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }

    const timeout = setTimeout(() => {
      setIsHover(shouldOpen?.() ?? true);
    }, triggerProps.delay ?? 300);

    hoverTimeoutRef.current = timeout;
  }, [shouldOpen, triggerProps.delay]);

  const handlePointerLeave = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }

    closeTimeoutRef.current = setTimeout(() => {
      setIsHover(false);
    }, triggerProps.closeDelay ?? 0);
  }, [triggerProps.closeDelay]);

  // Force closing the tooltip whenever the disablement state changes
  useEffect(() => {
    setIsHover(false);
  }, [triggerProps.isDisabled]);

  return (
    <View
      style={{ minHeight: 'auto', flexShrink: 0, maxWidth: '100%' }}
      ref={triggerRef}
      onMouseEnter={handlePointerEnter}
      onMouseLeave={handlePointerLeave}
    >
      <TooltipTrigger
        isOpen={isHovered && !triggerProps.isDisabled}
        {...triggerProps}
      >
        {children}

        <AriaTooltip
          triggerRef={triggerRef}
          offset={spacing.sm}
          {...props}
          style={renderProps => ({
            ...styles.tooltip,
            ...sizeStyles[size],
            ...(disablePointerEvents && { pointerEvents: 'none' }),
            // Callers' styles still win, as before, but now merge with the
            // size instead of replacing the whole surface.
            ...(typeof style === 'function' ? style(renderProps) : style),
            // A scroll container would clip the caret, which sits outside.
            ...(showArrow && { overflow: 'visible' }),
          })}
        >
          {showArrow && (
            <OverlayCaret
              width={CARET_WIDTH}
              height={CARET_HEIGHT}
              fill={theme.tooltipBackground}
              stroke={theme.tooltipBorder}
            />
          )}
          {content}
        </AriaTooltip>
      </TooltipTrigger>
    </View>
  );
};
