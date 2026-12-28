import { z } from 'zod';

/*
 * In the browser, zod does not build code from text to go faster: the Content-Security-Policy of the web image forbids
 * it, and each page would report a violation. Every schema takes "z" from here, so this always runs first.
 */
if ('document' in globalThis) z.config({ jitless: true });

export { z };
