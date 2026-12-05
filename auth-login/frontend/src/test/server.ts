import { setupServer } from 'msw/node';
import { createHandlers, initialState, type MockState } from '@/mocks/handlers';

/** State of the fake API, reset before each test. */
export const api: MockState = initialState();

export const server = setupServer(...createHandlers(api));

export function resetMockApi() {
  Object.assign(api, initialState());
}

export interface RecordedRequest {
  call: string;
  csrf: string | null;
  body?: unknown;
}

/** Records every request sent from now on. */
export function recordRequests(): RecordedRequest[] {
  const requests: RecordedRequest[] = [];
  server.events.on('request:start', ({ request }) => {
    const entry: RecordedRequest = {
      call: `${request.method} ${new URL(request.url).pathname}`,
      csrf: request.headers.get('X-CSRF-Token'),
    };
    requests.push(entry);
    void request
      .clone()
      .text()
      .then((text) => {
        if (text) entry.body = JSON.parse(text);
      });
  });
  return requests;
}
