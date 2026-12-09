import { OverlayArrow } from 'react-aria-components';

type OverlayCaretProps = {
  /** Length of the caret's base, along the panel edge. */
  width: number;
  /** How far the caret reaches out from the panel toward the trigger. */
  height: number;
  fill: string;
  stroke: string;
};

/**
 * The optional arrow for Popover and Tooltip. It sits just outside the
 * panel's 1 px border and points at the trigger, whichever side react-aria
 * places the panel on (including after a flip or in right-to-left layouts).
 */
export function OverlayCaret({
  width,
  height,
  fill,
  stroke,
}: OverlayCaretProps) {
  return (
    <OverlayArrow
      style={({ placement }) => ({
        display: 'flex',
        // Clear the panel's 1 px border so the caret starts at its outer edge.
        ...(placement === 'top' && { marginTop: 1 }),
        ...(placement === 'bottom' && { marginBottom: 1 }),
        ...(placement === 'left' && { marginLeft: 1 }),
        ...(placement === 'right' && { marginRight: 1 }),
      })}
    >
      {({ placement }) => {
        const { fillPath, strokePath, isHorizontal } = getCaretPaths(
          placement ?? 'top',
          width,
          height,
        );
        const svgWidth = isHorizontal ? height : width;
        const svgHeight = isHorizontal ? width : height;

        return (
          <svg
            width={svgWidth}
            height={svgHeight}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            aria-hidden="true"
            style={{ display: 'block' }}
          >
            <path d={fillPath} fill={fill} />
            <path
              d={strokePath}
              fill="none"
              stroke={stroke}
              strokeLinejoin="round"
            />
          </svg>
        );
      }}
    </OverlayArrow>
  );
}

/**
 * Paper's caret shapes. The panel's side decides the direction: a panel
 * above its trigger (`top`) gets a caret pointing down, and so on.
 */
function getCaretPaths(
  placement: string,
  width: number,
  height: number,
): { fillPath: string; strokePath: string; isHorizontal: boolean } {
  const mid = width / 2;
  const w = width;
  const h = height;

  switch (placement) {
    case 'bottom':
      return {
        fillPath: `M0 ${h}h${w}L${mid} 0Z`,
        strokePath: `M.5 ${h - 0.5}L${mid} .5L${w - 0.5} ${h - 0.5}`,
        isHorizontal: false,
      };
    case 'left':
      return {
        fillPath: `M0 0v${w}L${h} ${mid}Z`,
        strokePath: `M.5 .5L${h - 0.5} ${mid}L.5 ${w - 0.5}`,
        isHorizontal: true,
      };
    case 'right':
      return {
        fillPath: `M${h} 0v${w}L0 ${mid}Z`,
        strokePath: `M${h - 0.5} .5L.5 ${mid}L${h - 0.5} ${w - 0.5}`,
        isHorizontal: true,
      };
    default:
      return {
        fillPath: `M0 0h${w}L${mid} ${h}Z`,
        strokePath: `M.5 .5L${mid} ${h - 0.5}L${w - 0.5} .5`,
        isHorizontal: false,
      };
  }
}
