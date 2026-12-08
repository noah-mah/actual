import type { ComponentType, CSSProperties, SVGProps } from 'react';

import type { LucideProps } from 'lucide-react';

type CreateIconOptions = {
  /** Let a `color` prop set the stroke, as the old spinner allowed. */
  honorColorProp?: boolean;
  /**
   * The glyph draws its own fixed on-screen stroke (for example with
   * `nonScalingStroke`), so skip the minimum-stroke adjustment.
   */
  fixedStroke?: boolean;
};

/**
 * Wraps a Lucide glyph so it takes the same props as the old generated
 * `Svg*` icons: `width`, `height`, `style`, `className` and any other SVG
 * attribute.
 *
 * - Color comes from `currentColor`, inherited from the parent unless
 *   `style.color` is set. Like the old icons, a `color` prop is ignored
 *   unless `honorColorProp` is set.
 * - The stroke is 2 px on Lucide's 24×24 grid. Many icons are drawn at
 *   6–12 px, where that scales down to a hairline next to the old filled
 *   glyphs, so the stroke never renders thinner than 1.25 px.
 * - When only one of `width` and `height` is given, the icon stays square.
 * - Lucide sets `aria-hidden="true"` unless an `aria-*`, `role` or `title`
 *   prop is passed, so labelled icons stay visible to screen readers.
 */
export function createIcon(
  Glyph: ComponentType<LucideProps>,
  { honorColorProp = false, fixedStroke = false }: CreateIconOptions = {},
) {
  function Icon({
    ref,
    color,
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
        color={(honorColorProp && color) || 'currentColor'}
        strokeWidth={
          fixedStroke ? STROKE_WIDTH : strokeWidthFor(width, height, style)
        }
        style={{ color: 'inherit', ...style }}
      />
    );
  }
  Icon.displayName = `Icon(${Glyph.displayName ?? Glyph.name})`;
  return Icon;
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
