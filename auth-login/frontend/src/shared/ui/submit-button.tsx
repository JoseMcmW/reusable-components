import { useEffect, useRef, type ComponentProps } from 'react';
import { Button } from './button';
import { Spinner } from './spinner';

type Props = ComponentProps<typeof Button> & { pending: boolean; pendingLabel: string };

/**
 * While it sends it cannot be pressed again, and it keeps its size: the idle label stays in place, hidden.
 * A disabled button loses the focus, so it takes it back when the answer arrives and nothing else claimed it.
 */
export function SubmitButton({ pending, pendingLabel, children, disabled, ...props }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const wasPending = useRef(false);

  useEffect(() => {
    const focused = document.activeElement;
    if (wasPending.current && !pending && (!focused || focused.contains(ref.current))) ref.current?.focus();
    wasPending.current = pending;
  }, [pending]);

  return (
    <Button ref={ref} type="submit" {...props} disabled={pending || disabled} aria-busy={pending}>
      {pending ? (
        <span className="grid place-items-center">
          <span className="col-start-1 row-start-1" style={{ visibility: 'hidden' }} aria-hidden="true">
            {children}
          </span>
          <span className="col-start-1 row-start-1 flex items-center gap-2">
            <Spinner />
            {pendingLabel}
          </span>
        </span>
      ) : (
        children
      )}
    </Button>
  );
}
