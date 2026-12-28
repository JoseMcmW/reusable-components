import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router';

/** Single h1 of a page; it also names the browser tab. */
export function PageHeading({ title, description }: { title: string; description?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const isFirstScreen = useLocation().key === 'default';
  const takesFocus = useRef(!isFirstScreen);

  // The link or button that led here left with its screen, and the focus with it. Taking it here tells the new screen
  // to screen readers, and the keyboard goes on from its start. An element that still has the focus keeps it
  useEffect(() => {
    if (takesFocus.current && document.activeElement?.contains(ref.current)) ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <header className="grid gap-1">
      <title>{title}</title>
      <h1 ref={ref} tabIndex={-1} className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere">
        {title}
      </h1>
      {description && <p className="text-sm wrap-anywhere text-muted-foreground">{description}</p>}
    </header>
  );
}
