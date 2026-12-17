import { useSyncExternalStore } from 'react';
import { dismissToast, getToast, subscribeToToast } from '../lib/toast';

/**
 * Hidden from assistive technology on purpose: every toast repeats a message that is already on the page
 * with role="alert", and announcing it twice would only be noise.
 */
export function Toaster() {
  const toast = useSyncExternalStore(subscribeToToast, getToast);
  if (!toast) return null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-4 bottom-4 z-20 grid justify-items-center">
      <div
        key={toast.id}
        data-testid="toast"
        onClick={dismissToast}
        className="pointer-events-auto max-w-90 cursor-pointer rounded-lg border border-destructive/60 bg-background px-4 py-3 text-sm text-destructive shadow-lg wrap-anywhere"
      >
        {toast.message}
      </div>
    </div>
  );
}
