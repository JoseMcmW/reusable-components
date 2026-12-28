/** The person picks one of these; without a choice, the theme of the operating system applies. */
export const themes = ['light', 'dark'] as const;
export type Theme = (typeof themes)[number];

/** Also read by public/theme-init.js, before the application loads. */
const STORAGE_KEY = 'theme';

const isTheme = (value: unknown): value is Theme => themes.includes(value as Theme);

/** The theme the person chose in this browser, or null while the system decides. */
export function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    // Storage can be blocked by the browser
    return null;
  }
}

/** The theme the page is showing: the chosen one, or else the one of the operating system. */
export function effectiveTheme(): Theme {
  const stored = storedTheme();
  if (stored) return stored;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Calls back when another tab changes the choice, once it is applied to this one. */
export function onThemeChosenElsewhere(listener: () => void): () => void {
  const onStorage = ({ key }: StorageEvent) => {
    // Without a key, the whole storage was cleared
    if (key !== null && key !== STORAGE_KEY) return;
    const theme = storedTheme();
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export function chooseTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // The choice then lasts as long as the page
  }
}
