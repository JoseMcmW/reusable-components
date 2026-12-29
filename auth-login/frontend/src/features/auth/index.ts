/** Public API of the auth feature. Pages are exposed as lazy loaders for the router. */
export const authPages = {
  login: async () => ({ Component: (await import('./pages/LoginPage')).LoginPage }),
  register: async () => ({ Component: (await import('./pages/RegisterPage')).RegisterPage }),
  verifyEmail: async () => ({ Component: (await import('./pages/VerifyEmailPage')).VerifyEmailPage }),
  forgotPassword: async () => ({ Component: (await import('./pages/ForgotPasswordPage')).ForgotPasswordPage }),
  resetPassword: async () => ({ Component: (await import('./pages/ResetPasswordPage')).ResetPasswordPage }),
  changeEmail: async () => ({ Component: (await import('./pages/ChangeEmailPage')).ChangeEmailPage }),
  confirmEmailChange: async () => ({
    Component: (await import('./pages/ConfirmEmailChangePage')).ConfirmEmailChangePage,
  }),
};

export { LogoutButton } from './components/LogoutButton';
export { useAuthConfig } from './hooks/account';
export { expireSession, useMe } from './hooks/session';
export { loginPath, safeReturnTo } from './lib/return-to';
export type { PublicUser, Role } from '@auth-login/contract';
