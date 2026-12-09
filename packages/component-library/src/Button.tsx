import React, { Children, forwardRef, isValidElement } from 'react';
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from 'react';
import { Button as ReactAriaButton } from 'react-aria-components';

import { css, cx, keyframes } from '@emotion/css';

import { styles } from './styles';
import { theme } from './theme';
import { componentSizeText, radius, spacing, tokens } from './tokens';
import type { ComponentSize } from './tokens';
import { View } from './View';

type ButtonVariant =
  | 'normal'
  | 'primary'
  | 'bare'
  | 'ghost'
  | 'delete'
  | 'menu'
  | 'menuSelected';

type StyleObject = Record<string, unknown>;

type VariantStyle = {
  rest: StyleObject;
  hovered?: StyleObject;
  pressed?: StyleObject;
  disabled: StyleObject;
  focusRing: string;
  // Paper scales Normal, Primary, Ghost and Delete to 98% on press. Bare and
  // the sidebar menu buttons keep their size.
  scalesOnPress: boolean;
};

// Paper draws every gradient top to bottom, mixed in Oklab. Browsers without
// `in oklab` drop the image and keep the solid first stop underneath.
function gradient(...stops: Array<string | [string, string]>) {
  const list = stops
    .map((stop, index) => {
      if (Array.isArray(stop)) {
        return `${stop[0]} ${stop[1]}`;
      }
      return `${stop} ${index === 0 ? '0%' : '100%'}`;
    })
    .join(', ');
  return `linear-gradient(in oklab 180deg, ${list})`;
}

function gradientFill(...stops: Array<string | [string, string]>) {
  const first = stops[0];
  return {
    backgroundColor: Array.isArray(first) ? first[0] : first,
    backgroundImage: gradient(...stops),
  };
}

const contactShadow = `0 1px 2px ${theme.buttonNormalContactShadow}`;
const menuPressedShadow = `inset 0 1px 3px ${theme.buttonNormalShadow}`;

const variantStyles: Record<ButtonVariant, VariantStyle> = {
  normal: {
    rest: {
      backgroundColor: theme.buttonNormalRestBackground,
      borderColor: theme.border,
      color: theme.buttonNormalText,
      boxShadow: contactShadow,
    },
    hovered: {
      backgroundColor: theme.buttonNormalBackgroundHover,
      borderColor: theme.buttonNormalBorderHover,
    },
    pressed: {
      backgroundColor: theme.buttonNormalBackgroundPressed,
      borderColor: theme.buttonNormalBorderPressed,
    },
    disabled: {
      backgroundColor: theme.buttonNormalDisabledFill,
      borderColor: theme.border,
      color: theme.buttonNormalDisabledText,
    },
    focusRing: theme.accentSubtleText,
    scalesOnPress: true,
  },
  primary: {
    rest: {
      ...gradientFill(
        theme.buttonPrimaryGradientHoverEnd,
        theme.buttonPrimaryGradientEnd,
      ),
      color: theme.buttonPrimaryText,
      boxShadow: contactShadow,
    },
    hovered: gradientFill(
      theme.buttonPrimaryGradientHoverStart,
      [theme.buttonPrimaryGradientHoverMiddle, '24%'],
      theme.buttonPrimaryGradientHoverEnd,
    ),
    pressed: gradientFill(
      theme.buttonPrimaryGradientPressedStart,
      theme.buttonPrimaryGradientPressedEnd,
    ),
    disabled: {
      ...gradientFill(
        theme.buttonPrimaryDisabledFillStart,
        theme.buttonPrimaryDisabledFillEnd,
      ),
      color: theme.buttonPrimaryDisabledRestText,
    },
    focusRing: theme.accentSubtleText,
    scalesOnPress: true,
  },
  bare: {
    rest: {
      backgroundColor: theme.buttonBareBackground,
      color: theme.buttonBareText,
    },
    hovered: { backgroundColor: theme.buttonBareBackgroundHover },
    pressed: { backgroundColor: theme.buttonBareBackgroundActive },
    disabled: {
      backgroundColor: theme.buttonBareDisabledBackground,
      color: theme.buttonBareDisabledText,
    },
    focusRing: theme.accentSubtleText,
    scalesOnPress: false,
  },
  ghost: {
    rest: {
      backgroundColor: theme.buttonGhostBackground,
      color: theme.buttonGhostText,
    },
    hovered: {
      backgroundColor: theme.buttonGhostBackgroundHover,
      color: theme.buttonGhostTextHover,
    },
    pressed: {
      backgroundColor: theme.buttonGhostBackgroundPressed,
      color: theme.buttonGhostTextPressed,
    },
    disabled: {
      backgroundColor: theme.buttonGhostDisabledBackground,
      color: theme.buttonGhostDisabledText,
    },
    focusRing: theme.accentSubtleText,
    scalesOnPress: true,
  },
  delete: {
    rest: {
      ...gradientFill(
        theme.buttonDangerGradientHoverEnd,
        theme.buttonDangerGradientEnd,
      ),
      color: theme.buttonDangerText,
      boxShadow: contactShadow,
    },
    hovered: gradientFill(
      theme.buttonDangerGradientHoverStart,
      [theme.buttonDangerGradientHoverMiddle, '24%'],
      theme.buttonDangerGradientHoverEnd,
    ),
    pressed: gradientFill(
      theme.buttonDangerGradientPressedStart,
      theme.buttonDangerGradientPressedEnd,
    ),
    disabled: {
      ...gradientFill(
        theme.buttonDangerDisabledFillStart,
        theme.buttonDangerDisabledGradientEnd,
      ),
      color: theme.buttonDangerDisabledText,
    },
    focusRing: theme.accentSubtleText,
    scalesOnPress: true,
  },
  menu: {
    rest: {
      backgroundColor: theme.buttonMenuBackground,
      borderColor: theme.buttonMenuBorder,
      color: theme.buttonMenuText,
    },
    hovered: {
      backgroundColor: theme.buttonMenuBackgroundHover,
      color: theme.buttonMenuTextHover,
    },
    pressed: {
      backgroundColor: theme.buttonMenuBackgroundHover,
      color: theme.buttonMenuText,
      boxShadow: menuPressedShadow,
    },
    disabled: {
      backgroundColor: theme.sidebarBackground,
      borderColor: theme.sidebarBorder,
      color: theme.sidebarTextMuted,
    },
    focusRing: theme.sidebarItemAccentSelected,
    scalesOnPress: false,
  },
  menuSelected: {
    rest: {
      backgroundColor: theme.buttonMenuSelectedBackground,
      borderColor: theme.buttonMenuSelectedBorder,
      color: theme.buttonMenuSelectedText,
    },
    hovered: { backgroundColor: theme.buttonMenuSelectedBackgroundHover },
    pressed: {
      backgroundColor: theme.buttonMenuSelectedPressedFill,
      boxShadow: menuPressedShadow,
    },
    disabled: {
      backgroundColor: theme.sidebarControlBackground,
      borderColor: theme.sidebarBorder,
      color: theme.sidebarTextMuted,
    },
    focusRing: theme.sidebarItemAccentSelected,
    scalesOnPress: false,
  },
};

