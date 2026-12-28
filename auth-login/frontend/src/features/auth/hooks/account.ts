import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAuthConfig, forgotPassword, register, resendVerification, resetPassword, verifyEmail } from '../api/auth-api';
import { expireSession } from './session';

/** After a failure it is asked again only on the next visit: an answer arriving later would move the form. */
export function useAuthConfig({ retryOnMount = true } = {}) {
  return useQuery({
    queryKey: ['auth', 'config'],
    queryFn: fetchAuthConfig,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retryOnMount,
  });
}

/** The email link points to the page, which sends the token and the password with a POST. */
export const useVerifyEmail = () => useMutation({ mutationFn: verifyEmail });
export const useRegister = () => useMutation({ mutationFn: register });
export const useResendVerification = () => useMutation({ mutationFn: resendVerification });
export const useForgotPassword = () => useMutation({ mutationFn: forgotPassword });

export function useResetPassword() {
  const client = useQueryClient();
  return useMutation({ mutationFn: resetPassword, onSuccess: () => expireSession(client) });
}
