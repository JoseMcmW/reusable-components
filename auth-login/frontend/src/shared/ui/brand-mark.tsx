import { brand } from '../content/brand';

/** Logo and name of the application. Without a logo file it draws a mark in the brand color. */
export function BrandMark() {
  return (
    <div className="flex min-w-0 items-center gap-3 text-lg font-bold">
      {brand.logo ? (
        <img src={brand.logo} alt="" className="h-10 max-w-40 shrink-0 object-contain" />
      ) : (
        <span className="ui-mark" aria-hidden="true">
          <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
            <path d="M12 3 21 12 12 21 3 12z" />
            <path d="M12 8.500 15.500 12 12 15.500 8.500 12z" fill="currentColor" />
          </svg>
        </span>
      )}
      <span className="min-w-0 wrap-anywhere">{brand.title}</span>
    </div>
  );
}
