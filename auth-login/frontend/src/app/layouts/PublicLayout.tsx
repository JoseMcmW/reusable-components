import { Outlet } from 'react-router';
import { BrandPanel } from './BrandPanel';

export function PublicLayout() {
  return (
    <div className="grid min-h-dvh split:grid-cols-2">
      <BrandPanel />
      <main className="grid place-items-center p-6">
        <div className="grid w-full max-w-90 gap-5">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
