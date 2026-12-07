import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { createQueryClient } from '@/app/query-client';
import { createRoutes } from '@/app/router';
import { testPages } from './pages';

/** Renders the whole application at a given address, with stand-ins as private pages unless others are given. */
export function renderApp(url: string, pages: RouteObject[] = testPages) {
  const user = userEvent.setup();
  const router = createMemoryRouter(createRoutes(pages), { initialEntries: [url] });
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  const location = () => router.state.location.pathname + router.state.location.search;
  return { user, router, location, client };
}
