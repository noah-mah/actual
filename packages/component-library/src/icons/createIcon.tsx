import type { ComponentType, SVGProps } from 'react';

import type { LucideProps } from 'lucide-react';

/**
 * Wraps a Lucide glyph so it takes the same props as the old generated
 * `Svg*` icons: `width`, `height`, `style`, `className` and any other SVG
 * attribute.
 *
 * - Color comes from `currentColor`, inherited from the parent unless
 *   `style.color` is set. Like the old icons, a `color` prop is ignored.
 * - The stroke is 2 px on Lucide's 24×24 grid.
 * - When only one of `width` and `height` is given, the icon stays square.
 * - Lucide sets `aria-hidden="true"` unless an `aria-*`, `role` or `title`
 *   prop is passed, so labelled icons stay visible to screen readers.
 */
export function createIcon(Glyph: ComponentType<LucideProps>) {
  return function Icon({
    ref,
    color: _color,
    width,
    height,
    style,
    ...props
  }: SVGProps<SVGSVGElement>) {
    return (
      <Glyph
        {...props}
        ref={ref}
        width={width ?? height}
        height={height ?? width}
        color="currentColor"
        strokeWidth={ICON_STROKE_WIDTH}
        style={{ color: 'inherit', ...style }}
      />
    );
  };
}

const ICON_STROKE_WIDTH = 2;
