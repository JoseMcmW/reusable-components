import { Link } from 'react-router';
import { PageHeading } from '@/shared/ui/page-heading';
import { paths } from '../routes';

export function NotFoundPage() {
  return (
    <>
      <PageHeading title="Página no encontrada" description="La dirección no existe o cambió." />
      <Link className="text-link justify-self-start" to={paths.home}>
        Ir al inicio
      </Link>
    </>
  );
}
