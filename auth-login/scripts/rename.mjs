// Turns this component into an application with its own name. Needs only Node, no dependencies.
//
//   node scripts/rename.mjs <name> --out <folder>     creates a renamed app in a new folder (recommended)
//   node scripts/rename.mjs <name> --in-place         renames a copy of the component you already made
//
// Options:
//   --display-name "My App"    name shown to people (default: derived from <name>)
//   --mail-from "A <a@b.com>"  sender of the emails (default: "<display name> <no-reply@example.com>")
//   --scope <scope>            scope of the workspace packages, without "@" (default: <name>)
//   --source <folder>          component to start from (default: the one holding this script)
//   --dry-run                  only lists what would change
//
// It never reads nor writes .env files.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const COMPONENT = 'auth-login';

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        out: { type: 'string' },
        'in-place': { type: 'boolean', default: false },
        'display-name': { type: 'string' },
        'mail-from': { type: 'string' },
        scope: { type: 'string' },
        source: { type: 'string' },
        'dry-run': { type: 'boolean', default: false },
      },
    });
  } catch (error) {
    return fail(error.message);
  }
}

const { values: options, positionals } = readArguments();

const [name, ...extra] = positionals;
if (!name || extra.length) fail('give exactly one name, for example: node scripts/rename.mjs my-app --out ../my-app');
// Valid at once as npm package, Compose project, folder and (with "_") PostgreSQL database
const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
if (!NAME.test(name) || name.length > 40) fail('the name must be like "my-app": lowercase letters, digits and hyphens');
if (name === COMPONENT) fail(`choose a name other than "${COMPONENT}"`);
const scope = options.scope ?? name;
if (!NAME.test(scope)) fail('the scope must be like "my-app", without "@"');

