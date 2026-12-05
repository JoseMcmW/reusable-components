import { Link, Outlet } from 'react-router';
import { useMe, type Role } from '@/features/auth';
import { PageHeading } from '@/shared/ui/page-heading';
import { paths } from '../routes';

/** Child of ProtectedLayout. Only hides the page: the API enforces the authorization. */
export function RequireRole({ role }: { role: Role }) {
  const { data: user } = useMe();

  if (user?.role === role) return <Outlet />;

  return (
    <>
      <PageHeading title="No tenés acceso" description="Tu cuenta no tiene permiso para ver esta página." />
      <Link className="text-link justify-self-start" to={paths.home}>
        Volver al inicio
      </Link>
    </>
  );
}
