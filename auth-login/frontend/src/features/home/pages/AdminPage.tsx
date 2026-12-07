import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { errorMessage } from '@/shared/lib/error-messages';
import { Button } from '@/shared/ui/button';
import { LoadingState } from '@/shared/ui/loading-state';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { pingAdmin } from '../api/admin-api';
import { texts } from '@/shared/content/texts';

export function AdminPage() {
  const ping = useQuery({ queryKey: ['admin', 'ping'], queryFn: pingAdmin });

  function content() {
    // A background refetch keeps the content; only the first load and a retry show the loader
    if (ping.isPending || (ping.isError && ping.isFetching)) return <LoadingState label={texts.admin.checking} />;
    if (ping.isError) {
      return (
        <>
          <StatusMessage tone="error">{errorMessage(ping.error)}</StatusMessage>
          <Button onClick={() => void ping.refetch()}>{texts.common.retry}</Button>
        </>
      );
    }
    return <StatusMessage tone="success">{texts.admin.confirmed}</StatusMessage>;
  }

  return (
    <>
      <PageHeading title={texts.admin.title} description={texts.admin.description} />
      {content()}
      <Link className="text-link justify-self-start" to={paths.home}>
        {texts.links.backHome}
      </Link>
    </>
  );
}