type ButtonSizeValues = {
  height: number;
  paddingX: number;
  fontSize: number;
  lineHeight: string;
  borderRadius: number;
};

// Paper's size scale: 24, 32, 36 and 40 px tall buttons.
const buttonSizes: Record<ComponentSize, ButtonSizeValues> = {
  small: {
    height: 24,
    paddingX: spacing.sm,
    fontSize: 12,
    lineHeight: '16px',
    borderRadius: radius.sm,
  },
  medium: {
    height: 32,
    paddingX: 10,
    fontSize: 13,
    lineHeight: '18px',
    borderRadius: radius.buttonSm,
  },
  large: {
    height: 36,
    paddingX: spacing.md,
    fontSize: 13,
    lineHeight: '18px',
    borderRadius: radius.buttonMd,
  },
  'extra-large': {
    height: 40,
    paddingX: spacing.md,
    fontSize: 14,
    lineHeight: '20px',
    borderRadius: radius.buttonMd,
  },
};

// Large and extra-large keep the bigger mobile text they had before, since
// Paper only shows desktop sizes.
const narrowTextSizes: ComponentSize[] = ['large', 'extra-large'];

function getSizeStyles(size: ComponentSize, isIconOnly: boolean): StyleObject {
  const { height, paddingX, fontSize, lineHeight, borderRadius } =
    buttonSizes[size];
  const narrowText = narrowTextSizes.includes(size)
    ? componentSizeText[size].narrow
    : null;

  return {
    minHeight: height,
    paddingBlock: 0,
    paddingInline: isIconOnly ? 0 : paddingX,
    ...(isIconOnly ? { width: height, height } : null),
    borderRadius,
    fontSize: narrowText?.fontSize ?? fontSize,
    lineHeight: narrowText?.lineHeight ?? lineHeight,
    ...(narrowText && {
      [`@media (min-width: ${tokens.breakpoint_small})`]: {
        fontSize,
        lineHeight,
      },
    }),
  };
}

