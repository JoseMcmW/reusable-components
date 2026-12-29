import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { texts } from '../content/texts';
import { dismissToast, showErrorToast, TOAST_DURATION_MS } from '../lib/toast';
import { passTime } from '@/test/toast-timers';
import { Toaster } from './toaster';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  act(() => dismissToast());
  // Sonner keeps the toasts outside React: let the dismissal reach it before the next test
  passTime();
  vi.useRealTimers();
});

const show = (message: string, options?: { persist: boolean }) => {
  let id: ReturnType<typeof showErrorToast>;
  act(() => void (id = showErrorToast(message, options)));
  passTime();
  return id!;
};
const toasts = () => screen.queryAllByTestId('toast');
const closeButton = () => screen.getByRole('button', { name: texts.common.closeNotice });
const close = () => {
  act(() => closeButton().click());
  passTime();
};

test('shows only the latest message and removes it after a while', () => {
  render(<Toaster />);
  expect(toasts()).toHaveLength(0);

  show('first');
  show('second');
  expect(toasts()).toHaveLength(1);
  expect(toasts()[0]).toHaveTextContent('second');

  passTime(TOAST_DURATION_MS - 2000);
  expect(toasts()).toHaveLength(1);
  passTime(2000);
  expect(toasts()).toHaveLength(0);
});

test('a touch that the browser takes over to scroll does not leave its time stopped', () => {
  render(<Toaster />);
  show('boom');
  const card = toasts()[0]!;
  // Not in jsdom
  card.setPointerCapture = () => {};

  fireEvent.pointerDown(card, { pointerId: 1 });
  fireEvent.pointerCancel(card, { pointerId: 1 });
  passTime(TOAST_DURATION_MS);
  expect(toasts()).toHaveLength(0);
});

test('is announced by a live region that is already in the page', () => {
  render(<Toaster />);
  const region = screen.getByRole('region', { name: new RegExp(texts.common.notices) });
  expect(region).toHaveAttribute('aria-live', 'polite');
  expect(region).toBeEmptyDOMElement();

  show('boom');
  expect(region).toHaveTextContent('boom');
});

test('adds no keyboard shortcut, neither to the page nor to the name of the region', () => {
  render(<Toaster />);
  show('boom');
  expect(screen.getByRole('region', { name: texts.common.notices })).toBeInTheDocument();

  fireEvent.keyDown(document, { key: 't', code: 'KeyT', altKey: true });
  expect(document.body).toHaveFocus();
});

test('a persistent one waits to be closed, with a button for the keyboard', () => {
  render(<Toaster />);
  show('boom', { persist: true });

  passTime(TOAST_DURATION_MS * 10);
  expect(toasts()[0]).toHaveTextContent('boom');

  close();
  expect(toasts()).toHaveLength(0);
});

test('dismissing by id leaves a newer toast alone', () => {
  render(<Toaster />);
  const first = show('first', { persist: true });
  show('second', { persist: true });

  act(() => dismissToast(first));
  passTime();
  expect(toasts()[0]).toHaveTextContent('second');
});

const withOrigin = () => {
  render(
    <>
      <button type="button">before</button>
      <Toaster />
    </>,
  );
  return screen.getByRole('button', { name: 'before' });
};
/** From `origin` into the toast, as with the keyboard. */
const enter = (origin: HTMLElement) => {
  act(() => origin.focus());
  act(() => closeButton().focus());
};

test.each([
  ['its button', () => close()],
  ['Escape', () => (act(() => void fireEvent.keyDown(closeButton(), { key: 'Escape' })), passTime())],
  ['its own time', () => passTime(TOAST_DURATION_MS)],
])('closed by %s with the focus in it, the focus goes back', (_name, leave) => {
  const before = withOrigin();
  show('boom');
  enter(before);

  leave();
  expect(toasts()).toHaveLength(0);
  expect(before).toHaveFocus();
});

test('the last known origin is kept when the window gets the focus back', () => {
  const before = withOrigin();
  show('boom', { persist: true });
  enter(before);
  act(() => closeButton().blur());
  act(() => closeButton().focus());

  close();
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
  show('boom', { persist: true });
  enter(screen.getByRole('button', { name: 'before' }));

  rerender(screens(true));
  act(() => dismissToast());
  passTime();
  expect(screen.getByRole('heading')).toHaveFocus();
});

test('a click on it does not take the focus', () => {
  render(<Toaster />);
  show('boom', { persist: true });

  // False when the default action, moving the focus, was prevented
  expect(fireEvent.mouseDown(closeButton())).toBe(false);
});

test('Escape from elsewhere closes it without moving the focus', () => {
  render(
    <>
      <input aria-label="field" />
      <Toaster />
    </>,
  );
  show('boom', { persist: true });
  const field = screen.getByRole('textbox', { name: 'field' });
  act(() => field.focus());

  act(() => void fireEvent.keyDown(field, { key: 'Escape' }));
  passTime();
  expect(toasts()).toHaveLength(0);
  expect(field).toHaveFocus();
});

test.each([
  ['a composition', { isComposing: true }],
  ['a held key', { repeat: true }],
  ['a composition in Safari', { keyCode: 229 }],
])('the Escape of %s leaves it open', (_name, init) => {
  render(<Toaster />);
  show('boom', { persist: true });

  act(() => void fireEvent.keyDown(document.body, { key: 'Escape', ...init }));
  passTime();
  expect(toasts()).toHaveLength(1);
});

test('an Escape that something else already took leaves it open', () => {
  render(
    <>
      <input aria-label="field" onKeyDown={(event) => event.preventDefault()} />
      <Toaster />
    </>,
  );
  show('boom', { persist: true });

  act(() => void fireEvent.keyDown(screen.getByRole('textbox', { name: 'field' }), { key: 'Escape' }));
  passTime();
  expect(toasts()).toHaveLength(1);
});
