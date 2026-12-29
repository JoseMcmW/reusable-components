import { brand } from '@/shared/content/brand';
import { BrandMark } from '@/shared/ui/brand-mark';

/** Side column of the access pages. Its content comes from shared/content/brand.ts. */
export function BrandPanel() {
  // The end of the headline takes the brand color
  const words = brand.headline.split(' ');
  const accent = words.length > 2 ? words.splice(-2).join(' ') : '';

  return (
    <aside className="ui-enter hidden min-w-0 content-center gap-6 split:grid">
      <BrandMark />
      <p className="ui-headline">
        {words.join(' ')}
        {accent && <span className="text-primary"> {accent}</span>}
      </p>
      <p className="max-w-[36ch] leading-relaxed wrap-anywhere text-muted-foreground">{brand.tagline}</p>
      {brand.panelImage && <img src={brand.panelImage} alt="" className="h-auto max-h-[40dvh] w-auto max-w-full justify-self-start object-contain" />}
    </aside>
  );
}
