/** Public API of the home feature. */
export const homePages = {
  home: async () => ({ Component: (await import('./pages/HomePage')).HomePage }),
  admin: async () => ({ Component: (await import('./pages/AdminPage')).AdminPage }),
};
