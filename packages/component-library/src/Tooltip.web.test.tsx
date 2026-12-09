import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';

import { styles } from './styles';
import { Tooltip } from './Tooltip';

function renderOpenTooltip(
  props: Partial<ComponentProps<typeof Tooltip>> = {},
) {
  render(
    <Tooltip
      content="Last synced 2 minutes ago"
      triggerProps={{ delay: 0 }}
      {...props}
    >
      <button>Sync</button>
    </Tooltip>,
  );
}

async function hoverTrigger() {
  const trigger = screen.getByRole('button', { name: 'Sync' });
  // The Tooltip listens on the View that wraps the trigger.
  fireEvent.mouseEnter(trigger.parentElement as Element);
  await act(() => new Promise(resolve => setTimeout(resolve, 10)));
  return screen.getByRole('tooltip');
}

describe('Tooltip', () => {
  it('uses the Compact size by default', async () => {
    renderOpenTooltip();
    const tooltip = await hoverTrigger();

    expect(tooltip.style.fontSize).toBe('12px');
    expect(tooltip.style.lineHeight).toBe('16px');
    expect(tooltip.style.borderRadius).toBe('8px');
    expect(tooltip.style.padding).toBe('6px 10px');
  });

  it('uses larger text, padding and radius at the Medium size', async () => {
    renderOpenTooltip({ size: 'medium' });
    const tooltip = await hoverTrigger();

    expect(tooltip.style.fontSize).toBe('14px');
    expect(tooltip.style.lineHeight).toBe('20px');
    expect(tooltip.style.borderRadius).toBe('10px');
    expect(tooltip.style.padding).toBe('8px 12px');
  });

  it('lets caller styles override the surface, as before', async () => {
    renderOpenTooltip({ style: { ...styles.tooltip, padding: '10px 12px' } });
    const tooltip = await hoverTrigger();

    expect(tooltip.style.padding).toBe('10px 12px');
    expect(tooltip.style.fontSize).toBe('12px');
  });

  it('keeps disablePointerEvents when a caller passes a style', async () => {
    renderOpenTooltip({ style: styles.tooltip, disablePointerEvents: true });
    const tooltip = await hoverTrigger();

    expect(tooltip.style.pointerEvents).toBe('none');
  });

  it('draws a caret only when asked', async () => {
    renderOpenTooltip({ showArrow: true });
    const tooltip = await hoverTrigger();

    expect(
      tooltip.querySelector('.react-aria-OverlayArrow svg'),
    ).not.toBeNull();
    expect(tooltip.style.overflow).toBe('visible');
  });

  it('has no caret by default', async () => {
    renderOpenTooltip();
    const tooltip = await hoverTrigger();

    expect(tooltip.querySelector('.react-aria-OverlayArrow')).toBeNull();
  });
});
