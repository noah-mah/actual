import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { radius } from '@actual-app/components/tokens';

// Shared styles for the redesigned Budget page.

// The card surface: 1px theme border, 16px radius and the soft contact
// shadow the library's buttons and cards share.
export const cardBorder = '1px solid ' + theme.border;
export const cardShadow = `0 1px 2px ${theme.buttonNormalContactShadow}`;

export const cardSurface = {
  border: cardBorder,
  borderRadius: radius.card,
  boxShadow: cardShadow,
};

// Column headings and the label above a summary's result.
export const secondaryLabelStyle = {
  ...styles.smallText,
  fontWeight: 500,
  color: theme.textSecondary,
};

// A summary's result: "To Budget" or the month's savings.
export const resultAmountStyle = {
  ...styles.veryLargeText,
  ...styles.tnum,
  fontWeight: 700,
  lineHeight: '36px',
  letterSpacing: '-0.025em',
};
