import { cn } from 'cn';
import { Spinner } from './spinner';

export function LoadingState({ label = 'Cargando…', fullScreen = false }) {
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
