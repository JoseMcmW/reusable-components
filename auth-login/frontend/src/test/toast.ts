import { screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { expect } from 'vitest';

/** The message of the toast that has not been dismissed, also in tests that do not render the toaster. */
export function shownToast() {
  const active = toast.getToasts().at(-1);
  return active && 'title' in active ? active.title : undefined;
}

/** A general failure is told only by a toast: waits for it and checks that nothing of it stayed in the page. */
export async function expectToast(message: string) {
  await waitFor(() => expect(shownToast()).toContain(message));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
}
