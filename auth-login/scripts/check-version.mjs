// Tells which version of the component an application has and which is the latest published one.
// Needs only Node and Git. From auth-login/:  node scripts/check-version.mjs <app folder>
//
// The version of the application is read from its component-origin.json (written by rename.mjs);
// the published ones, from the auth-login-vX.Y.Z tags of this repository.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const COMPONENT = 'auth-login';
const TAG = `${COMPONENT}-v`;

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

const [folder, ...extra] = process.argv.slice(2);
if (!folder || extra.length) fail('give the folder of the application, for example: node scripts/check-version.mjs ..\\..\\my-app');
const originFile = join(resolve(folder), 'component-origin.json');
if (!existsSync(originFile)) {
  fail(`${originFile} does not exist. If the app was copied by hand, create it with the version it has:\n  { "component": "${COMPONENT}", "version": "0.2.0" }`);
}

let origin;
try {
  origin = JSON.parse(readFileSync(originFile, 'utf8').replace(/^\uFEFF/, ''));
} catch (error) {
  fail(`${originFile} is not valid JSON: ${error.message}`);
}
if (origin.component !== COMPONENT) fail(`${originFile} belongs to "${origin.component}", not to ${COMPONENT}`);
const VERSION = /^\d+\.\d+\.\d+$/;
if (!VERSION.test(origin.version)) fail(`${originFile} has no valid "version" (like 0.3.0)`);

const cwd = fileURLToPath(new URL('..', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

// The remote knows about versions published from another machine; without connection, the local tags are used
let names;
let offline = false;
try {
  names = git('ls-remote', '--tags', '--refs', 'origin', `${TAG}*`).split('\n').map((line) => line.split('refs/tags/')[1] ?? '');
} catch {
  offline = true;
  names = git('tag', '--list', `${TAG}*`).split('\n');
}

const compare = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const published = names
  .map((name) => name.trim().slice(TAG.length))
  .filter((version) => VERSION.test(version))
  .sort(compare);
const latest = published.at(-1);
if (!latest) fail(`no ${TAG}X.Y.Z tags found`);

if (offline) console.log('(sin conexión con el remoto: se compara con los tags locales)');
const difference = compare(origin.version, latest);
if (difference === 0) console.log(`${COMPONENT}: tenés ${origin.version}, es la última.`);
else if (difference > 0) console.log(`${COMPONENT}: tenés ${origin.version}, posterior a la última publicada (${latest}).`);
else {
  console.log(`${COMPONENT}: tenés ${origin.version}, la última es ${latest}.`);
  console.log(`Qué cambió: ${COMPONENT}/CHANGELOG.md. Cómo traerla: ${COMPONENT}/docs/new-app.md, sección 4.`);
}
