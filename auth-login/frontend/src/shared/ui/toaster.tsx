import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { dismissToast, getToast, subscribeToToast } from '../lib/toast';
import { texts } from '../content/texts';
import { AlertIcon, CloseIcon } from './icons';

/**
 * The only place where a general failure is told, so it is announced to assistive technology. The live region is always
 * in the page: one that appears together with its message may not be read.
 */
export function Toaster() {
  const toast = useSyncExternalStore(subscribeToToast, getToast);
  const toastRef = useRef<HTMLDivElement>(null);
  // Where the focus was before it entered a toast: closing removes the focused button from the page
  const origin = useRef<{ toast: number; element: HTMLElement }>(null);

  const close = useCallback(() => {
    const hadFocus = toastRef.current?.contains(document.activeElement);
    dismissToast();
    if (hadFocus && origin.current?.toast === toast?.id) origin.current?.element.focus();
  }, [toast]);

  // The toast lies over the bottom of the page: on a small screen, index.css gives that room to scroll past it
  useLayoutEffect(() => {
    const element = toastRef.current;
    if (!element) return;
    const root = document.documentElement.style;
    const reserve = () => root.setProperty('--toast-room', `${element.offsetHeight + 24}px`);
    reserve();
    window.addEventListener('resize', reserve);
    return () => {
      window.removeEventListener('resize', reserve);
      root.removeProperty('--toast-room');
    };
  }, [toast]);

  useEffect(() => {
    if (!toast) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Not the Escape that cancels a composition (IME), nor the repeats of a held key
      if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return;
      // Safari tells the Escape of a composition only by its key code
      if (!event.isComposing && event.keyCode !== 229) close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [toast, close]);

  return (
    <div aria-live="assertive" aria-atomic="true" className="@container pointer-events-none fixed inset-x-4 bottom-4 z-20 grid justify-items-center">
      {toast && (
        <div
          key={toast.id}
          ref={toastRef}
          data-testid="toast"
          onClick={close}
          onFocus={(event) => {
            const from = event.relatedTarget as HTMLElement | null;
            // Without one, as when the window gets the focus back, the last known origin is kept
            if (from && !event.currentTarget.contains(from)) origin.current = { toast: toast.id, element: from };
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
