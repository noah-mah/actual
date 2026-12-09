import { fireEvent, render, screen } from '@testing-library/react';

import { BigInput, Input, ResponsiveInput } from './Input';

function getDescription(element: HTMLElement) {
  return (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map(id => document.getElementById(id)?.textContent)
    .join(' ');
}

function setWindowWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
}

describe('Input size', () => {
  it('keeps the compact metrics when size is omitted', () => {
    render(<Input placeholder="Default" />);

    const computed = getComputedStyle(screen.getByPlaceholderText('Default'));

    expect(computed.padding).toBe('5px');
    expect(computed.fontSize).toBe('13px');
    expect(computed.borderRadius).toBe('8px');
    expect(computed.minHeight).toBe('auto');
  });

  it.each([
    ['small', '32px', '5px 12px', '8px'],
    ['medium', '36px', '7px 12px', '10px'],
    ['large', '40px', '9px 12px', '10px'],
    ['extra-large', '44px', '11px 12px', '10px'],
  ] as const)(
    'gives %s a %s minimum height',
    (size, minHeight, padding, borderRadius) => {
      render(<Input size={size} placeholder={size} />);

      const computed = getComputedStyle(screen.getByPlaceholderText(size));

      expect(computed.minHeight).toBe(minHeight);
      expect(computed.padding).toBe(padding);
      expect(computed.borderRadius).toBe(borderRadius);
      expect(computed.fontSize).toBe('14px');
      expect(computed.lineHeight).toBe('20px');
    },
  );
});

describe('BigInput', () => {
  it('renders Input at the extra-large size', () => {
    render(<BigInput placeholder="Big" />);

    const computed = getComputedStyle(screen.getByPlaceholderText('Big'));

    expect(computed.minHeight).toBe('44px');
    expect(computed.fontSize).toBe('14px');
  });

  it('still honors an explicit size', () => {
    render(<BigInput size="small" placeholder="Big small" />);

    const computed = getComputedStyle(screen.getByPlaceholderText('Big small'));

    expect(computed.minHeight).toBe('32px');
  });
});

describe('ResponsiveInput', () => {
  const originalWidth = window.innerWidth;

  afterEach(() => {
    setWindowWidth(originalWidth);
  });

  it('uses Medium on wide screens', () => {
    setWindowWidth(1200);
    render(<ResponsiveInput placeholder="Wide" />);

    const computed = getComputedStyle(screen.getByPlaceholderText('Wide'));

    expect(computed.minHeight).toBe('36px');
  });

  it('uses Extra large on narrow screens', () => {
    setWindowWidth(400);
    render(<ResponsiveInput placeholder="Narrow" />);

    const computed = getComputedStyle(screen.getByPlaceholderText('Narrow'));

    expect(computed.minHeight).toBe('44px');
  });
});

describe('Input hint and error', () => {
  it('links the hint to the field', () => {
    render(<Input aria-label="Email" hint="Used to send account updates." />);

    const input = screen.getByRole('textbox', { name: 'Email' });

    expect(getDescription(input)).toBe('Used to send account updates.');
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('replaces the hint with the error and marks the field invalid', () => {
    render(
      <Input
        aria-label="Email"
        hint="Used to send account updates."
        error="Enter a valid email address."
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Email' });

    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect(getDescription(input)).toBe('Enter a valid email address.');
    expect(screen.queryByText('Used to send account updates.')).toBeNull();
  });

  it('keeps a description the caller already set', () => {
    render(
      <>
        <span id="extra">Extra</span>
        <Input aria-label="Email" aria-describedby="extra" hint="Hint" />
      </>,
    );

    expect(getDescription(screen.getByRole('textbox', { name: 'Email' }))).toBe(
      'Extra Hint',
    );
  });

  it('renders the bare field when there is no message', () => {
    const { container } = render(<Input aria-label="Plain" />);

    expect(container.firstElementChild?.tagName).toBe('INPUT');
  });
});

describe('Input adornments', () => {
  it('renders leading and trailing content around the field', () => {
    render(
      <Input
        aria-label="Phone number"
        leadingAdornment={<span>US +1</span>}
        trailingAdornment={<span>Info</span>}
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Phone number' });
    const field = input.parentElement;

    expect(field?.firstElementChild?.textContent).toBe('US +1');
    expect(field?.lastElementChild?.textContent).toBe('Info');
  });

  it('marks the wrapper invalid and disabled with the field', () => {
    render(
      <Input
        aria-label="Search"
        aria-invalid
        disabled
        leadingAdornment={<span>Icon</span>}
      />,
    );

    const field = screen.getByRole('textbox', { name: 'Search' }).parentElement;

    expect(field?.getAttribute('data-invalid')).toBe('true');
    expect(field?.getAttribute('data-disabled')).toBe('true');
  });

  it('focuses the text when the field padding is pressed', () => {
    render(<Input aria-label="Amount" leadingAdornment={<span>Icon</span>} />);

    const input = screen.getByRole('textbox', { name: 'Amount' });
    fireEvent.mouseDown(screen.getByText('Icon'));

    expect(document.activeElement).toBe(input);
  });
});

describe('Input callbacks', () => {
  it('calls onEnter, onEscape, onChangeValue and onUpdate', () => {
    const onEnter = vi.fn();
    const onEscape = vi.fn();
    const onChangeValue = vi.fn();
    const onUpdate = vi.fn();

    render(
      <Input
        aria-label="Payee"
        onEnter={onEnter}
        onEscape={onEscape}
        onChangeValue={onChangeValue}
        onUpdate={onUpdate}
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Payee' });

    fireEvent.change(input, { target: { value: 'Whole Foods' } });
    expect(onChangeValue).toHaveBeenCalledWith(
      'Whole Foods',
      expect.anything(),
    );

    fireEvent.keyUp(input, { key: 'Enter' });
    expect(onEnter).toHaveBeenCalledWith('Whole Foods', expect.anything());

    fireEvent.keyUp(input, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledWith('Whole Foods', expect.anything());

    fireEvent.blur(input);
    expect(onUpdate).toHaveBeenCalledWith('Whole Foods', expect.anything());
  });
});
