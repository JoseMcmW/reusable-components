// Applies the remembered theme before the first paint. Same key as src/shared/theme/theme.ts.
// A separate file, so that a Content-Security-Policy does not need to allow inline scripts.
try {
  const theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch {
  // Storage blocked: the theme of the system applies
}
