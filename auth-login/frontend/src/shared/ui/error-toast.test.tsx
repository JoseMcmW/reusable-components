import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { texts } from '../content/texts';
import { dismissToast, TOAST_DURATION_MS } from '../lib/toast';
import { ErrorToast } from './error-toast';
import { Toaster } from './toaster';

afterEach(() => {
  act(() => dismissToast());
  vi.useRealTimers();
});

const page = (error: unknown) => (
  <StrictMode>
    <Toaster />
    {error !== null && <ErrorToast error={error} message="boom" />}
  </StrictMode>
);

const close = () => act(() => screen.getByRole('button', { name: texts.common.closeNotice }).click());

test('stays for as long as the failure is on screen, and leaves with it', () => {
  vi.useFakeTimers();
  const { rerender } = render(page(new Error('first')));

  act(() => vi.advanceTimersByTime(TOAST_DURATION_MS * 10));
  expect(screen.getByTestId('toast')).toHaveTextContent('boom');

  rerender(page(null));
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
});

test('a new failure is told again after the previous one was closed', () => {
  const { rerender } = render(page(new Error('first')));
  close();
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();

  rerender(page(new Error('second')));
  expect(screen.getByTestId('toast')).toHaveTextContent('boom');
});

test('closing it with the keyboard gives the focus back', () => {
  render(
    <>
      <button type="button">before</button>
      {page(new Error('first'))}
    </>,
  );
  const before = screen.getByRole('button', { name: 'before' });
  act(() => before.focus());
  act(() => screen.getByRole('button', { name: texts.common.closeNotice }).focus());

  close();
  expect(before).toHaveFocus();
});

test('Escape closes it, and gives the focus back if it had it', () => {
  render(
    <>
      <button type="button">before</button>
      {page(new Error('first'))}
    </>,
  );
  const before = screen.getByRole('button', { name: 'before' });
  const button = screen.getByRole('button', { name: texts.common.closeNotice });
  act(() => before.focus());
  act(() => button.focus());
  // As when the window loses the focus and gets it back: no element to come from
  act(() => button.blur());
  act(() => button.focus());

  act(() => void fireEvent.keyDown(button, { key: 'Escape' }));
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
  expect(before).toHaveFocus();
});

test('Escape from elsewhere closes it without moving the focus', () => {
  render(
    <>
      <input aria-label="field" />
      {page(new Error('first'))}
    </>,
  );
  const field = screen.getByRole('textbox', { name: 'field' });
  act(() => field.focus());

  act(() => void fireEvent.keyDown(field, { key: 'Escape' }));
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
  expect(field).toHaveFocus();
});

test.each([
  ['a composition', { isComposing: true }],
  ['a held key', { repeat: true }],
  ['a composition in Safari', { keyCode: 229 }],
])('the Escape of %s leaves it open', (_name, init) => {
  render(page(new Error('first')));

  act(() => void fireEvent.keyDown(document.body, { key: 'Escape', ...init }));
  expect(screen.getByTestId('toast')).toBeInTheDocument();
});

test('an Escape that something else already took leaves it open', () => {
  render(
    <>
      <input aria-label="field" onKeyDown={(event) => event.preventDefault()} />
      {page(new Error('first'))}
    </>,
  );

  act(() => void fireEvent.keyDown(screen.getByRole('textbox', { name: 'field' }), { key: 'Escape' }));
  expect(screen.getByTestId('toast')).toBeInTheDocument();
});
