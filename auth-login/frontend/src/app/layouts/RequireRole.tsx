import { Link, Outlet } from 'react-router';
import { useMe, type Role } from '@/features/auth';
import { PageHeading } from '@/shared/ui/page-heading';
import { paths } from '../routes';
import { texts } from '@/shared/content/texts';

/** Child of ProtectedLayout. Only hides the page: the API enforces the authorization. */
export function RequireRole({ role }: { role: Role }) {
  const { data: user } = useMe();

  if (user?.role === role) return <Outlet />;

  return (
    <>
      <PageHeading title={texts.forbidden.title} description={texts.forbidden.description} />
      <Link className="text-link justify-self-start" to={paths.home}>
        {texts.links.backHome}
      </Link>
    </>
  );
}
