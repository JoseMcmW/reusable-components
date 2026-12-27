import { useSyncExternalStore } from 'react';
import { dismissToast, getToast, subscribeToToast } from '../lib/toast';
import { AlertIcon } from './icons';

/**
 * The only place where a general failure is told, so it is announced to assistive technology. The live region is always
 * in the page: one that appears together with its message may not be read.
 */
export function Toaster() {
  const toast = useSyncExternalStore(subscribeToToast, getToast);

  return (
    <div aria-live="assertive" aria-atomic="true" className="pointer-events-none fixed inset-x-4 bottom-4 z-20 grid justify-items-center">
      {toast && (
        <div
          key={toast.id}
          data-testid="toast"
          onClick={dismissToast}
          className="pointer-events-auto flex max-w-90 cursor-pointer items-start gap-3 rounded-2xl border border-destructive/50 bg-card px-4 py-3.5 text-sm shadow-xl wrap-anywhere"
        >
          <AlertIcon className="text-destructive" />
          <span className="min-w-0">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
