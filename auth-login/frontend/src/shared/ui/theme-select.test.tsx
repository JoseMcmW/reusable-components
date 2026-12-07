import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { texts } from '@/shared/content/texts';
import { renderApp } from '@/test/render-app';

const select = () => screen.findByLabelText(texts.theme.label);

describe('ThemeSelect', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('follows the system until a theme is chosen, and stores nothing', async () => {
    renderApp('/login');

    expect(await select()).toHaveValue('system');
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(localStorage).toHaveLength(0);
  });

  it('applies and remembers the choice, and forgets it when going back to the system', async () => {
    const { user } = renderApp('/login');

    await user.selectOptions(await select(), 'light');

    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('theme')).toBe('light');
    await user.selectOptions(await select(), 'system');
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(localStorage).toHaveLength(0);
  });

  it('shows the remembered theme', async () => {
    localStorage.setItem('theme', 'dark');

    renderApp('/login');

    expect(await select()).toHaveValue('dark');
  });
});
