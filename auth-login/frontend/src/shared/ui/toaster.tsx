import { useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { Toaster as Sonner } from 'sonner';
import { texts } from '../content/texts';
import { dismissToast } from '../lib/toast';
import { AlertIcon, CloseIcon } from './icons';

const offset = { top: 'calc(1rem + env(safe-area-inset-top, 0px))' };
// Sonner's own width is in pixels, which large text would not widen
const style = { '--width': 'min(22.5rem, 100vw - 2rem)' } as CSSProperties;

/**
 * The only place where a general failure is told: at the top of the screen, announced to assistive technology by
 * Sonner. Its looks are in index.css.
 */
export function Toaster() {
  // Where the focus was before it entered the toast
  const origin = useRef<HTMLElement>(null);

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
      // A click leaves the focus on what the person was using, and its keys keep scrolling the page
      onMouseDown={(event) => event.preventDefault()}
      // A finger that scrolls ends in `pointercancel`, which Sonner ignores: its time would stay stopped
      onPointerCancel={({ target, pointerId }) => target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId }))}
      onFocus={(event) => {
        const from = event.relatedTarget as HTMLElement | null;
        // Without one, as when the window gets the focus back, the last known origin is kept
        if (from && !event.currentTarget.contains(from)) origin.current = from;
      }}
    >
      <Sonner
        className="ui-toaster"
        position="top-center"
        visibleToasts={1}
        offset={offset}
        mobileOffset={offset}
        style={style}
        closeButton
        // No swipe to dismiss: the finger is for scrolling a long message
        swipeDirections={[]}
        // No Alt+T of its own: Sonner would also add it to the name of the region
        hotkey={[]}
        icons={{ error: <ToastIcon origin={origin} />, close: <CloseIcon className="size-4" /> }}
        containerAriaLabel={texts.common.notices}
        toastOptions={{ closeButtonAriaLabel: texts.common.closeNotice }}
      />
    </div>
  );
}

/** Read when the toast leaves: the origin may have left with its screen. */
const focusTarget = (origin: RefObject<HTMLElement | null>) =>
  origin.current?.isConnected ? origin.current : document.querySelector<HTMLElement>('main h1');

/** Sonner draws it inside every toast, so it leaves with it: the place to keep the focus from leaving too. */
function ToastIcon({ origin }: { origin: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const card = ref.current!.closest('li')!;
    return () => {
      if (!card.contains(document.activeElement)) return;
      // However it leaves, also on its own
      focusTarget(origin)?.focus();
    };
  }, [origin]);

  return (
    <span ref={ref}>
      <AlertIcon />
    </span>
  );
}
