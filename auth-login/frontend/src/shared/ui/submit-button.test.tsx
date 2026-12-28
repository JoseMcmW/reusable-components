import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { SubmitButton } from './submit-button';

const page = (pending: boolean) => (
  <div tabIndex={-1} data-testid="scroller">
    <input aria-label="field" />
    <SubmitButton pending={pending} pendingLabel="sending">
      send
    </SubmitButton>
  </div>
);

test('takes the focus back when it fell to the container of the page', () => {
  const { rerender } = render(page(true));
  screen.getByTestId('scroller').focus();

  rerender(page(false));
  expect(screen.getByRole('button', { name: 'send' })).toHaveFocus();
});

test('leaves the focus where the person moved it', () => {
  const { rerender } = render(page(true));
  screen.getByRole('textbox').focus();

  rerender(page(false));
  expect(screen.getByRole('textbox')).toHaveFocus();
});
