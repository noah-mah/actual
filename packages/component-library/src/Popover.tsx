import { useEffect, useRef } from 'react';
import type { ComponentProps } from 'react';
import { Popover as ReactAriaPopover } from 'react-aria-components';

import { css } from '@emotion/css';

import { OverlayCaret } from './OverlayCaret';
import { styles } from './styles';
import { theme } from './theme';
import { radius, spacing } from './tokens';

type PopoverProps = ComponentProps<typeof ReactAriaPopover> & {
  /**
   * Draw an arrow from the panel to its trigger. Useful when the trigger is
   * small. The panel stops scrolling its own overflow while the arrow shows.
   */
  showArrow?: boolean;
};

// Paper: 16 x 8 arrow, with a 2 px gap between its tip and the trigger.
const ARROW_WIDTH = 16;
const ARROW_HEIGHT = 8;
const ARROW_GAP = spacing.xxs;

let safeAreaBoundary: HTMLElement | null = null;

/**
 * A hidden fixed element covering the part of the viewport outside the
 * device safe-area insets (e.g. the iOS status bar and home indicator).
 * Used as the popover boundary so react-aria keeps popovers clear of them.
 * On platforms without insets it simply matches the viewport.
 */
function getSafeAreaBoundary(): HTMLElement | undefined {
  if (typeof document === 'undefined' || !document.body) {
    return undefined;
  }
  if (!safeAreaBoundary?.isConnected) {
    safeAreaBoundary = document.createElement('div');
    safeAreaBoundary.setAttribute('aria-hidden', 'true');
    safeAreaBoundary.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;' +
      'top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);' +
      'left:env(safe-area-inset-left);right:env(safe-area-inset-right);';
    document.body.appendChild(safeAreaBoundary);
  }
  return safeAreaBoundary;
}

export const Popover = ({
  style = {},
  shouldCloseOnInteractOutside,
  showArrow = false,
  children,
  ...props
}: PopoverProps) => {
  const ref = useRef<HTMLElement>(null);

  const { isNonModal, isOpen, onOpenChange } = props;

  // Non-modal popovers close when focus leaves them. The listener is removed
  // on close and re-added when its inputs change, so it never piles up.
  useEffect(() => {
    const element = ref.current;
    if (!isNonModal || !isOpen || !element) return;

    const handleFocusOut = (e: FocusEvent) => {
      if (!element.contains(e.relatedTarget as Node)) {
        onOpenChange?.(false);
      }
    };

    element.addEventListener('focusout', handleFocusOut);
    return () => element.removeEventListener('focusout', handleFocusOut);
  }, [isNonModal, isOpen, onOpenChange]);

  return (
    <ReactAriaPopover
      data-popover
      ref={ref}
      placement="bottom end"
      // 8 px between the panel and its trigger; the arrow sits in a wider gap.
      offset={showArrow ? ARROW_HEIGHT + ARROW_GAP : spacing.sm}
      boundaryElement={getSafeAreaBoundary()}
      className={css({
        ...styles.lightScrollbar,
        backgroundColor: theme.menuBackground,
        color: theme.menuItemText,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.menuBorder,
        borderRadius: radius.sheet,
        ...styles.shadowOverlay,
        overflow: 'auto',
        padding: 0,
        userSelect: 'none',
        ...style,
        // A scroll container would clip the arrow, which sits outside the box.
        ...(showArrow && { overflow: 'visible' }),
      })}
      shouldCloseOnInteractOutside={element => {
        if (shouldCloseOnInteractOutside) {
          return shouldCloseOnInteractOutside(element);
        }

        return true;
      }}
      {...props}
    >
      {showArrow
        ? renderProps => (
            <>
              <OverlayCaret
                width={ARROW_WIDTH}
                height={ARROW_HEIGHT}
                fill={theme.menuBackground}
                stroke={theme.menuBorder}
              />
              {typeof children === 'function'
                ? children(renderProps)
                : children}
            </>
          )
        : children}
    </ReactAriaPopover>
  );
};
