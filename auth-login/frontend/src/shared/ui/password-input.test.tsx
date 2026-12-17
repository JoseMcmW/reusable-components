import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { texts } from '../content/texts';
import { FormField } from './form-field';

test('shows and hides the password without losing what was typed', async () => {
  const user = userEvent.setup();
  render(<FormField label={texts.fields.password} type="password" />);
  const input = screen.getByLabelText(texts.fields.password);

  await user.type(input, 'secret');
  expect(input).toHaveAttribute('type', 'password');

  await user.click(screen.getByRole('button', { name: texts.fields.showPassword }));
  expect(input).toHaveAttribute('type', 'text');
  expect(input).toHaveValue('secret');

  await user.click(screen.getByRole('button', { name: texts.fields.hidePassword }));
  expect(input).toHaveAttribute('type', 'password');
});

test('other fields have no button', () => {
  render(<FormField label={texts.fields.email} type="email" />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
