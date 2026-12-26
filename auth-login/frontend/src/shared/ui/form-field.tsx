import { useId, type ComponentProps } from 'react';
import { Input } from './input';
import { Label } from './label';
import { PasswordInput } from './password-input';

type Props = ComponentProps<typeof Input> & {
  label: string;
  error?: string;
  hint?: string;
  /** Announces the error as it appears, for one that arrives after the field may already have the focus. */
  announce?: boolean;
};

/** Labelled input with its hint and error linked for assistive technology. */
export function FormField({ label, error, hint, announce = false, ...props }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const Control = props.type === 'password' ? PasswordInput : Input;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Control id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy || undefined} {...props} />
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role={announce ? 'alert' : undefined} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
