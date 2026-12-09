import React, { useId } from 'react';
import type {
  ChangeEvent,
  ComponentPropsWithRef,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from 'react';
import { Input as ReactAriaInput } from 'react-aria-components';

import { css, cx } from '@emotion/css';

import { FormError } from './FormError';
import { useResponsive } from './hooks/useResponsive';
import { styles } from './styles';
import type { CSSProperties } from './styles';
import { theme } from './theme';
import { inputSizeControl, inputSizeText, radius, spacing } from './tokens';
import type { ComponentSize } from './tokens';

// The resting field chrome. Exported because a few composite fields
// (amount and search inputs) draw it on a wrapper around a bare Input.
// The 1px border is the resting outline; hover and focus add a 1px inset
// shadow on top of it, so the outline thickens inwards and the field
// never shifts.
export const baseInputStyle = {
  outline: 0,
  backgroundColor: theme.inputBackground,
  color: theme.formInputText,
  margin: 0,
  padding: 5,
  borderRadius: radius.buttonSm,
  border: '1px solid ' + theme.inputBorder,
};

const BORDER_WIDTH = 1;

function insetOutline(color: string) {
  return {
    borderColor: color,
    boxShadow: `inset 0 0 0 ${BORDER_WIDTH}px ${color}`,
  };
}

// State styles shared by the bare <input> and the adornment wrapper.
// Selectors are wrapped in :where() so they add no specificity: a
// caller's className still overrides them, as it did before the
// redesign (composite fields strip the chrome off their inner Input).
function getStateStyles({
  hover,
  focus,
  invalid,
  disabled,
}: {
  hover: string;
  focus: string;
  invalid: string;
  disabled: string;
}) {
  return {
    [`&:where(${hover})`]: insetOutline(theme.inputBorderHover),
    [`&:where(${focus})`]: insetOutline(theme.inputBorderFocused),
    [`&:where(${invalid})`]: {
      backgroundColor: theme.inputBackgroundInvalid,
      borderColor: theme.errorBorder,
      boxShadow: 'none',
    },
    [`&:where(${invalid}):where(${focus})`]: insetOutline(theme.errorBorder),
    [`&:where(${disabled})`]: {
      backgroundColor: theme.inputBackgroundDisabled,
      borderColor: theme.inputBorder,
      boxShadow: 'none',
      color: theme.inputTextDisabled,
    },
  };
}

const inputStateStyles = getStateStyles({
  hover: '[data-hovered]',
  focus: '[data-focused]',
  invalid: '[aria-invalid="true"]',
  disabled: '[data-disabled]',
});

const adornedFieldStateStyles = getStateStyles({
  hover: ':hover',
  focus: ':focus-within',
  invalid: '[data-invalid]',
  disabled: '[data-disabled]',
});

// Size metrics. Without a size, Input keeps today's compact metrics
// (5px padding, 13px text) so dense callers such as table cells keep
// their row height. An explicit size sets a minimum height, 12px side
// padding and the 14/20 form-input text.
function getSizeStyles(size?: ComponentSize) {
  if (size == null) {
    return { padding: 5, ...styles.smallText };
  }

  const { minHeight, paddingX, borderRadius } = inputSizeControl[size];
  const paddingY =
    (minHeight - parseInt(inputSizeText.lineHeight) - BORDER_WIDTH * 2) / 2;

  return {
    minHeight,
    padding: `${paddingY}px ${paddingX}px`,
    borderRadius,
    ...inputSizeText,
  };
}

function buildPerSize<T>(build: (size?: ComponentSize) => T) {
  return {
    default: build(),
    small: build('small'),
    medium: build('medium'),
    large: build('large'),
    'extra-large': build('extra-large'),
  } satisfies Record<ComponentSize | 'default', T>;
}

const sharedInputStyles = {
  boxSizing: 'border-box',
  fontFamily: 'inherit',
  color: theme.formInputText,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  '::placeholder': { color: theme.inputTextPlaceholder },
} as const satisfies CSSProperties;

// A plain field: the <input> carries the chrome itself.
const inputClassNames = buildPerSize(size =>
  css({
    ...baseInputStyle,
    ...sharedInputStyles,
    flexShrink: 0,
    ...inputStateStyles,
    ...getSizeStyles(size),
  }),
);

export const defaultInputClassName = inputClassNames.default;

// A field with adornments: a wrapper carries the chrome and the <input>
// inside it is bare.
const adornedFieldClassNames = buildPerSize(size =>
  css({
    ...baseInputStyle,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    cursor: 'text',
    ...adornedFieldStateStyles,
    ...getSizeStyles(size),
  }),
);

const adornedInputClassName = css({
  ...sharedInputStyles,
  flex: 1,
  minWidth: 0,
  margin: 0,
  padding: 0,
  border: 0,
  outline: 0,
  backgroundColor: 'transparent',
  font: 'inherit',
  '&:where([data-disabled])': { color: theme.inputTextDisabled },
});

const adornmentClassName = css({
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
  color: theme.textSecondary,
});

const fieldWithMessageClassName = css({
  display: 'flex',
  flexDirection: 'column',
  gap: spacing.xs,
});

const hintClassName = css({
  ...styles.verySmallText,
  lineHeight: '16px',
  color: theme.textSecondary,
});

export type InputProps = Omit<
  ComponentPropsWithRef<typeof ReactAriaInput>,
  'size'
> & {
  size?: ComponentSize;
  onEnter?: (value: string, event: KeyboardEvent<HTMLInputElement>) => void;
  onEscape?: (value: string, event: KeyboardEvent<HTMLInputElement>) => void;
  onChangeValue?: (
    newValue: string,
    event: ChangeEvent<HTMLInputElement>,
  ) => void;
  onUpdate?: (newValue: string, event: FocusEvent<HTMLInputElement>) => void;
  // Content inside the field before the text, such as an icon or prefix.
  leadingAdornment?: ReactNode;
  // Content inside the field after the text, such as an icon or a button.
  trailingAdornment?: ReactNode;
  // Supporting text under the field, linked with aria-describedby.
  hint?: ReactNode;
  // A validation message under the field. It replaces the hint, marks
  // the field invalid and is linked with aria-describedby.
  error?: ReactNode;
};

export function Input({
  ref,
  onEnter,
  onEscape,
  onChangeValue,
  onUpdate,
  className,
  size,
  leadingAdornment,
  trailingAdornment,
  hint,
  error,
  ...props
}: InputProps) {
  const generatedId = useId();

  const hasError = isPresent(error);
  const message = hasError ? error : isPresent(hint) ? hint : null;
  const messageId = message != null ? `${generatedId}-message` : undefined;
  const describedBy =
    [props['aria-describedby'], messageId].filter(Boolean).join(' ') ||
    undefined;
  const ariaInvalid = hasError ? true : props['aria-invalid'];
  const isInvalid = ariaInvalid === true || ariaInvalid === 'true';

  const hasAdornments =
    isPresent(leadingAdornment) || isPresent(trailingAdornment);
  const sizeKey = size ?? 'default';
  const baseClassName = hasAdornments
    ? adornedInputClassName
    : inputClassNames[sizeKey];

  // With adornments the wrapper draws the chrome, so a plain className goes
  // there; a render-prop className still styles the <input> itself.
  const wrapperClassName =
    hasAdornments && typeof className !== 'function' ? className : undefined;
  const inputClassName = wrapperClassName == null ? className : undefined;

  let field = (
    <ReactAriaInput
      ref={ref}
      className={
        typeof inputClassName === 'function'
          ? renderProps => cx(baseClassName, inputClassName(renderProps))
          : cx(baseClassName, inputClassName)
      }
      {...props}
      aria-invalid={ariaInvalid}
      aria-describedby={describedBy}
      onKeyUp={e => {
        props.onKeyUp?.(e);

        if (e.key === 'Enter' && onEnter) {
          onEnter(e.currentTarget.value, e);
        }

        if (e.key === 'Escape' && onEscape) {
          onEscape(e.currentTarget.value, e);
        }
      }}
      onBlur={e => {
        onUpdate?.(e.currentTarget.value, e);
        props.onBlur?.(e);
      }}
      onChange={e => {
        onChangeValue?.(e.currentTarget.value, e);
        props.onChange?.(e);
      }}
    />
  );

  if (hasAdornments) {
    field = (
      <div
        className={cx(adornedFieldClassNames[sizeKey], wrapperClassName)}
        data-invalid={isInvalid || undefined}
        data-disabled={props.disabled || undefined}
        onMouseDown={focusInputFromField}
      >
        {isPresent(leadingAdornment) && (
          <span className={adornmentClassName}>{leadingAdornment}</span>
        )}
        {field}
        {isPresent(trailingAdornment) && (
          <span className={adornmentClassName}>{trailingAdornment}</span>
        )}
      </div>
    );
  }

  if (message == null) {
    return field;
  }

  return (
    <div className={fieldWithMessageClassName}>
      {field}
      {hasError ? (
        <FormError id={messageId}>{error}</FormError>
      ) : (
        <div id={messageId} className={hintClassName}>
          {hint}
        </div>
      )}
    </div>
  );
}

// Clicking the padding or a decorative adornment focuses the text, like
// clicking inside a native field. Interactive adornments keep their own
// clicks.
function focusInputFromField(event: MouseEvent<HTMLDivElement>) {
  const { target } = event;
  if (
    !(target instanceof Element) ||
    target.closest('input, button, a, select, textarea, [role="button"]') !=
      null
  ) {
    return;
  }
  const input = event.currentTarget.querySelector('input');
  if (input != null && !input.disabled) {
    event.preventDefault();
    input.focus();
  }
}

function isPresent(node: ReactNode) {
  return node != null && node !== false && node !== '';
}

// BigInput is Input at the extra-large (44px) size. An explicit size
// still wins, so existing callers keep working unchanged.
export function BigInput({ size = 'extra-large', ...props }: InputProps) {
  return <Input size={size} {...props} />;
}

// One Input whose size follows the layout: Medium on wide screens and
// Extra large on narrow ones. An explicit size still wins.
export function ResponsiveInput({ size, ...props }: InputProps) {
  const { isNarrowWidth } = useResponsive();

  return (
    <Input
      size={size ?? (isNarrowWidth ? 'extra-large' : 'medium')}
      {...props}
    />
  );
}
