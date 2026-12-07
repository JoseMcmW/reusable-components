import { Link } from 'react-router';
import { paths } from '@/app/routes';
import { texts } from '@/shared/content/texts';

export function LoginLink({ children = texts.links.backToLogin }: { children?: string }) {
  return (
    <Link className="text-link justify-self-start" to={paths.login}>
      {children}
    </Link>
  );
}
