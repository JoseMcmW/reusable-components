import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { texts } from '../content/texts';
import { dismissToast, showErrorToast, TOAST_DURATION_MS } from '../lib/toast';
import { Toaster } from './toaster';

afterEach(() => {
  act(() => dismissToast());
  vi.useRealTimers();
});

test('shows the latest message and removes it after a while', () => {
  vi.useFakeTimers();
  render(<Toaster />);
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();

  act(() => void showErrorToast('first'));
  act(() => void showErrorToast('second'));
  expect(screen.getByTestId('toast')).toHaveTextContent('second');

  act(() => vi.advanceTimersByTime(TOAST_DURATION_MS));
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
});

test('is announced by a live region that is already in the page', () => {
  render(<Toaster />);
  const region = document.querySelector('[aria-live="assertive"]');
  expect(region).toBeEmptyDOMElement();

  act(() => void showErrorToast('boom'));
  expect(region).toHaveTextContent('boom');
});

test('a persistent one waits to be closed, with a button for the keyboard', () => {
  vi.useFakeTimers();
  render(<Toaster />);
  act(() => void showErrorToast('boom', { persist: true }));

  act(() => vi.advanceTimersByTime(TOAST_DURATION_MS * 10));
  expect(screen.getByTestId('toast')).toHaveTextContent('boom');

  act(() => screen.getByRole('button', { name: texts.common.closeNotice }).click());
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
});

test('leaving on its own, it gives the focus back', () => {
  vi.useFakeTimers();
  render(
    <>
      <button type="button">before</button>
      <Toaster />
    </>,
  );
  const before = screen.getByRole('button', { name: 'before' });
  act(() => before.focus());
  act(() => void showErrorToast('boom'));
  act(() => screen.getByRole('button', { name: texts.common.closeNotice }).focus());

  act(() => vi.advanceTimersByTime(TOAST_DURATION_MS));
  expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
  expect(before).toHaveFocus();
});

test('when the screen it was reached from is gone, the focus goes to the title of the new one', () => {
  const screens = (left: boolean) => (
    <>
      <main>{left ? <h1 tabIndex={-1}>new screen</h1> : <button type="button">before</button>}</main>
      <Toaster />
    </>
  );
  const { rerender } = render(screens(false));
  act(() => screen.getByRole('button', { name: 'before' }).focus());
  act(() => void showErrorToast('boom', { persist: true }));
  act(() => screen.getByRole('button', { name: texts.common.closeNotice }).focus());

  rerender(screens(true));
  act(() => dismissToast());
  expect(screen.getByRole('heading')).toHaveFocus();
});

test('dismissing by id leaves a newer toast alone', () => {
  render(<Toaster />);
  let first = 0;
  act(() => {
    first = showErrorToast('first', { persist: true });
    showErrorToast('second', { persist: true });
  });

  act(() => dismissToast(first));
  expect(screen.getByTestId('toast')).toHaveTextContent('second');
});
