import { act, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { texts } from '../content/texts';
import { passTime } from '@/test/toast-timers';
import { ErrorToast } from './error-toast';
import { Toaster } from './toaster';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const page = (error: unknown) => (
  <StrictMode>
    <Toaster />
    {error !== null && <ErrorToast error={error} message="boom" />}
  </StrictMode>
);

test('is there while the failure is on screen, and leaves with it', () => {
  const { rerender } = render(page(new Error('first')));
  passTime(60_000);
  expect(screen.getByTestId('toast')).toHaveTextContent('boom');

  rerender(page(null));
  passTime();
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
});

test('a new failure is told again after the previous one was closed', () => {
  const { rerender } = render(page(new Error('first')));
  passTime();
  act(() => screen.getByRole('button', { name: texts.common.closeNotice }).click());
  passTime();
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();

  rerender(page(new Error('second')));
  passTime();
  expect(screen.getByTestId('toast')).toHaveTextContent('boom');
});
