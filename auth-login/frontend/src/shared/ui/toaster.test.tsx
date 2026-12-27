import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { dismissToast, showErrorToast, TOAST_DURATION_MS } from '../lib/toast';
import { Toaster } from './toaster';

afterEach(() => {
  act(dismissToast);
  vi.useRealTimers();
});

test('shows the latest message and removes it after a while', () => {
  vi.useFakeTimers();
  render(<Toaster />);
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();

  act(() => showErrorToast('first'));
  act(() => showErrorToast('second'));
  expect(screen.getByTestId('toast')).toHaveTextContent('second');

  act(() => vi.advanceTimersByTime(TOAST_DURATION_MS));
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
});

test('is announced by a live region that is already in the page', () => {
  render(<Toaster />);
  const region = document.querySelector('[aria-live="assertive"]');
  expect(region).toBeEmptyDOMElement();

  act(() => showErrorToast('boom'));
  expect(region).toHaveTextContent('boom');
});
