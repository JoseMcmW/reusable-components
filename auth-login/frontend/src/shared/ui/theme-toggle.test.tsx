import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { texts } from '@/shared/content/texts';
import { renderApp } from '@/test/render-app';

const toggle = (name: string) => screen.findByRole('button', { name });

type Listener = () => void;
let listeners: Set<Listener>;
let scheme: 'light' | 'dark';

/** jsdom has no matchMedia: the system preference is simulated, and it can change while the page is open. */
function systemPrefers(value: 'light' | 'dark') {
  scheme = value;
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === '(prefers-color-scheme: dark)' && scheme === 'dark';
    },
    media: query,
    addEventListener: (_type: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_type: string, listener: Listener) => listeners.delete(listener),
  }));
}

/** The listener is registered in a passive effect: it may not exist yet when the button first shows up. */
const listening = (count: number) => waitFor(() => expect(listeners.size).toBe(count));

const systemChangesTo = (value: 'light' | 'dark') =>
  act(() => {
    scheme = value;
    listeners.forEach((listener) => listener());
  });

describe('ThemeToggle', () => {
  beforeEach(() => {
    listeners = new Set();
    systemPrefers('light');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('follows the system until it is clicked, and stores nothing', async () => {
    renderApp('/login');

    expect(await toggle(texts.theme.dark)).toBeVisible();
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(localStorage).toHaveLength(0);
  });

  it('starts from the dark system theme and offers the light one', async () => {
    systemPrefers('dark');

    renderApp('/login');

    expect(await toggle(texts.theme.light)).toBeVisible();
  });

  it('applies and remembers the opposite of the current theme, and goes back on the second click', async () => {
    const { user } = renderApp('/login');

    await user.click(await toggle(texts.theme.dark));

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    await user.click(await toggle(texts.theme.light));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('theme')).toBe('light');
    expect(await toggle(texts.theme.dark)).toBeVisible();
  });

  it('shows the remembered theme', async () => {
    localStorage.setItem('theme', 'dark');

    renderApp('/login');

    expect(await toggle(texts.theme.light)).toBeVisible();
  });

  it('follows the system when it changes while no theme is chosen', async () => {
    renderApp('/login');
    expect(await toggle(texts.theme.dark)).toBeVisible();
    await listening(1);

    systemChangesTo('dark');
    expect(await toggle(texts.theme.light)).toBeVisible();
    systemChangesTo('light');
    expect(await toggle(texts.theme.dark)).toBeVisible();
  });

  it('ignores the system once a theme is chosen, and stops listening to it', async () => {
    const { user } = renderApp('/login');
    await listening(1);
    await user.click(await toggle(texts.theme.dark));
    await listening(0);

    systemChangesTo('dark');
    systemChangesTo('light');

    expect(await toggle(texts.theme.light)).toBeVisible();
  });

  it('ignores the system when a theme was already remembered', async () => {
    localStorage.setItem('theme', 'light');
    systemPrefers('dark');

    renderApp('/login');

    expect(await toggle(texts.theme.dark)).toBeVisible();
    // Give the effects the chance to run: nothing may have been registered
    await act(async () => {});
    expect(listeners.size).toBe(0);
  });

  it('follows the choice made in another tab, and the system again if it is cleared', async () => {
    renderApp('/login');
    await toggle(texts.theme.dark);
    // Both listeners of the button are registered together
    await listening(1);
    const fromOtherTab = (key: string | null) => act(() => void window.dispatchEvent(new StorageEvent('storage', { key })));

    localStorage.setItem('theme', 'dark');
    fromOtherTab('unrelated');
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    fromOtherTab('theme');
    expect(await toggle(texts.theme.light)).toBeVisible();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    localStorage.clear();
    fromOtherTab(null);
    expect(await toggle(texts.theme.dark)).toBeVisible();
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });

  it('removes its listener when it unmounts', async () => {
    renderApp('/login');
    await toggle(texts.theme.dark);
    await listening(1);

    cleanup();

    expect(listeners.size).toBe(0);
  });

  it('works without matchMedia: light until a theme is chosen', async () => {
    vi.stubGlobal('matchMedia', undefined);

    const { user } = renderApp('/login');
    await user.click(await toggle(texts.theme.dark));

    expect(await toggle(texts.theme.light)).toBeVisible();
  });

  it('works when matchMedia cannot be listened to', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));

    renderApp('/login');

    expect(await toggle(texts.theme.dark)).toBeVisible();
  });

  it('works when localStorage throws: the choice lasts while the page is open', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    const { user } = renderApp('/login');
    await user.click(await toggle(texts.theme.dark));

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(await toggle(texts.theme.light)).toBeVisible();
    vi.restoreAllMocks();
  });
});
