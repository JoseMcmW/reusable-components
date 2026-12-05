import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAuthConfig, forgotPassword, register, resendVerification, resetPassword, verifyEmail } from '../api/auth-api';
import { expireSession } from './session';

export function useAuthConfig() {
  return useQuery({ queryKey: ['auth', 'config'], queryFn: fetchAuthConfig, staleTime: Infinity });
}

export const useRegister = () => useMutation({ mutationFn: register });
export const useResendVerification = () => useMutation({ mutationFn: resendVerification });
export const useForgotPassword = () => useMutation({ mutationFn: forgotPassword });

export function useResetPassword() {
  const client = useQueryClient();
  return useMutation({ mutationFn: resetPassword, onSuccess: () => expireSession(client) });
}

/**
 * The email link points to the page, which sends the token with a POST. Modelled as a query
 * so that the single-use token is sent once, even when effects run twice.
 */
export function useVerifyEmail(token: string) {
  return useQuery({
    queryKey: ['auth', 'verify-email', token],
    queryFn: async () => {
      await verifyEmail({ token });
      return true;
    },
    enabled: token !== '',
    staleTime: Infinity,
    gcTime: Infinity,
    retryOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
}
