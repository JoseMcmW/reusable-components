import { screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { getToast } from '@/shared/lib/toast';

/** A general failure is told only by a toast: waits for it and checks that nothing of it stayed in the page. */
export async function expectToast(message: string) {
  await waitFor(() => expect(getToast()?.message).toContain(message));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
}
