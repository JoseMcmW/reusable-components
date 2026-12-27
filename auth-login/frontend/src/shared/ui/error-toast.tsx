import { useEffect } from 'react';
import { dismissToast, showErrorToast } from '../lib/toast';

/**
 * Shows a general failure as a toast, once for each error: nothing of it stays in the page. So the toast stays until
 * closed, or until what failed is tried again or left.
 */
export function ErrorToast({ error, message }: { error: unknown; message: string }) {
  useEffect(() => {
    const id = showErrorToast(message, { persist: true });
    return () => dismissToast(id);
  }, [error, message]);

  return null;
}
