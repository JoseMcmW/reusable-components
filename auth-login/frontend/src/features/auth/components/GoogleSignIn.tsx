import { Button } from '@/shared/ui/button';
import { googleSignInUrl } from '../api/auth-api';
import { useAuthConfig } from '../hooks/account';
import { texts } from '@/shared/content/texts';

/** Rendered only when the backend has Google enabled. */
export function GoogleSignIn({ returnTo }: { returnTo: string }) {
  const { data } = useAuthConfig();

  if (!data?.googleEnabled) return null;

  return (
    <>
      <Button asChild variant="outline">
        <a href={googleSignInUrl(returnTo)}>{texts.google.button}</a>
      </Button>
      <p className="flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        {texts.google.separator}
      </p>
    </>
  );
}
