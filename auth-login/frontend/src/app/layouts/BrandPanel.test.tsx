import { render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { brand } from '@/shared/content/brand';
import { BrandPanel } from './BrandPanel';

afterEach(() => {
  brand.panelImage = '';
});

test('has no image until one is configured', () => {
  const { container } = render(<BrandPanel />);
  expect(container.querySelector('img')).toBeNull();
});

test('shows the configured image as decoration', () => {
  brand.panelImage = '/panel.svg';
  const { container, queryByRole } = render(<BrandPanel />);

  expect(container.querySelector('img')).toHaveAttribute('src', '/panel.svg');
  // An empty alt keeps it away from screen readers
  expect(queryByRole('img')).toBeNull();
});
