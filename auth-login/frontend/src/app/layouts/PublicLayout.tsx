import { Outlet } from 'react-router';
import { ThemeToggle } from '@/shared/ui/theme-toggle';
import { BrandPanel } from './BrandPanel';

export function PublicLayout() {
  return (
    <div className="grid min-h-dvh split:grid-cols-2">
      <BrandPanel />
      <main className="grid place-items-center px-6 py-16">
        <div className="grid w-full max-w-90 gap-5">
          <Outlet />
          <ThemeToggle />
        </div>
      </main>
    </div>
  );
}
