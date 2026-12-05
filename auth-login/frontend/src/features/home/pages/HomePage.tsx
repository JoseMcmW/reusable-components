import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { useLogout, useMe } from '@/features/auth';
import { errorMessage } from '@/shared/lib/error-messages';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { SubmitButton } from '@/shared/ui/submit-button';

export function HomePage() {
  const { data: user } = useMe();
  const logout = useLogout();

  if (!user) return null;

  return (
    <>
      <PageHeading title="Tu cuenta" description={`Sesión iniciada como ${user.email}`} />
      <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Todavía no hay contenido acá.
      </p>
      {user.role === 'admin' && (
        <Link className="text-link justify-self-start" to={paths.admin}>
          Panel de administración
        </Link>
      )}
      {logout.error && (
        <StatusMessage tone="error" focus>
          {errorMessage(logout.error)}
        </StatusMessage>
      )}
      <SubmitButton type="button" pending={logout.isPending} pendingLabel="Saliendo…" onClick={() => logout.mutate()}>
        Salir
      </SubmitButton>
    </>
  );
}
