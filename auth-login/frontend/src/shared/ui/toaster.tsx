import { useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { dismissToast, getToast, subscribeToToast } from '../lib/toast';
import { texts } from '../content/texts';
import { AlertIcon, CloseIcon } from './icons';

/**
 * The only place where a general failure is told, so it is announced to assistive technology. The live region is always
 * in the page: one that appears together with its message may not be read.
 */
export function Toaster() {
  const toast = useSyncExternalStore(subscribeToToast, getToast);
  // Where the focus was before it entered the toast: closing removes the focused button from the page
  const returnFocus = useRef<HTMLElement | null>(null);

  function close(event: MouseEvent<HTMLDivElement>) {
    const hadFocus = event.currentTarget.contains(document.activeElement);
    dismissToast();
    if (hadFocus) returnFocus.current?.focus();
  }

  return (
    <div aria-live="assertive" aria-atomic="true" className="@container pointer-events-none fixed inset-x-4 bottom-4 z-20 grid justify-items-center">
      {toast && (
        <div
          key={toast.id}
          data-testid="toast"
          onClick={close}
          onFocus={(event) => {
            const from = event.relatedTarget as HTMLElement | null;
            if (!event.currentTarget.contains(from)) returnFocus.current = from;
          }}
          className="pointer-events-auto flex max-h-[calc(100dvh-2rem)] max-w-90 overflow-y-auto cursor-pointer items-start gap-3 rounded-2xl border border-destructive/50 bg-card px-4 py-3.5 text-sm shadow-xl wrap-anywhere"
        >
          {/* A narrow toast, such as with large text on a small screen, gives the room of the icon to the message */}
          <AlertIcon className="text-destructive @max-[14rem]:hidden" />
          <span className="min-w-0">{toast.message}</span>
          {/* The whole toast closes on click; the button is the way in for the keyboard */}
          <button type="button" aria-label={texts.common.closeNotice} className="-m-2 cursor-pointer rounded-lg p-2">
            <CloseIcon className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
