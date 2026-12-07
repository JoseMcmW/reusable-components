import type { RouteObject } from 'react-router';
import { homePages } from '@/features/home';
import { RequireRole } from './layouts/RequireRole';
import { paths } from './routes';

/**
 * Pages that need a session: the place to plug in the application. Replace the example
 * home and admin pages (features/home) with your own; the access pages do not depend on them.
 */
export const privatePages: RouteObject[] = [
  { path: paths.home, lazy: homePages.home },
  {
    element: <RequireRole role="admin" />,
    children: [{ path: paths.admin, lazy: homePages.admin }],
  },
];
