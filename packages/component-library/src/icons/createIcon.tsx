import type { ComponentType, CSSProperties, SVGProps } from 'react';

import type { LucideProps } from 'lucide-react';

/**
 * Wraps a Lucide glyph so it takes the same props as the old generated
 * `Svg*` icons: `width`, `height`, `style`, `className` and any other SVG
 * attribute.
 *
 * - Color comes from `currentColor`, inherited from the parent unless
 *   `style.color` is set. Like the old icons, a `color` prop is ignored.
 * - The stroke is 2 px on Lucide's 24×24 grid. Many icons are drawn at
 *   6–12 px, where that scales down to a hairline next to the old filled
 *   glyphs, so the stroke never renders thinner than 1.25 px.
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
        strokeWidth={strokeWidthFor(width, height, style)}
        style={{ color: 'inherit', ...style }}
      />
    );
  };
}

function strokeWidthFor(
  width: SVGProps<SVGSVGElement>['width'],
  height: SVGProps<SVGSVGElement>['height'],
  style: CSSProperties | undefined,
) {
  const sizes = [style?.width, style?.height, width, height]
    .map(toPixels)
    .filter(size => size !== null);
  if (sizes.length === 0) {
    return STROKE_WIDTH;
  }
  const minStroke = (MIN_STROKE_PX * GRID_SIZE) / Math.min(...sizes);
  return Math.max(STROKE_WIDTH, minStroke);
}

function toPixels(value: string | number | undefined): number | null {
  if (typeof value === 'number') {
    return value > 0 ? value : null;
  }
  const match = value?.match(/^(\d+(?:\.\d+)?)(px)?$/);
  return match ? Number(match[1]) || null : null;
}

const GRID_SIZE = 24;
const STROKE_WIDTH = 2;
const MIN_STROKE_PX = 1.25;
