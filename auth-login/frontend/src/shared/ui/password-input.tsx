import { cn } from 'cn';
import { useState, type ComponentProps } from 'react';
import { texts } from '../content/texts';
import { Button } from './button';
import { Input } from './input';

/** Password input with a button that shows or hides what was typed. */
export function PasswordInput(props: ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? 'text' : 'password'}
        // While visible it is a text field: keep the browser from correcting or capitalizing it
        autoCapitalize="none"
        spellCheck={false}
        className={cn('pr-13', props.className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute inset-y-0 right-1 my-auto size-11 text-muted-foreground"
        aria-label={visible ? texts.fields.hidePassword : texts.fields.showPassword}
        onClick={() => setVisible(!visible)}
      >
        <svg
          className="size-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M3 3l18 18" />}
        </svg>
      </Button>
    </div>
  );
}
