import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { PublicUser } from '@auth-login/contract';
import { fetchMe, login, logout } from '../api/auth-api';

const meQueryKey = ['auth', 'me'] as const;

/** Nothing fetched for a user may be visible to the next one: every query outside "auth" is private. */
function removePrivateQueries(client: QueryClient): void {
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'auth' });
}

/** Current user; data is null without a session and undefined while unknown. */
export function useMe() {
  return useQuery({
    queryKey: meQueryKey,
    queryFn: async ({ client, signal }) => {
      const user = await fetchMe();
      const previous = client.getQueryData<PublicUser | null>(meQueryKey);
      // The session ended, or now belongs to someone else (signed in from another tab)
      // A cancelled check is stale: it must not remove what belongs to the current session
      if (!signal.aborted && (!user || (previous && previous.id !== user.id))) removePrivateQueries(client);
      return user;
    },
    staleTime: 60_000,
  });
}

async function setSession(client: QueryClient, user: PublicUser | null) {
  // An answer still in flight belongs to the previous session
  await client.cancelQueries({ queryKey: meQueryKey });
  removePrivateQueries(client);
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
  return useMutation({ mutationFn: logout, onSuccess: () => setSession(client, null) });
}
