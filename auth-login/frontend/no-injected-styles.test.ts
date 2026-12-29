// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import type { Plugin, PluginOption, UserConfig, UserConfigFnObject } from 'vite';
import { expect, test } from 'vitest';
import { noInjectedStyles } from './no-injected-styles.ts';
import viteConfig from './vite.config.ts';

const sonnerDir = dirname(createRequire(import.meta.url).resolve('sonner')).replaceAll('\\', '/');
const sonnerId = `${sonnerDir}/index.mjs`;
const sonner = readFileSync(sonnerId, 'utf8');
const call = /(?<!function )__insertCSS\(/;

/** Runs the hooks of the plugin over one module, as a build would. */
function build(code: string) {
  const plugin = noInjectedStyles();
  const transform = plugin.transform as (code: string, id: string) => { code: string };
  const buildEnd = plugin.buildEnd as (this: { error: (message: string) => never }) => void;
  const output = transform(code, sonnerId).code;
  const end = () =>
    buildEnd.call({
      error: (message) => {
        throw new Error(message);
      },
    });
  return { output, end };
}

test('takes out the call that injects the styles of the installed Sonner', () => {
  expect(sonner).toMatch(call);
  const { output, end } = build(sonner);
  expect(output).not.toMatch(call);
  expect(end).not.toThrow();
});

test.each([
  ['has no call to take out', 'export const Toaster = () => null;'],
  ['has a second call', `${sonner}\n__insertCSS(".other{}");`],
])('stops the build if Sonner %s', (_case, code) => {
  expect(build(code).end).toThrow(/CSP/);
});

test('is part of the build of the application', () => {
  const config: UserConfig = (viteConfig as UserConfigFnObject)({ command: 'build', mode: 'production' });
  const plugins = (config.plugins as PluginOption[]).flat() as Plugin[];
  expect(plugins).toContainEqual(expect.objectContaining({ name: noInjectedStyles().name, apply: 'build' }));
});

test('the sheet Sonner would have injected is imported as a file', () => {
  const css = readFileSync(new URL('./src/index.css', import.meta.url), 'utf8');
  expect(css).toMatch(/^@import 'sonner\/dist\/styles\.css';/m);
});
