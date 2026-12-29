import { toast } from 'sonner';

export const TOAST_DURATION_MS = 8000;

/** One at a time: a new one replaces the previous. */
let current: string | number | undefined;

/**
 * With `persist` it stays until closed: for a message that is nowhere else, so nobody loses it for reading slowly
 * (WCAG 2.2.1). Returns the id to dismiss that toast and no later one.
 */
export function showErrorToast(message: string, { persist = false } = {}) {
  dismissToast();
  current = toast.error(message, { duration: persist ? Infinity : TOAST_DURATION_MS, testId: 'toast' });
  return current;
}

export function dismissToast(id?: string | number) {
  if (current === undefined || (id !== undefined && id !== current)) return;
  toast.dismiss(current);
  current = undefined;
}
