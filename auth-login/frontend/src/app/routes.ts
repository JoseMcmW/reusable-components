/**
 * Paths of the application. Email links and the OAuth callback rely on them.
 * `home` is where a user lands after signing in; if it is not "/", "/" redirects to it.
 */
export const paths = {
  home: '/' as string,
  admin: '/admin',
  login: '/login',
  register: '/register',
  verifyEmail: '/verify-email',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  changeEmail: '/change-email',
  confirmEmailChange: '/confirm-email-change',
};
