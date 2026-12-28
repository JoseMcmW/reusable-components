import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { dismissToast, getToast, subscribeToToast, type Toast } from '../lib/toast';
import { texts } from '../content/texts';
import { AlertIcon, CloseIcon } from './icons';

/**
 * The only place where a general failure is told, so it is announced to assistive technology. It is a row under the
 * page (see AppShell), not a layer over it. The live region is always there: one that appears together with its
 * message may not be read.
 */
export function Toaster() {
  const toast = useSyncExternalStore(subscribeToToast, getToast);

  return (
    <div aria-live="assertive" aria-atomic="true" className="@container relative z-20 grid shrink-0 justify-items-center border-border px-4 not-empty:border-t">
      {toast && <ToastCard key={toast.id} toast={toast} />}
    </div>
  );
}

function ToastCard({ toast }: { toast: Toast }) {
  const ref = useRef<HTMLDivElement>(null);
  // Where the focus was before it entered the toast
  const origin = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const card = ref.current!;
    // The page just lost the room of this row: what the person is using may be out of view
    const frame = requestAnimationFrame(() => {
      const focused = document.activeElement;
      if (focused && focused !== document.body) focused.scrollIntoView?.({ block: 'nearest' });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (!card.contains(document.activeElement)) return;
      // However it leaves, also on its own, the focus does not leave with it. Its origin may have left with its screen
      const target = origin.current?.isConnected ? origin.current : document.querySelector<HTMLElement>('main h1');
      target?.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Not the Escape that cancels a composition (IME), nor the repeats of a held key
      if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return;
      // Safari tells the Escape of a composition only by its key code
      if (!event.isComposing && event.keyCode !== 229) dismissToast();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div
      ref={ref}
      data-testid="toast"
      // A click only closes it: the focus stays on what the person was using, and its keys keep scrolling the page
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => dismissToast()}
      onFocus={(event) => {
        const from = event.relatedTarget as HTMLElement | null;
        // Without one, as when the window gets the focus back, the last known origin is kept
        if (from && !event.currentTarget.contains(from)) origin.current = from;
      }}
      className="mt-[min(0.5rem,1dvh)] mb-[min(1rem,2dvh)] flex max-h-[max(40dvh,4rem)] max-w-90 cursor-pointer items-start gap-3 overflow-y-auto rounded-2xl border border-destructive/50 bg-card px-4 py-3.5 text-sm shadow-xl wrap-anywhere"
    >
      {/* A narrow toast, such as with large text on a small screen, gives the room of the icon to the message */}
      <AlertIcon className="text-destructive @max-[14rem]:hidden" />
      <span className="min-w-0">{toast.message}</span>
      {/* The whole toast closes on click; the button is the way in for the keyboard */}
      <button type="button" aria-label={texts.common.closeNotice} className="-m-2 cursor-pointer rounded-lg p-2">
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}
