import { cn } from 'cn';
import { useEffect, useRef, type ReactNode } from 'react';
import { showErrorToast } from '../lib/toast';
import { Alert, AlertDescription } from './alert';

interface Props {
  tone: 'error' | 'success';
  /** Moves the focus to the message, for outcomes that replace or disable the focused control. */
  focus?: boolean;
  /** Repeats the message as a toast. For the failure of something the person just did. */
  toast?: string;
  /** Identifies the failure, so that the same text is shown again when it fails twice. */
  toastKey?: unknown;
  children: ReactNode;
}

export function StatusMessage({ tone, focus = false, toast, toastKey, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const isError = tone === 'error';

  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);

  useEffect(() => {
    if (toast) showErrorToast(toast);
  }, [toast, toastKey]);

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
