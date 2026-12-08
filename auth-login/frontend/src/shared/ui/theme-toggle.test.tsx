import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { texts } from '@/shared/content/texts';
import { renderApp } from '@/test/render-app';

const toggle = (name: string) => screen.findByRole('button', { name });

/** jsdom has no matchMedia: the system preference is simulated. */
function systemPrefers(scheme: 'light' | 'dark') {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' && scheme === 'dark',
    media: query,
  }));
}

describe('ThemeToggle', () => {
  beforeEach(() => systemPrefers('light'));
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
});
