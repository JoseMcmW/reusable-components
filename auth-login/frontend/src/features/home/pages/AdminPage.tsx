import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { errorMessage } from '@/shared/lib/error-messages';
import { Button } from '@/shared/ui/button';
import { LoadingState } from '@/shared/ui/loading-state';
import { PageHeading } from '@/shared/ui/page-heading';
import { StatusMessage } from '@/shared/ui/status-message';
import { pingAdmin } from '../api/admin-api';

export function AdminPage() {
  const ping = useQuery({ queryKey: ['admin', 'ping'], queryFn: pingAdmin });

  function content() {
    // A background refetch keeps the content; only the first load and a retry show the loader
    if (ping.isPending || (ping.isError && ping.isFetching)) return <LoadingState label="Comprobando permisos…" />;
    if (ping.isError) {
      return (
        <>
          <StatusMessage tone="error">{errorMessage(ping.error)}</StatusMessage>
          <Button onClick={() => void ping.refetch()}>Reintentar</Button>
        </>
      );
    }
    return <StatusMessage tone="success">La API confirmó tu acceso de administrador.</StatusMessage>;
  }

  return (
    <>
      <PageHeading title="Administración" description="Página visible solo para administradores." />
      {content()}
      <Link className="text-link justify-self-start" to={paths.home}>
        Volver al inicio
      </Link>
    </>
  );
}
