import { useRef, useState } from 'react';
import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';

import { Popover } from './Popover';

type HarnessProps = Partial<ComponentProps<typeof Popover>> & {
  initiallyOpen?: boolean;
};

function Harness({ initiallyOpen = false, ...props }: HarnessProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(initiallyOpen);

  return (
    <>
      <button ref={triggerRef} onClick={() => setIsOpen(true)}>
        Open
      </button>
      <button>Outside</button>
      <Popover
        triggerRef={triggerRef}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        aria-label="Details"
        {...props}
      >
        <input aria-label="Name" />
      </Popover>
    </>
  );
}

function nextFrame() {
  return act(
    () => new Promise(resolve => requestAnimationFrame(() => resolve(null))),
  );
}

describe('Popover', () => {
  it('moves focus into the panel when it opens', async () => {
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Open' });

    act(() => trigger.focus());
    fireEvent.click(trigger);
    await nextFrame();

    const panel = screen.getByRole('dialog', { name: 'Details' });
    expect(panel.contains(document.activeElement)).toBe(true);
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Open' });

    act(() => trigger.focus());
    fireEvent.click(trigger);
    await nextFrame();

    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    await nextFrame();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on an outside click', async () => {
    render(<Harness initiallyOpen />);
    await nextFrame();
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.pointerDown(document.body);
    fireEvent.pointerUp(document.body);
    fireEvent.click(document.body);
    await nextFrame();

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps open on an outside click when the caller says so', async () => {
    render(
      <Harness initiallyOpen shouldCloseOnInteractOutside={() => false} />,
    );
    await nextFrame();

    fireEvent.pointerDown(document.body);
    fireEvent.pointerUp(document.body);
    await nextFrame();

    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('closes a non-modal popover when focus leaves it', async () => {
    render(<Harness initiallyOpen isNonModal />);
    await nextFrame();

    const input = screen.getByRole('textbox', { name: 'Name' });
    act(() => input.focus());
    act(() => screen.getByRole('button', { name: 'Outside' }).focus());
    await nextFrame();

    expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull();
  });

  it('draws no arrow by default', async () => {
    render(<Harness initiallyOpen />);
    await nextFrame();

    expect(
      document.querySelector('[data-popover] .react-aria-OverlayArrow'),
    ).toBeNull();
  });

  it('draws an arrow when asked', async () => {
    render(<Harness initiallyOpen showArrow />);
    await nextFrame();

    const arrow = document.querySelector(
      '[data-popover] .react-aria-OverlayArrow svg',
    );
    expect(arrow).not.toBeNull();
    expect(arrow?.getAttribute('aria-hidden')).toBe('true');
    // Content still renders next to the arrow.
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeTruthy();
  });
});
