import { Link } from 'react-router';
import { paths } from '@/app/routes';

export function LoginLink({ children = 'Volver a iniciar sesión' }: { children?: string }) {
  return (
    <Link className="text-link justify-self-start" to={paths.login}>
      {children}
    </Link>
  );
}
