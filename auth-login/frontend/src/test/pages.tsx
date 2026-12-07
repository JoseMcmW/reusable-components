import { useQuery } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import type { RouteObject } from 'react-router';
import { RequireRole } from '@/app/layouts/RequireRole';
import { paths } from '@/app/routes';
import { LogoutButton, useMe } from '@/features/auth';
import { http } from '@/shared/lib/http';

/*
 * Stand-ins for the private pages. The tests of the access flows render these instead of the
 * pages of the application, so replacing the home page does not break them.
 */
const HOME_TITLE = 'Test home';
const ADMIN_TITLE = 'Test admin';

function TestHome() {
  const { data: user } = useMe();
  return (
    <>
      <h1>{HOME_TITLE}</h1>
      <p>Signed in as {user?.email}</p>
      <LogoutButton />
    </>
  );
}

function TestAdmin() {
  const ping = useQuery({ queryKey: ['admin', 'ping'], queryFn: () => http.get('/admin/ping').then(() => true) });
  return (
    <>
      <h1>{ADMIN_TITLE}</h1>
      {ping.data && <p>Admin confirmed</p>}
    </>
  );
}

export const testPages: RouteObject[] = [
  { path: paths.home, Component: TestHome },
  {
    element: <RequireRole role="admin" />,
    children: [{ path: paths.admin, Component: TestAdmin }],
  },
];

export const findHome = () => screen.findByRole('heading', { name: HOME_TITLE });
export const findSignedInAs = (email: string) => screen.findByText(`Signed in as ${email}`);
export const findAdmin = () => screen.findByRole('heading', { name: ADMIN_TITLE });
export const findAdminConfirmed = () => screen.findByText('Admin confirmed');
