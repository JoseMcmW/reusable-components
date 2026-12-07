import { brand } from '@/shared/content/brand';

/** Side panel of the access pages. Its content comes from shared/content/brand.ts. */
export function BrandPanel() {
  return (
    <aside className="hidden flex-col justify-end gap-3 border-r bg-card p-14 split:flex">
      {brand.logo && <img src={brand.logo} alt={brand.title} className="mb-auto h-10 self-start" />}
      <p className="text-4xl leading-tight font-bold wrap-anywhere">{brand.headline}</p>
      <p className="text-sm text-muted-foreground">{brand.tagline}</p>
    </aside>
  );
}
