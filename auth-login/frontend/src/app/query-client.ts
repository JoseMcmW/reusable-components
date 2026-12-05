import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { expireSession } from '@/features/auth';
import { isApiError } from '@/shared/lib/api-error';

export function createQueryClient(): QueryClient {
  // Any request answering "no session" signs the user out in the interface
  const onError = (error: Error) => {
    if (isApiError(error, 'UNAUTHENTICATED')) expireSession(client);
  };

  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      // "always": while offline requests fail with a visible error instead of waiting forever
      queries: { retry: false, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  });

  return client;
}
