import { createLucideIcon } from 'lucide-react';
import type { LucideProps } from 'lucide-react';

// Lucide's `parentheses` glyph draws both halves. The report summary puts one
// on each side of its filter list and stretches them to the list's height, so
// each half is its own icon here: the same Lucide path, cropped to its own
// tall box, with a stroke that stays 2 px however tall it is drawn.

export const OpenParenthesis = halfParenthesis(
  'open-parenthesis',
  'OpenParenthesis',
  'M8 21s-4-3-4-9 4-9 4-9',
  '2 2 8 20',
);

export const CloseParenthesis = halfParenthesis(
  'close-parenthesis',
  'CloseParenthesis',
  'M16 3s4 3 4 9-4 9-4 9',
  '14 2 8 20',
);

function halfParenthesis(
  name: string,
  displayName: string,
  d: string,
  viewBox: string,
) {
  const Glyph = createLucideIcon(name, [['path', { d, key: name }]]);
  function HalfParenthesis(props: LucideProps) {
    return <Glyph viewBox={viewBox} nonScalingStroke {...props} />;
  }
  HalfParenthesis.displayName = displayName;
  return HalfParenthesis;
}
