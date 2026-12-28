import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { texts } from '../content/texts';
import { chooseTheme, effectiveTheme, onThemeChosenElsewhere, storedTheme, type Theme } from '../theme/theme';
import { MoonIcon, SunIcon } from './icons';

/**
 * Paints the change as a circle that opens from the button. Where the browser cannot, or with reduced motion, it is
 * applied at once.
 */
function reveal(button: HTMLElement, apply: () => void) {
  const still = typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: no-preference)').matches;
  if (still || typeof document.startViewTransition !== 'function') return apply();
  const root = document.documentElement;
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const motion = getComputedStyle(root);
  root.dataset.theming = '';
  const transition = document.startViewTransition(() => flushSync(apply));
  transition.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: parseFloat(motion.getPropertyValue('--dur-theme')),
          easing: motion.getPropertyValue('--ease-enter').trim(),
          pseudoElement: '::view-transition-new(root)',
        },
      ),
    )
    // Skipped by the browser (a hidden tab, a second press): the theme is already applied
    .catch(() => undefined);
  void transition.finished.finally(() => delete root.dataset.theming);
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

  useEffect(
    () =>
      onThemeChosenElsewhere(() => {
        setTheme(effectiveTheme());
        setChosen(storedTheme() !== null);
      }),
    [],
  );

  return (
    <button
      type="button"
      className="ui-theme ui-press"
      aria-label={texts.theme[next]}
      onClick={(event) =>
        reveal(event.currentTarget, () => {
          chooseTheme(next);
          setTheme(next);
          setChosen(true);
        })
      }
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
