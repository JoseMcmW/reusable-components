import { useEffect } from 'react';
import { showErrorToast } from '../lib/toast';

/** Shows a general failure as a toast, once for each error: nothing of it stays in the page. */
export function ErrorToast({ error, message }: { error: unknown; message: string }) {
  useEffect(() => {
    showErrorToast(message);
  }, [error, message]);

  return null;
}
