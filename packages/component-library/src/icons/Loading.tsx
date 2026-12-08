import type { SVGProps } from 'react';

import { LoaderCircle } from 'lucide-react';

// Lucide `loader-circle`. Unlike the other icons, `color` sets the stroke,
// as it did for the old spinner; it falls back to the inherited text color.
export function SvgLoading({
  ref,
  color,
  width,
  height,
  style,
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <LoaderCircle
      {...props}
      ref={ref}
      width={width ?? height}
      height={height ?? width}
      color={color ?? 'currentColor'}
      strokeWidth={2}
      style={{ color: 'inherit', ...style }}
    />
  );
}
