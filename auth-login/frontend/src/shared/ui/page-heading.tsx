import type { ReactNode } from 'react';

/** Single h1 of a page; it also names the browser tab. */
export function PageHeading({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <header className="grid gap-1">
      <title>{title}</title>
      <h1 className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere">{title}</h1>
      {description && <p className="text-sm wrap-anywhere text-muted-foreground">{description}</p>}
    </header>
  );
}
