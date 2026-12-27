import { useEffect, useRef, type ReactNode } from 'react';
import { AlertIcon, CheckIcon } from './icons';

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
