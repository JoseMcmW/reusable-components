import type { Plugin } from 'vite';

/**
 * Sonner adds its stylesheet with a <style> at runtime, which the CSP of server.mjs blocks: the build takes that call
 * out, and index.css imports the same sheet as a file. It stops the build if Sonner no longer does it with one call.
 */
export const noInjectedStyles = (): Plugin => {
  let removed = false;
  return {
    name: 'sonner-no-injected-styles',
    apply: 'build',
    transform(code, id) {
      if (!id.endsWith('/sonner/dist/index.mjs')) return;
      const stripped = code.replace(/^__insertCSS\(.*$/m, '');
      // Any call left, apart from the declaration of the function, would still reach the page
      removed = stripped !== code && !/(?<!function )__insertCSS\(/.test(stripped);
      return { code: stripped, map: null };
    },
    buildEnd(error) {
      if (!error && !removed) this.error('Sonner no longer injects its styles as expected: check it against the CSP');
    },
  };
};
