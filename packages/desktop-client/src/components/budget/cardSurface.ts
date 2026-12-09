import { theme } from '@actual-app/components/theme';
import { radius } from '@actual-app/components/tokens';

// The redesigned card surface: 1px theme border, 16px radius and the soft
// contact shadow the library's buttons and cards share.
export const cardBorder = '1px solid ' + theme.border;
export const cardShadow = `0 1px 2px ${theme.buttonNormalContactShadow}`;

export const cardSurface = {
  border: cardBorder,
  borderRadius: radius.card,
  boxShadow: cardShadow,
};
