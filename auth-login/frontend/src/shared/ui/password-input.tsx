import { cn } from 'cn';
import { useState, type ComponentProps } from 'react';
import { texts } from '../content/texts';
import { Button } from './button';
import { EyeIcon, EyeOffIcon } from './icons';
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
        className="absolute inset-y-0 right-1 my-auto text-muted-foreground"
        aria-label={visible ? texts.fields.hidePassword : texts.fields.showPassword}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </Button>
    </div>
  );
}
