import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { MovedContext } from '@/shared/lib/arrival';

/** Root of the routes: each screen starts at its top. */
export function Screens() {
  const { pathname } = useLocation();
  const arrivedAt = useRef(pathname);
  const moved = useRef(false);

  // In a layout effect, so that the title of the new screen already finds it
  useLayoutEffect(() => {
    if (pathname !== arrivedAt.current) moved.current = true;
    // The browser would bring back where each entry of the history was, and leave the focused title out of sight
    window.history.scrollRestoration = 'manual';
    document.documentElement.scrollTop = 0;
  }, [pathname]);

  return (
    <MovedContext value={moved}>
      <Outlet />
    </MovedContext>
  );
}
