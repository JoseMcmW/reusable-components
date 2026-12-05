import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

/** Token of an email link. It is kept in memory and removed from the address bar and the history. */
export function useLinkToken(): string {
  const [searchParams, setSearchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get('token') ?? '');
  const isInUrl = searchParams.has('token');

  useEffect(() => {
    if (!isInUrl) return;
    setSearchParams(
      (params) => {
        params.delete('token');
        return params;
      },
      { replace: true },
    );
  }, [isInUrl, setSearchParams]);

  return token;
}
