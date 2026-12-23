import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import semver from 'semver';

import { libraries, manifest, read } from './publication.mjs';

const usage = `Usage:
  vp run changeset
  vp run changeset:check
  vp run release <prod|beta> [x.y.z] [--dry-run]`;
const bumps = ['major', 'minor', 'patch'];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const input = createInterface({ input: process.stdin });
const lines = input[Symbol.asyncIterator]();

async function ask(question) {
  process.stdout.write(`${question} `);
  const { value, done } = await lines.next();
  if (done) throw new Error('Input closed, nothing was changed');
  return value.trim();
}

async function selectLibrary() {
  libraries.forEach((name, index) => console.log(`${index + 1}: ${name} (current: ${manifest(name).version})`));
  return manifest(libraries[Number(await ask('Select library number:')) - 1]);
}

async function promptChange() {
  const type = await ask('Bump (major/minor/patch):');
  if (!bumps.includes(type)) throw new Error('Expected major, minor or patch');
  const summary = await ask('Release note:');
  if (!summary) throw new Error('Expected a release note');
  return { type, summary };
}

// Changesets file format, limited to one library per file.
function parseChangeset(path) {
  const match = /^---\n(["']?)([\w-]+)\1: *(major|minor|patch)\n---\n([^]*)$/.exec(read(path).replaceAll('\r\n', '\n').trim());
  const [, , name, type, body] = match ?? [];
  const summary = body?.trim();
  if (!libraries.includes(name) || !summary) {
    throw new Error(`${path} must have one library, a major/minor/patch bump and a release note`);
  }
  return { name, type, summary };
}

function readChangesets() {
  return readdirSync('.changeset')
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .sort()
    .map((file) => ({ path: `.changeset/${file}`, ...parseChangeset(`.changeset/${file}`) }));
}

function pendingChanges(name) {
  return readChangesets()
    .filter((change) => change.name === name)
    .map(({ path, type, summary }) => ({
      path,
      change: { type, summary, commit: git('log', '-1', '--diff-filter=A', '--format=%H', '--', path) },
    }));
}

function nextVersion(pkg, base, changes, beta, override) {
  // Always plan from the last stable version, so repeated betas never bump twice.
  const planned = semver.inc(
    base,
    bumps.find((bump) => changes.some(({ type }) => type === bump)),
  );
  const current = pkg.version.split('-')[0];
  const calculated = semver.gt(current, planned) ? current : planned;
  const target = override ?? calculated;
  if (semver.valid(target) !== target || semver.prerelease(target)) throw new Error('Expected a version like x.y.z');
  if (semver.lt(target, calculated)) throw new Error(`${target} is lower than ${calculated}, which the changesets require`);

  let version = target;
  if (beta) {
    const continues = semver.prerelease(pkg.version) && target === current;
    version = continues ? semver.inc(pkg.version, 'prerelease') : `${target}-beta.0`;
  }
  if (!semver.gt(version, pkg.version)) throw new Error(`${version} must be greater than ${pkg.version}`);
  return version;
}

// Changesets changelog format.
function renderEntry({ summary, commit }) {
  const text = summary.replace(/\n(?=[^\n])/g, '\n  ');
  return `- ${commit ? `${commit.slice(0, 7)}: ` : ''}${text}`;
}

function renderNotes(changes) {
  return bumps
    .map((bump) => ({ bump, group: changes.filter(({ type }) => type === bump) }))
    .filter(({ group }) => group.length)
    .map(({ bump, group }) => `### ${bump[0].toUpperCase()}${bump.slice(1)} Changes\n\n${group.map(renderEntry).join('\n')}`)
    .join('\n\n');
}

function cleanHead() {
  if (git('status', '--porcelain', '--untracked-files=all')) throw new Error('Commit or stash your changes first');
  return git('rev-parse', 'HEAD');
}

function assertNewTag(tag) {
  const remote = git('remote').split('\n').includes('origin') && git('ls-remote', '--tags', 'origin', `refs/tags/${tag}`);
  if (remote || git('tag', '--list', tag)) throw new Error(`Tag ${tag} already exists`);
}

function commitRelease(message, writes, removals) {
  const paths = [...Object.keys(writes), ...removals];
  const originals = paths.map((path) => [path, existsSync(path) ? read(path) : undefined]);
  try {
    for (const [path, content] of Object.entries(writes)) writeFileSync(path, content);
    for (const path of removals) rmSync(path);
    git('add', '--', ...paths);
    git('commit', '-m', message, '--', ...paths);
  } catch (error) {
    // Restore the files first, because a stale index lock also makes the reset fail.
    for (const [path, content] of originals) {
      if (content === undefined) rmSync(path, { force: true });
      else writeFileSync(path, content);
    }
    try {
      git('reset', '-q', '--', ...paths);
    } catch {
      console.error('Could not reset the Git index, check git status');
    }
    throw error;
  }
}

async function addChangeset() {
  const { name } = await selectLibrary();
  const { type, summary } = await promptChange();
  const path = `.changeset/${name}-${randomBytes(4).toString('hex')}.md`;
  writeFileSync(path, `---\n${name}: ${type}\n---\n\n${summary}\n`, { flag: 'wx' });
  console.log(`Created ${path}`);
}

async function release(beta, override, dryRun) {
  const head = cleanHead();
  const pkg = await selectLibrary();
  const { name } = pkg;

  // Accumulated beta notes live per library, so other libraries can release in between.
  const statePath = `.changeset/${name}.json`;
  const state = existsSync(statePath) ? JSON.parse(read(statePath)) : undefined;
  if (state?.version !== (semver.prerelease(pkg.version) ? pkg.version : undefined)) {
    throw new Error(`${statePath} does not match ${name} ${pkg.version}`);
  }

  const pending = pendingChanges(name);
  const fresh = pending.map(({ change }) => change);
  if (!pending.length && (beta || !state)) {
    console.log(`No pending changeset for ${name}`);
    fresh.push(await promptChange());
  }
  const changes = [...(state?.changes ?? []), ...fresh];
  const version = nextVersion(pkg, state?.base ?? pkg.version, changes, beta, override);
  const tag = `${name}-${version}`;
  assertNewTag(tag);

  const notes = renderNotes(beta ? fresh : changes);
  console.log(`\n${name}: ${pkg.version} → ${version}\n\n${notes}\n`);
  if (dryRun) return console.log('Dry run, nothing was changed');
  if (!/^y(es)?$/i.test(await ask('Commit and tag locally? [y/N]'))) return console.log('Cancelled, nothing was changed');
  if (cleanHead() !== head) throw new Error('HEAD changed during the release, start again');

  const changelogPath = `libs/${name}/CHANGELOG.md`;
  const [title, ...history] = read(changelogPath).split('\n');
  const writes = {
    [`libs/${name}/package.json`]: `${JSON.stringify({ ...pkg, version }, null, 2)}\n`,
    [changelogPath]: [title, '', `## ${version}`, '', notes, ...history].join('\n'),
  };
  const removals = pending.map(({ path }) => path);
  if (beta) writes[statePath] = `${JSON.stringify({ base: state?.base ?? pkg.version, version, changes }, null, 2)}\n`;
  else if (state) removals.push(statePath);

  commitRelease(`chore(${name}): release ${version}`, writes, removals);
  try {
    git('tag', tag);
  } catch (error) {
    throw new Error(
      `${error.message}\nThe release commit exists without its tag. Do not release again, fix the problem and run:\n\n  git tag ${tag} ${git('rev-parse', 'HEAD')}`,
      { cause: error },
    );
  }
  console.log(`Created ${tag}. To publish it:\n\n  git push && git push origin ${tag}`);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const [mode, override, ...extra] = args.filter((arg) => arg !== '--dry-run');
  if (mode === 'add' && args.length === 1) return addChangeset();
  if (mode === 'check' && args.length === 1) return console.log(`${readChangesets().length} valid changesets`);
  if (!['beta', 'prod'].includes(mode) || extra.length) throw new Error(usage);
  return release(mode === 'beta', override, dryRun);
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  input.close();
}
