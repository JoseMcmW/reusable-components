import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { PublicUser } from '@auth-login/contract';
import { fetchMe, login, logout } from '../api/auth-api';

const meQueryKey = ['auth', 'me'] as const;

/** Current user; data is null without a session and undefined while unknown. */
export function useMe() {
  return useQuery({ queryKey: meQueryKey, queryFn: fetchMe, staleTime: 60_000 });
}

async function setSession(client: QueryClient, user: PublicUser | null) {
  // An answer still in flight belongs to the previous session
  await client.cancelQueries({ queryKey: meQueryKey });
  client.setQueryData(meQueryKey, user);
}

/** Drops the session in the interface after the API reported it no longer exists. */
export function expireSession(client: QueryClient): void {
  void setSession(client, null);
}

export function useLogin() {
  const client = useQueryClient();
  return useMutation({ mutationFn: login, onSuccess: (user) => setSession(client, user) });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      await setSession(client, null);
      // Nothing fetched for this user may be visible to the next one
      client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'auth' });
    },
  });
}
