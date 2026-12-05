import { http } from '@/shared/lib/http';

/** Succeeds only when the backend accepts the current user as an administrator. */
export async function pingAdmin(): Promise<boolean> {
  await http.get('/admin/ping');
  return true;
}
