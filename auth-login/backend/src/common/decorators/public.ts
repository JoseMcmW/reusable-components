import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'auth:public';

/** Opens an endpoint to anonymous requests; without it `SessionGuard` requires a session. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
