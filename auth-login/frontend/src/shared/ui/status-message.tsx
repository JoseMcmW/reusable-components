import { cn } from 'cn';
import { useEffect, useRef, type ReactNode } from 'react';
import { Alert, AlertDescription } from './alert';

interface Props {
  tone: 'error' | 'success';
  /** Moves the focus to the message, for outcomes that replace or disable the focused control. */
  focus?: boolean;
  children: ReactNode;
}

export function StatusMessage({ tone, focus = false, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const isError = tone === 'error';

  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);

  return (
    <Alert
      ref={ref}
      tabIndex={focus ? -1 : undefined}
      role={isError ? 'alert' : 'status'}
      className={cn('px-3 py-2.5 wrap-anywhere', isError ? 'border-destructive/60' : 'border-success/60')}
    >
      <AlertDescription className={isError ? 'text-destructive' : 'text-success'}>{children}</AlertDescription>
    </Alert>
  );
}
