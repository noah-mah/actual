import { keyframes } from '@emotion/css';

import { theme } from './theme';
import { radius, tokens } from './tokens';

// oxlint-disable-next-line typescript/no-explicit-any
export type CSSProperties = Record<string, any>;

const MOBILE_MIN_HEIGHT = 40;

const shadowLarge = {
  // oxlint-disable-next-line actual/no-color-literals
  boxShadow: '0 15px 30px 0 rgba(0,0,0,0.11), 0 5px 15px 0 rgba(0,0,0,0.08)',
};

// Shared shadow for floating surfaces (Popover, Tooltip). Paper draws it
// with --color-button-normal-contact-shadow, which card 03 (Button) adds to
// the theme.
const overlayShadowColor = theme.buttonNormalContactShadow;

const shadowOverlay = {
  boxShadow: `0 1px 1px ${overlayShadowColor}, 0 4px 8px ${overlayShadowColor}`,
};

const shadowSheet = {
  // oxlint-disable-next-line actual/no-color-literals
  boxShadow: '0 -4px 24px rgba(0,0,0,0.2)',
};

// Paper draws every gradient top to bottom, mixed in Oklab. Browsers without
// `in oklab` drop the image and keep the solid background color underneath.
export function gradient(...stops: Array<string | [string, string]>) {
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

// A gradient fill with its first stop as the solid fallback color.
export function gradientFill(...stops: Array<string | [string, string]>) {
  const first = stops[0];
  return {
    backgroundColor: Array.isArray(first) ? first[0] : first,
    backgroundImage: gradient(...stops),
  };
}

// The redesigned keyboard focus ring: 2 px with a 2 px gap.
export function focusRing(color: string) {
  return { outline: `2px solid ${color}`, outlineOffset: 2 };
}

export const reducedMotion = '@media (prefers-reduced-motion: reduce)';

export const styles: CSSProperties = {
  incomeHeaderHeight: 70,
  // oxlint-disable-next-line actual/no-color-literals
  cardShadow: '0 1px 3px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.24)',
  monthRightPadding: 5,
  menuBorderRadius: 4,
  mobileMinHeight: MOBILE_MIN_HEIGHT,
  mobileMenuItem: {
    fontSize: 16,
    fontWeight: 400,
    paddingTop: 8,
    paddingBottom: 8,
    height: MOBILE_MIN_HEIGHT,
    minHeight: MOBILE_MIN_HEIGHT,
  },
  mobileEditingPadding: 12,
  altMenuMaxHeight: 250,
  altMenuText: {
    fontSize: 13,
  },
  altMenuHeaderText: {
    fontSize: 13,
    fontWeight: 700,
  },
  veryLargeText: {
    fontSize: 32,
    fontWeight: 600,
  },
  largeText: {
    fontSize: 20,
    fontWeight: 700,
    letterSpacing: 0.5,
  },
  mediumText: {
    fontSize: 14,
    fontWeight: 500,
  },
  smallText: {
    fontSize: 13,
  },
  verySmallText: {
    fontSize: 12,
  },
  tinyText: {
    fontSize: 11,
  },
  page: {
    flex: 1,
    '@media (max-height: 550px)': {
      minHeight: 700, // ensure we can scroll on small screens
    },
    paddingTop: 8, // height of the titlebar
    [`@media (min-width: ${tokens.breakpoint_small})`]: {
      paddingTop: 36,
    },
  },
  pageContent: {
    paddingLeft: 2,
    paddingRight: 2,
    [`@media (min-width: ${tokens.breakpoint_small})`]: {
      paddingLeft: 20,
      paddingRight: 20,
    },
  },
  settingsPageContent: {
    padding: 20,
    [`@media (min-width: ${tokens.breakpoint_small})`]: {
      padding: 'inherit',
    },
  },
  staticText: {
    cursor: 'default',
    userSelect: 'none',
  },
  shadow: {
    // oxlint-disable-next-line actual/no-color-literals
    boxShadow: '0 2px 4px 0 rgba(0,0,0,0.1)',
  },
  shadowLarge,
  shadowOverlay,
  shadowSheet,
  tnum: {
    // tnum: Tabular numbers
    // ss01: Open digits
    // ss04: Disambiguation w/o zero
    fontFeatureSettings: '"tnum", "ss01", "ss04"',
  },
  notFixed: { fontFeatureSettings: '' },
  text: {
    fontSize: 16,
    // lineHeight: 22.4 // TODO: This seems like trouble, but what's the right value?
  },
  delayedFadeIn: {
    animationName: keyframes({
      '0%': { opacity: 0 },
      '100%': { opacity: 1 },
    }),
    animationDuration: '1s',
    animationFillMode: 'both',
    animationDelay: '0.5s',
  },
  underlinedText: {
    borderBottom: `2px solid`,
  },
  noTapHighlight: {
    WebkitTapHighlightColor: 'transparent',
    ':focus': {
      outline: 'none',
    },
  },
  lineClamp: (lines: number) => {
    return {
      display: '-webkit-box',
      WebkitLineClamp: lines,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      wordBreak: 'break-word',
    };
  },
  ellipsisText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  visuallyHidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
    border: 0,
  },
  // Compact tooltip surface. Tooltip uses it, and callers that build their
  // own tooltip-like surfaces spread it, so they get the redesigned look.
  tooltip: {
    padding: `6px 10px`,
    ...shadowOverlay,
    borderWidth: 1,
    borderRadius: radius.buttonSm,
    borderStyle: 'solid',
    borderColor: theme.tooltipBorder,
    backgroundColor: theme.tooltipBackground,
    color: theme.tooltipText,
    overflow: 'auto',
  },
  popover: {
    border: 'none',
    backgroundColor: theme.menuBackground,
    color: theme.menuItemText,
  },
  // Dynamically set
  horizontalScrollbar: null as CSSProperties | null,
  lightScrollbar: null as CSSProperties | null,
  darkScrollbar: null as CSSProperties | null,
  scrollbarWidth: null as number | null,
  editorPill: {
    color: theme.pillText,
    backgroundColor: theme.pillBackground,
    borderRadius: 4,
    padding: '3px 5px',
  },
  mobileListItem: {
    borderBottom: `1px solid ${theme.tableBorder}`,
    backgroundColor: theme.tableBackground,
    padding: 16,
    cursor: 'pointer',
  },
  tableContainer: {
    flex: 1,
    border: '1px solid ' + theme.tableBorder,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    overflow: 'hidden',
  },
};
