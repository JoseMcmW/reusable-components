// Runs the E2E suite against a throwaway Compose environment. Only needs Docker and any recent Node on the
// host. From auth-login/:  node e2e/run.mjs [--keep]
//   E2E_PROJECT  Compose project name (default auth-login-e2e). Its containers and volumes are DELETED.
//                It must contain "e2e" and differ from the development project.
//   --keep       leave the environment running after the tests, to investigate a failure
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = fileURLToPath(new URL('..', import.meta.url));
const project = process.env.E2E_PROJECT || 'auth-login-e2e';
const keep = process.argv.includes('--keep');
const accounts = JSON.parse(readFileSync(new URL('./test-accounts.json', import.meta.url), 'utf8'));

/** Resolves $VAR, ${VAR}, ${VAR:-default} and ${VAR-default}, as Compose does with .env. The shell wins over the file. */
function expand(value, file, depth = 0) {
  if (depth > 10) return value;
  return value.replace(/\$(?:\{(\w+)(?:(:?-)([^}]*))?\}|(\w+))/g, (match, braced, operator, fallback, bare) => {
    const found = process.env[braced ?? bare] ?? file[braced ?? bare];
    if (operator && (found === undefined || (operator === ':-' && found === ''))) return expand(fallback, file, depth + 1);
    return found === undefined ? match : expand(found, file, depth + 1);
  });
}

// This script deletes the volumes of the project, so it must never point at an environment with data
function developmentProjects() {
  const envFile = new URL('../.env', import.meta.url);
  // Windows editors may add a BOM, and some Node versions keep an inline comment as part of the value
  const env = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8').replace(/^\uFEFF/, '')) : {};
  const raw = env.COMPOSE_PROJECT_NAME?.split('#')[0].replace(/["']/g, '').trim();
  const fromFile = raw && expand(raw, env);
  // Fails closed: without knowing the development project, nothing can be deleted safely
  if (fromFile?.includes('$')) {
    console.error(`Refusing to run: COMPOSE_PROJECT_NAME in .env could not be resolved ("${fromFile}"). Write its final value.`);
    process.exit(1);
  }
  return ['auth-login', fromFile, process.env.COMPOSE_PROJECT_NAME].filter(Boolean);
}

if (!project.includes('e2e') || developmentProjects().includes(project)) {
  console.error(
    `Refusing to run with E2E_PROJECT="${project}": its containers and volumes would be DELETED.\n` +
      'Use a name that contains "e2e" and is not the development project ("auth-login" or COMPOSE_PROJECT_NAME).',
  );
  process.exit(1);
}

const base = ['compose', '-p', project, '-f', 'compose.yaml', '-f', 'e2e/compose.e2e.yaml'];
const withGoogle = [...base, '-f', 'e2e/compose.google.yaml'];

function docker(args, { allowFailure = false } = {}) {
  console.log(`\n> docker ${args.map((a) => (a.includes('PASSWORD=') ? 'ADMIN_PASSWORD=***' : a)).join(' ')}`);
  const { status, error } = spawnSync('docker', args, { cwd: root, stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0 && !allowFailure) throw new Error(`docker exited with code ${status}`);
  return status === 0;
}

const up = (compose, ...services) =>
  docker([...compose, 'up', '-d', '--build', '--wait', '--wait-timeout', '600', ...services]);

const suite = (compose, name) =>
  docker(
    [...compose, 'run', '--rm', '--build', '--no-deps', '-e', `SUITE=${name}`, 'e2e', 'npx', 'playwright', 'test', `--project=${name}`],
    { allowFailure: true },
  );

function seedAdmins() {
  for (const { email, password } of accounts.admins) {
    docker([...base, 'exec', '-T', '-e', `ADMIN_EMAIL=${email}`, '-e', `ADMIN_PASSWORD=${password}`, 'api', 'npm', 'run', 'seed:admin', '-w', 'backend']);
  }
}

// Created here so that they belong to the host user, not to Docker
for (const folder of ['playwright-report', 'test-results']) {
  const path = fileURLToPath(new URL(`./${folder}`, import.meta.url));
  rmSync(path, { recursive: true, force: true });
  mkdirSync(path);
}

let passed = false;
try {
  // Always from an empty database
  docker([...withGoogle, '--profile', 'e2e', 'down', '--volumes', '--remove-orphans']);
  up(base, 'db', 'mail', 'api', 'web');
  docker([...base, 'exec', '-T', 'api', 'npm', 'run', 'db:migrate', '-w', 'backend']);
  seedAdmins();
  const app = suite(base, 'app');
  // The API is recreated with the fake Google configured
  up(withGoogle, 'api');
  const google = suite(withGoogle, 'google');
  passed = app && google;
  console.log(`\nSuite app: ${app ? 'passed' : 'FAILED'}. Suite google: ${google ? 'passed' : 'FAILED'}.`);
} catch (error) {
  console.error(error.message);
} finally {
  if (!passed) docker([...withGoogle, 'logs', '--no-color', '--tail', '200', 'api', 'web'], { allowFailure: true });
  if (keep) console.log(`\nEnvironment kept. Remove it with: docker compose -p ${project} down --volumes`);
  else docker([...withGoogle, '--profile', 'e2e', 'down', '--volumes', '--remove-orphans'], { allowFailure: true });
}
process.exitCode = passed ? 0 : 1;
