import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { LogoutButton, useMe } from '@/features/auth';
import { PageHeading } from '@/shared/ui/page-heading';
import { texts } from '@/shared/content/texts';

export function HomePage() {
  const { data: user } = useMe();

  if (!user) return null;

  return (
    <>
      <PageHeading title={texts.home.title} description={texts.home.signedInAs(user.email)} />
      <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        {texts.home.empty}
      </p>
      {user.role === 'admin' && (
        <Link className="text-link justify-self-start" to={paths.admin}>
          {texts.home.adminLink}
        </Link>
      )}
      <Link className="text-link justify-self-start" to={paths.changeEmail}>
        {texts.changeEmail.title}
      </Link>
      <LogoutButton />
    </>
  );
}