function getUnsizedStyles(variant: ButtonVariant): StyleObject {
  switch (variant) {
    case 'bare':
      return { padding: 5, borderRadius: radius.sm };
    case 'menu':
    case 'menuSelected':
      return {
        padding: '5px 10px',
        minHeight: 32,
        borderRadius: radius.buttonSm,
      };
    default:
      return { padding: '5px 10px', borderRadius: radius.buttonSm };
  }
}

// An icon-only button has one element child and an accessible name, which
// Paper asks every icon-only button to have.
function isIconOnlyButton(children: ReactNode, ariaLabel: unknown) {
  if (ariaLabel == null) {
    return false;
  }
  const items = Children.toArray(children);
  return items.length === 1 && isValidElement(items[0]);
}

function getButtonClassName({
  variant,
  isDisabled,
  size,
  bounce,
  isIconOnly,
}: {
  variant: ButtonVariant;
  isDisabled: boolean;
  size: ComponentSize | undefined;
  bounce: boolean;
  isIconOnly: boolean;
}) {
  const style = variantStyles[variant];
  const hasBorder = variant !== 'bare' || size != null;
  const scalesOnPress = bounce && style.scalesOnPress;

  return css({
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    margin: 0,
    overflow: 'hidden',
    display: 'flex',
    border: hasBorder ? '1px solid transparent' : 'none',
    backgroundOrigin: 'border-box',
    transition: 'transform 80ms ease-out',
    WebkitAppRegion: 'no-drag',
    ...styles.smallText,
    fontWeight: 500,
    ...(size ? getSizeStyles(size, isIconOnly) : getUnsizedStyles(variant)),
    ...(isDisabled ? style.disabled : style.rest),
    '&[data-hovered]': { cursor: 'pointer', ...style.hovered },
    '&[data-pressed]': {
      ...style.pressed,
      ...(scalesOnPress && { transform: 'scale(0.98)' }),
    },
    '&[data-focus-visible]': {
      outline: `2px solid ${style.focusRing}`,
      outlineOffset: 2,
    },
    '@media (prefers-reduced-motion: reduce)': {
      transition: 'none',
      '&[data-pressed]': { transform: 'none' },
    },
  });
}

type ButtonProps = Omit<
  ComponentPropsWithoutRef<typeof ReactAriaButton>,
  'size'
> & {
  variant?: ButtonVariant;
  size?: ComponentSize;
  bounce?: boolean;
  children?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (props, ref) => {
    const {
      children,
      variant = 'normal',
      bounce = true,
      size,
      ...restProps
    } = props;

    const defaultButtonClassName = getButtonClassName({
      variant,
      isDisabled: Boolean(props.isDisabled),
      size,
      bounce,
      isIconOnly: isIconOnlyButton(children, props['aria-label']),
    });

    const className = restProps.className;

    return (
      <ReactAriaButton
        ref={ref}
        {...restProps}
        className={
          typeof className === 'function'
            ? renderProps => cx(defaultButtonClassName, className(renderProps))
            : cx(defaultButtonClassName, className)
        }
      >
        {children}
      </ReactAriaButton>
    );
  },
);

Button.displayName = 'Button';

type ButtonWithLoadingProps = ButtonProps & {
  isLoading?: boolean;
};

const spin = keyframes({
  from: { transform: 'rotate(0deg)' },
  to: { transform: 'rotate(360deg)' },
});

const spinnerClassName = css({
  display: 'block',
  flexShrink: 0,
  animationName: spin,
  animationDuration: '0.8s',
  animationTimingFunction: 'linear',
  animationIterationCount: 'infinite',
  '@media (prefers-reduced-motion: reduce)': {
    animationDuration: '2.4s',
  },
});

const spinnerTrackStyle: CSSProperties = { opacity: 0.28 };

export const ButtonWithLoading = forwardRef<
  HTMLButtonElement,
  ButtonWithLoadingProps
>((props, ref) => {
  const { isLoading, children, style, ...buttonProps } = props;
  return (
    <Button
      {...buttonProps}
      ref={ref}
      style={buttonRenderProps => ({
        position: 'relative',
        ...(typeof style === 'function' ? style(buttonRenderProps) : style),
      })}
    >
      {isLoading && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Paper's spinner: a faint track with a half-circle arc. */}
          <svg
            className={spinnerClassName}
            width={20}
            height={20}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx={12} cy={12} r={8} style={spinnerTrackStyle} />
            <path d="M12 4a8 8 0 0 1 8 8 8 8 0 0 1-8 8" />
          </svg>
        </View>
      )}
      <View
        style={{
          opacity: isLoading ? 0 : 1,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        {children}
      </View>
    </Button>
  );
});

ButtonWithLoading.displayName = 'ButtonWithLoading';
