import { useEffect, useRef, type ReactNode } from 'react';
import { showErrorToast } from '../lib/toast';
import { AlertIcon, CheckIcon } from './icons';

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
    <div
      ref={ref}
      tabIndex={focus ? -1 : undefined}
      role={isError ? 'alert' : 'status'}
      data-tone={tone}
      className="ui-notice"
    >
      {isError ? <AlertIcon /> : <CheckIcon />}
      <p className="min-w-0 self-center">{children}</p>
    </div>
  );
}
