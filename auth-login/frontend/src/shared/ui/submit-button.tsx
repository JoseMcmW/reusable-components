import type { ComponentProps } from 'react';
import { Button } from './button';
import { Spinner } from './spinner';

type Props = ComponentProps<typeof Button> & { pending: boolean; pendingLabel: string };

export function SubmitButton({ pending, pendingLabel, children, ...props }: Props) {
  return (
    <Button type="submit" {...props} disabled={pending} aria-busy={pending}>
      {pending ? (
        <>
          <Spinner />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
