import { useState } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';

import { Toggle } from './Toggle';
import type { ToggleSize } from './Toggle';

function ControlledToggle({
  isDisabled,
  size,
}: {
  isDisabled?: boolean;
  size?: ToggleSize;
}) {
  const [isOn, setIsOn] = useState(false);
  return (
    <>
      <label htmlFor="toggle">Notifications</label>
      <Toggle
        id="toggle"
        isOn={isOn}
        isDisabled={isDisabled}
        size={size}
        onToggle={setIsOn}
      />
    </>
  );
}

function getCheckbox() {
  const checkbox = screen.getByRole('checkbox', { name: 'Notifications' });
  if (!(checkbox instanceof HTMLInputElement)) {
    throw new Error('Toggle checkbox not found');
  }
  return checkbox;
}

function getTrack(container: HTMLElement) {
  const track = container.querySelector('[data-toggle-container]');
  if (!(track instanceof HTMLElement)) {
    throw new Error('Toggle track not found');
  }
  return track;
}

describe('Toggle', () => {
  it('toggles when the switch is clicked', () => {
    const { container } = render(<ControlledToggle />);
    fireEvent.click(getTrack(container));
    expect(getCheckbox().checked).toBe(true);
    expect(getTrack(container).dataset.on).toBe('true');

    fireEvent.click(getTrack(container));
    expect(getCheckbox().checked).toBe(false);
  });

  it('toggles when its label is clicked', () => {
    render(<ControlledToggle />);

    fireEvent.click(screen.getByText('Notifications'));
    expect(getCheckbox().checked).toBe(true);
  });

  it('keeps a focusable checkbox so Space toggles it', () => {
    render(<ControlledToggle />);
    const checkbox = getCheckbox();

    checkbox.focus();
    expect(document.activeElement).toBe(checkbox);
    expect(checkbox.type).toBe('checkbox');
  });

  it('ignores clicks when disabled and dims the track', () => {
    const { container } = render(<ControlledToggle isDisabled />);

    fireEvent.click(getTrack(container));
    expect(getCheckbox().checked).toBe(false);
    expect(getComputedStyle(getTrack(container)).opacity).toBe('0.5');
  });

  it.each([
    [undefined, '28px', '16px'],
    ['small', '28px', '16px'],
    ['medium', '42px', '24px'],
    ['large', '56px', '32px'],
  ] as const)('renders size %s at %s × %s', (size, width, height) => {
    const { container } = render(<ControlledToggle size={size} />);
    const style = getComputedStyle(getTrack(container));

    expect(style.width).toBe(width);
    expect(style.height).toBe(height);
  });

  it('moves the thumb over 200 ms, without motion under reduced motion', () => {
    const { container } = render(<ControlledToggle />);
    const thumb = container.querySelector('[data-toggle]');
    if (!(thumb instanceof HTMLElement)) {
      throw new Error('Toggle thumb not found');
    }

    expect(getComputedStyle(thumb).transition.replace(/\s/g, '')).toBe(
      'left200msease,transform200msease',
    );

    const cssText = Array.from(document.querySelectorAll('style'))
      .map(style => style.textContent ?? '')
      .join('');
    const thumbClass = [...thumb.classList].find(name =>
      name.startsWith('css-'),
    );
    expect(cssText).toMatch(
      new RegExp(
        `@media \\(prefers-reduced-motion: reduce\\)\\{\\.${thumbClass}\\{(?:-webkit-transition:none;)?transition:none;\\}\\}`,
      ),
    );
  });
});
