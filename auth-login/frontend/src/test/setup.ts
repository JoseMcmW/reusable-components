import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { resetCsrfToken } from '@/shared/lib/http';
import { dismissToast } from '@/shared/lib/toast';
import { resetMockApi, server } from './server';

// Lazy pages are transformed on demand the first time
configure({ asyncUtilTimeout: 5000 });

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => resetMockApi());
afterEach(() => {
  cleanup();
  server.resetHandlers();
  server.events.removeAllListeners();
  resetCsrfToken();
  dismissToast();
});
afterAll(() => server.close());
