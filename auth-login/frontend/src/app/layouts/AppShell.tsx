import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Toaster } from '@/shared/ui/toaster';

const SCROLLER_ID = 'app-scroll';

/**
 * The page scrolls in its own container, so the toaster below it takes room of the screen and never covers a control.
 * Code that scrolls the page has to use this element, not the window.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);

  // The arrow and page keys scroll what has the focus: without it they would do nothing until the first click
  useEffect(() => {
    if (document.activeElement === document.body) scroller.current?.focus();
  }, []);

  return (
    <div className="flex h-dvh flex-col">
      {/* Not a stop of the tab order, which Firefox would make of any scrollable element */}
      <div ref={scroller} id={SCROLLER_ID} tabIndex={-1} className="ui-scroll">
        {children}
      </div>
      <Toaster />
    </div>
  );
}

/** Root of the routes: each screen starts at its top. */
export function Screens() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const scroller = document.getElementById(SCROLLER_ID);
    if (scroller) scroller.scrollTop = 0;
  }, [pathname]);

  return <Outlet />;
}
