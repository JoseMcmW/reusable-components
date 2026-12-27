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
};

/** What the field holds, told by its type. */
const icons: Partial<Record<string, typeof MailIcon>> = { email: MailIcon, password: LockIcon };

/** Labelled input with its hint and error linked for assistive technology. */
export function FormField({ label, error, hint, meets, className, onChange, ...props }: Props) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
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
      <div className="@container relative grid">
        {Icon && <Icon className="ui-field-icon @max-[14rem]:hidden" />}
        <Control
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          // A narrow field, such as with large text on a small screen, gives the room of the icon to what is typed
          className={cn(Icon && '@min-[14rem]:pl-12', className)}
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
        <p id={errorId} className="flex items-start gap-1.5 text-sm text-destructive">
          <AlertIcon className="mt-0.5 size-4" />
          <span className="min-w-0">{error}</span>
        </p>
      )}
    </div>
  );
}
