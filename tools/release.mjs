import { assembleReleasePlan } from '@changesets/assemble-release-plan';
import changelog from '@changesets/changelog-git';
import { defaultConfig } from '@changesets/config';
import { parseChangesetFile } from '@changesets/parse';
import { writeChangeset } from '@changesets/write';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import semver from 'semver';

import { libraries, manifest, read } from './publication.mjs';

const usage = `Usage:
  vp run changeset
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

async function promptChange(name) {
  const type = await ask('Bump (major/minor/patch):');
  if (!bumps.includes(type)) throw new Error('Expected major, minor or patch');
  const summary = await ask('Release note:');
  if (!summary) throw new Error('Expected a release note');
  return { releases: [{ name, type }], summary };
}

function pendingChanges(name) {
  return readdirSync('.changeset')
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .sort()
    .map((file) => {
      const path = `.changeset/${file}`;
      const change = parseChangesetFile(read(path));
      const [release] = change.releases;
      if (change.releases.length !== 1 || !libraries.includes(release.name) || !bumps.includes(release.type) || !change.summary.trim()) {
        throw new Error(`${path} must have one library, a major/minor/patch bump and a release note`);
      }
      return { ...change, id: file.slice(0, -3), path };
    })
    .filter((change) => change.releases[0].name === name)
    .map(({ path, ...change }) => ({
      ...change,
      commit: git('log', '-1', '--diff-filter=A', '--format=%H', '--', path),
    }));
}

function nextVersion(pkg, base, changes, beta, override) {
  // Always plan from the last stable version, so repeated betas never bump twice.
  const rootDir = process.cwd();
  const packages = [{ dir: `${rootDir}/libs/${pkg.name}`, packageJson: { ...pkg, version: base } }];
  const rootPackage = { dir: rootDir, packageJson: { name: 'dfx-common', private: true, version: '0.0.0' } };
  const plan = assembleReleasePlan(changes, { rootDir, rootPackage, packages }, defaultConfig);
  const planned = plan.releases[0].newVersion;

  const current = pkg.version.split('-')[0];
  const target = override ?? (semver.gt(current, planned) ? current : planned);
  if (semver.valid(target) !== target || semver.prerelease(target)) throw new Error('Expected a version like x.y.z');

  let version = target;
  if (beta) {
    const continues = semver.prerelease(pkg.version) && target === current;
    version = continues ? semver.inc(pkg.version, 'prerelease') : `${target}-beta.0`;
  }
  if (!semver.gt(version, pkg.version)) throw new Error(`${version} must be greater than ${pkg.version}`);
  return version;
}

async function renderNotes(changes) {
  const sections = [];
  for (const type of bumps) {
    const group = changes.filter((change) => change.releases[0].type === type);
    if (!group.length) continue;
    const entries = await Promise.all(group.map((change) => changelog.getReleaseLine(change, type)));
    sections.push(`### ${type[0].toUpperCase()}${type.slice(1)} Changes\n\n${entries.join('\n')}`);
  }
  return sections.join('\n\n');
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
  try {
    for (const [path, content] of Object.entries(writes)) writeFileSync(path, content);
    for (const path of removals) rmSync(path);
    git('add', '--', ...paths);
    git('commit', '-m', message);
  } catch (error) {
    // The tree was clean, so these paths only hold release edits. Restore them, for example after a declined signature.
    git('reset', '-q', '--', ...paths);
    for (const path of paths) {
      if (git('ls-tree', '--name-only', 'HEAD', '--', path)) git('checkout', '-q', '--', path);
      else rmSync(path, { force: true });
    }
    throw error;
  }
}

async function addChangeset() {
  const { name } = await selectLibrary();
  const id = await writeChangeset(await promptChange(name), process.cwd(), { format: false });
  console.log(`Created .changeset/${id}.md`);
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
  const fresh = [...pending];
  if (!pending.length && (beta || !state)) {
    console.log(`No pending changeset for ${name}`);
    fresh.push({ ...(await promptChange(name)), id: 'release-prompt' });
  }
  const changes = [...(state?.changes ?? []), ...fresh];
  const version = nextVersion(pkg, state?.base ?? pkg.version, changes, beta, override);
  const tag = `${name}-${version}`;
  assertNewTag(tag);

  const notes = await renderNotes(beta ? fresh : changes);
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
  const removals = pending.map(({ id }) => `.changeset/${id}.md`);
  if (beta) writes[statePath] = `${JSON.stringify({ base: state?.base ?? pkg.version, version, changes }, null, 2)}\n`;
  else if (state) removals.push(statePath);

  commitRelease(`chore(${name}): release ${version}`, writes, removals);
  git('tag', tag);
  console.log(`Created ${tag}. To publish it:\n\n  git push && git push origin ${tag}`);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const [mode, override, ...extra] = args.filter((arg) => arg !== '--dry-run');
  if (mode === 'add' && args.length === 1) return addChangeset();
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
