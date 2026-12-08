import { useEffect, useState } from 'react';
import { texts } from '../content/texts';
import { chooseTheme, effectiveTheme, storedTheme, type Theme } from '../theme/theme';
import { Button } from './button';

const icon = {
  className: 'size-5',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

function SunIcon() {
  return (
    <svg {...icon}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg {...icon}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

/**
 * Switches between the light and the dark theme; the choice is remembered in this browser.
 * Decision: it is the last element in the DOM, so it is the last in the tab order even though it sits at the
 * top right of the screen: the content comes first for keyboard and screen reader users.
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(effectiveTheme);
  const [chosen, setChosen] = useState(() => storedTheme() !== null);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';

  // Until a theme is chosen the system rules, so the button follows it while the page is open
  useEffect(() => {
    if (chosen || typeof matchMedia !== 'function') return;
    const query = matchMedia('(prefers-color-scheme: dark)');
    if (typeof query.addEventListener !== 'function') return;
    const sync = () => setTheme(effectiveTheme());
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, [chosen]);

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-lg"
      className="fixed top-4 right-4 z-10 size-10 bg-background text-foreground hover:bg-muted"
      aria-label={texts.theme[next]}
      onClick={() => {
        chooseTheme(next);
        setTheme(next);
        setChosen(true);
      }}
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}
