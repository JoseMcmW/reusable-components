import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { Button } from '@/shared/ui/button';
import { PageHeading } from '@/shared/ui/page-heading';
import { texts } from '@/shared/content/texts';

/** Last resort: render errors and pages whose code could not be downloaded. */
export function RouteErrorPage() {
  const error = useRouteError();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="grid w-full max-w-90 gap-4">
        <PageHeading title={texts.crash.title} description={texts.crash.description} />
        <Button onClick={() => window.location.reload()}>{texts.crash.reload}</Button>
      </div>
    </main>
  );
}
