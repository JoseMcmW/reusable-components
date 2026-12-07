import { Link } from 'react-router';
import { PageHeading } from '@/shared/ui/page-heading';
import { paths } from '../routes';
import { texts } from '@/shared/content/texts';

export function NotFoundPage() {
  return (
    <>
      <PageHeading title={texts.notFound.title} description={texts.notFound.description} />
      <Link className="text-link justify-self-start" to={paths.home}>
        {texts.links.goHome}
      </Link>
    </>
  );
}
