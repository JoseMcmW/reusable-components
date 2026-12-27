import { Outlet } from 'react-router';
import { BrandMark } from '@/shared/ui/brand-mark';
import { ThemeToggle } from '@/shared/ui/theme-toggle';
import { BrandPanel } from './BrandPanel';
import { Motif } from './Motif';

export function PublicLayout() {
  return (
    <div className="ui-stage">
      <Motif />
      <BrandPanel />
      <main className="mx-auto grid w-full max-w-md min-w-0 gap-5">
        {/* Where the side column is hidden, the brand heads the form */}
        <div className="flex min-w-0 justify-center split:hidden">
          <BrandMark />
        </div>
        <div className="ui-card">
          <div className="ui-enter grid grid-cols-[minmax(0,1fr)] gap-5">
            <Outlet />
          </div>
        </div>
      </main>
      <ThemeToggle />
    </div>
  );
}
