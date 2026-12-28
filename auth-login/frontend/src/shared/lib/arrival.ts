import { createContext } from 'react';

/** Whether the person already moved between screens since the page loaded. Filled by the root of the routes. */
export const MovedContext = createContext<{ readonly current: boolean }>({ current: true });
