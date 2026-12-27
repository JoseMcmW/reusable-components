import { act, render, screen } from '@testing-library/react';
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
