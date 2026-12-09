import type { CSSProperties, ReactNode } from 'react';

import { styles } from './styles';
import { theme } from './theme';
import { View } from './View';

type FormErrorProps = {
  // Lets a field point at this message with aria-describedby.
  id?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

// A validation message shown under an invalid field, in place of its hint.
// Input renders one for its `error` prop and links it to the field.
export function FormError({ id, style, children }: FormErrorProps) {
  return (
    <View
      id={id}
      style={{
        ...styles.verySmallText,
        lineHeight: '16px',
        color: theme.errorText,
        ...style,
      }}
    >
      {children}
    </View>
  );
}
