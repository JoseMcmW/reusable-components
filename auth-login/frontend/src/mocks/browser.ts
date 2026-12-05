import { network } from 'virtual:msw';
import { createHandlers, initialState, type MockState } from './handlers';

const STORAGE_KEY = 'auth-mock-state';

/** Development without a backend. The state survives reloads within the tab. */
export async function startMockWorker() {
  const stored = sessionStorage.getItem(STORAGE_KEY);
  const state: MockState = stored ? (JSON.parse(stored) as MockState) : initialState();
  const onChange = () => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));

  network.configure({
    handlers: createHandlers(state, { delayMs: 600, onChange }),
    // Pages and assets go to Vite
    onUnhandledFrame: 'bypass',
  });
  await network.enable();
}
