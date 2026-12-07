import { useId, useState } from 'react';
import { texts } from '../content/texts';
import { chooseTheme, storedTheme, themes, type Theme } from '../theme/theme';

/** Lets the person choose the theme; the choice is remembered in this browser. */
export function ThemeSelect() {
  const id = useId();
  const [theme, setTheme] = useState(storedTheme);

  return (
    <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
      <label htmlFor={id}>{texts.theme.label}</label>
      <select
        id={id}
        className="h-9 rounded-md border border-input bg-background px-2 text-foreground"
        value={theme}
        onChange={(event) => {
          const next = event.target.value as Theme;
          chooseTheme(next);
          setTheme(next);
        }}
      >
        {themes.map((value) => (
          <option key={value} value={value}>
            {texts.theme[value]}
          </option>
        ))}
      </select>
    </div>
  );
}