const displayName = options['display-name'] ?? name.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
if (!/^[\p{L}\p{N} ._&'-]{1,60}$/u.test(displayName)) fail('the display name admits letters, digits, spaces and . _ & \' -');
const mailFrom = options['mail-from'] ?? `${displayName} <no-reply@example.com>`;
if (!/^[^"\\${}#\r\n]*[^"\\${}#\r\n\s]@[^"\\${}#\r\n]+$/.test(mailFrom)) fail('--mail-from must be like "My App <no-reply@my-app.com>"');

if (Boolean(options.out) === options['in-place']) fail('choose one: --out <folder> or --in-place');
const source = resolve(options.source ?? fileURLToPath(new URL('..', import.meta.url)));
if (!existsSync(join(source, 'package.json'))) fail(`no component in ${source}`);
const rootPackage = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
if (rootPackage.name !== COMPONENT) fail(`${source} is not ${COMPONENT} (already renamed?)`);

const target = options.out ? resolve(options.out) : source;
if (options.out) {
  // Windows paths are not case sensitive: C:\A and c:\a are the same folder
  const same = (text) => (process.platform === 'win32' ? text.toLowerCase() : text);
  if (same(target) === same(source) || same(target).startsWith(same(source + sep))) fail('--out must be outside the component');
  // A folder holding only .git is accepted: it is how a branch is regenerated to bring updates
  if (existsSync(target) && readdirSync(target).some((entry) => entry !== '.git')) fail(`${target} is not empty`);
} else if (existsSync(join(source, '..', 'CATALOG.md'))) {
  fail('this is the component repository: use --out, or copy the component somewhere else first');
}

/** Never copied nor rewritten: installed or generated files, secrets and the history of the component. */
const IGNORED = new Set(['node_modules', 'dist', '.git', 'generated', 'coverage', 'playwright-report', 'test-results']);
const COMPONENT_ONLY = new Set(['.squad', 'scripts', 'docs', 'README.md', 'CHANGELOG.md']);

function* files(folder, prefix = '') {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (IGNORED.has(entry.name) || (!prefix && COMPONENT_ONLY.has(entry.name))) continue;
    if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
    if (entry.name.endsWith('.log') || entry.name.endsWith('.tsbuildinfo')) continue;
    if (entry.isDirectory()) yield* files(join(folder, entry.name), path);
    else if (entry.isFile()) yield path;
  }
}

const replacements = {
  [`@${COMPONENT}/`]: `@${scope}/`,
  [COMPONENT.replaceAll('-', '_')]: name.replaceAll('-', '_'),
  [COMPONENT]: name,
  'App <no-reply@example.com>': mailFrom,
  // Inside single quotes (the settings of the tests) an apostrophe would end the string
  "'App <no-reply@example.com>'": `'${mailFrom.replaceAll("'", "\\'")}'`,
};
// A single pass, so that a new name containing the old one is not replaced twice
const pattern = new RegExp(`'App <no-reply@example\\.com>'|@${COMPONENT}/|${COMPONENT.replaceAll('-', '_')}|${COMPONENT}|\\bApp <no-reply@example\\.com>`, 'g');
const rename = (text) => text.replace(pattern, (match) => replacements[match]);

function setBrand(file, keys, text, missing = fail) {
  let result = text;
  for (const key of keys) {
    const line = new RegExp(`^( +${key}: )'[^'\\n]*',`, 'm');
    if (!line.test(result)) {
      missing(`${file} has no "${key}" line to replace`);
      continue;
    }
    // Both files use single quotes
    const quoted = `'${displayName.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
    result = result.replace(line, (_, start) => `${start}${quoted},`);
  }
  return result;
}

const changes = [];
/** Collects every write first: nothing is touched if a file cannot be processed. */
function plan(from, to, transform = rename) {
  const content = readFileSync(from);
  const binary = content.includes(0);
  const output = binary ? content : Buffer.from(transform(content.toString('utf8')));
  if (options.out || !output.equals(content)) changes.push({ to, output, changed: !output.equals(content) });
}

const BRAND = 'frontend/src/shared/content/brand.ts';
/** Files that hold the name shown to people, and the keys that hold it. */
const BRANDED = {
  [BRAND]: ['title', 'headline'],
  'backend/src/modules/mail/templates/texts.ts': ['brand'],
};
for (const file of files(source)) {
  const keys = BRANDED[file];
  // Versions before 0.10.0 have no brand in the texts of the emails
  const missing = file === BRAND ? fail : (message) => console.warn(`Note: ${message}: set it by hand if this version has it.`);
  plan(join(source, file), join(target, file), keys ? (text) => setBrand(file, keys, rename(text), missing) : rename);
}
if (!existsSync(join(source, BRAND))) console.warn(`Note: no ${BRAND} in this version: set the title and panel texts by hand.`);

/** The workflow of the component, adapted to where the application sits inside its repository. */
function workflow(appPath) {
  const root = appPath === '';
  return (text) =>
    rename(
      text
        .replace(/^[ \t]*# component-only:start[\s\S]*?# component-only:end[ \t]*\r?\n/gm, '')
        .replaceAll(`.github/workflows/${COMPONENT}.yml`, `.github/workflows/${name}.yml`)
        .replaceAll(`"${COMPONENT}/**"`, root ? '"**"' : `"${appPath}/**"`)
        .replaceAll(`working-directory: ${COMPONENT}`, `working-directory: ${root ? '.' : appPath}`)
        .replaceAll(`${COMPONENT}/e2e/`, root ? 'e2e/' : `${appPath}/e2e/`),
    );
}

const WORKFLOW = join('.github', 'workflows', `${COMPONENT}.yml`);
const obsolete = [];
if (options.out) {
  // The app sits at the root of the new folder, with the files that live above the component
  for (const file of ['.gitignore', '.gitattributes']) {
    const from = join(source, '..', file);
    if (existsSync(from)) plan(from, join(target, file));
    else console.warn(`Note: ${file} not found next to the component.`);
  }
  const from = join(source, '..', WORKFLOW);
  if (existsSync(from)) plan(from, join(target, '.github', 'workflows', `${name}.yml`), workflow(''));
  else console.warn('Note: CI workflow not found next to the component.');
  for (const file of ['README.md', 'CHANGELOG.md']) {
    if (existsSync(join(source, file))) plan(join(source, file), join(target, 'docs', 'component', file), (text) => text);
  }
  const readme = `# ${displayName}

Creada a partir del componente \`${COMPONENT}\` ${rootPackage.version}. Su documentación está en [\`docs/component/README.md\`](docs/component/README.md); los datos usados para generarla, en \`component-origin.json\`.

\`\`\`powershell
Copy-Item .env.example .env
docker compose up -d --build --wait
docker compose exec api npm run db:migrate -w backend
\`\`\`
`;
  changes.push({ to: join(target, 'README.md'), output: Buffer.from(readme), changed: true });
  const origin = { component: COMPONENT, version: rootPackage.version, name, scope, displayName, mailFrom };
  changes.push({ to: join(target, 'component-origin.json'), output: Buffer.from(`${JSON.stringify(origin, null, 2)}\n`), changed: true });
} else {
  const folder = [source, join(source, '..')].find((candidate) => existsSync(join(candidate, WORKFLOW)));
  if (folder) {
    const appPath = relative(folder, source).split(sep).join('/');
    // The workflow points to the folder with the new name: a folder still called like the component would not match
    if (appPath !== '' && basename(source) === COMPONENT) {
      console.warn(`Note: the folder is still called ${COMPONENT}, but the workflow will point to ${name}/. Rename the folder to ${name} before the first commit.`);
    }
    plan(join(folder, WORKFLOW), join(folder, '.github', 'workflows', `${name}.yml`), workflow(appPath));
    changes.at(-1).changed = true;
    obsolete.push(join(folder, WORKFLOW));
  } else {
    console.warn(`Note: no ${WORKFLOW} in ${basename(source)}/ nor above it: the CI workflow was not renamed.`);
  }
  if (existsSync(join(source, '.env'))) console.warn('Note: .env is not modified; compare it with the new .env.example.');
}

const verb = options['dry-run'] ? 'Would write' : 'Writing';
const changed = changes.filter((change) => change.changed);
console.log(`${verb} ${changes.length} files in ${target} (${changed.length} with new content).`);
if (options['dry-run']) {
  for (const { to } of changed) console.log(`  ${relative(target, to)}`);
  for (const file of obsolete) console.log(`  remove ${relative(target, file)}`);
} else {
  for (const { to, output } of changes) {
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, output);
  }
  for (const file of obsolete) rmSync(file);
  console.log(`Done: ${displayName} (${name}, packages @${scope}/*, sender ${mailFrom}).`);
}
