import { cn } from 'cn';
import { texts } from '../content/texts';
import { Spinner } from './spinner';

interface Props {
  label?: string;
  fullScreen?: boolean;
}

export function LoadingState({ label = texts.common.loading, fullScreen = false }: Props) {
  return (
    <div
      role="status"
      className={cn('flex items-center justify-center gap-3 text-sm text-muted-foreground', fullScreen && 'min-h-dvh')}
    >
      <Spinner />
      {label}
    </div>
  );
}
