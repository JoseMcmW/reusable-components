import { cn } from 'cn';
import { useId, useState, type ComponentProps } from 'react';
import { AlertIcon, CheckIcon, CircleIcon, LockIcon, MailIcon } from './icons';
import { Input } from './input';
import { Label } from './label';
import { PasswordInput } from './password-input';

type Props = ComponentProps<typeof Input> & {
  label: string;
  error?: string;
  hint?: string;
  /** Turns the hint into a requirement, marked as met while what is typed satisfies it. */
  meets?: (value: string) => boolean;
  /** Announces the error as it appears, for one that arrives after the field may already have the focus. */
  announce?: boolean;
};

/** What the field holds, told by its type. */
const icons: Partial<Record<string, typeof MailIcon>> = { email: MailIcon, password: LockIcon };

/** Labelled input with its hint and error linked for assistive technology. */
export function FormField({ label, error, hint, meets, announce = false, className, onChange, ...props }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [typed, setTyped] = useState('');
  const Control = props.type === 'password' ? PasswordInput : Input;
  const Icon = icons[props.type ?? ''];
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');
  const met = meets?.(typed);

  return (
    <div className="ui-field grid min-w-0 gap-1.5">
      <Label htmlFor={id} className="leading-snug font-semibold">
        {label}
      </Label>
      <div className="relative grid">
        {Icon && <Icon className="ui-field-icon" />}
        <Control
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(Icon && 'pl-12', className)}
          {...props}
          onChange={(event) => {
            if (meets) setTyped(event.target.value);
            onChange?.(event);
          }}
        />
      </div>
      {hint && (
        <p
          id={hintId}
          data-met={met}
          className={cn('flex items-start gap-1.5 text-xs text-muted-foreground', met && 'text-success')}
        >
          {meets && (met ? <CheckIcon className="size-4" /> : <CircleIcon className="size-4" />)}
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role={announce ? 'alert' : undefined} className="flex items-start gap-1.5 text-sm text-destructive">
          <AlertIcon className="mt-0.5 size-4" />
          <span className="min-w-0">{error}</span>
        </p>
      )}
    </div>
  );
}
