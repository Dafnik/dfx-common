import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { libraries } from './publication.mjs';

const number = (name) => libraries.indexOf(name) + 1;
const helper = number('dfx-helper');
const opa = number('dfx-opa');
const history = '\n## dfx-helper-1.0.0 - 2026-06-10\n\n* Angular 22\n\n[**Full Changelog**](https://example.org)\n';

// Release dates change daily, so only their format is checked.
const maskDates = (changelog) => changelog.replace(/^(## \d\S*) - \d{4}-\d{2}-\d{2}$/gm, '$1 - DATE');

// Every test runs in its own temporary repository, isolated from the user's Git config.
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'dfx-release-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, 'repo');
  mkdirSync(join(cwd, '.changeset'), { recursive: true });
  const env = { PATH: process.env.PATH, HOME: root, GIT_CONFIG_NOSYSTEM: '1' };
  const options = { cwd, env, encoding: 'utf8' };

  const git = (...args) => execFileSync('git', args, options).trim();
  const write = (file, content) => writeFileSync(join(cwd, file), content);
  const read = (file) => readFileSync(join(cwd, file), 'utf8');
  const version = (name) => JSON.parse(read(`libs/${name}/package.json`)).version;
  const commit = () => {
    git('add', '.');
    git('commit', '-qm', 'fixture');
  };
  const run = (script, args, answers, status) => {
    const input = answers.map((answer) => `${answer}\n`).join('');
    const result = spawnSync(process.execPath, [join(import.meta.dirname, script), ...args], { ...options, input, timeout: 30_000 });
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    return output;
  };
  const release = (args, ...answers) => run('release.mjs', args.split(' '), answers, 0);
  const releaseFails = (args, ...answers) => run('release.mjs', args.split(' '), answers, 1);
  const publication = (tag, status) => run('publication.mjs', ['dfx-opa', `refs/tags/${tag}`], [], status);

  git('init', '-q');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.org');
  write('.changeset/README.md', 'Not a changeset\n');
  for (const name of libraries) {
    mkdirSync(join(cwd, 'libs', name), { recursive: true });
    write(`libs/${name}/package.json`, `${JSON.stringify({ name, version: '1.0.0', private: false }, null, 2)}\n`);
    write(`libs/${name}/CHANGELOG.md`, `# Changelog\n${history}`);
  }
  write('.changeset/opa.md', '---\ndfx-opa: patch\n---\n\nOther fix\n');
  commit();
  return { root, cwd, git, write, read, version, commit, release, releaseFails, publication };
}

test('releases betas, an unrelated stable version and the promotion independently', (t) => {
  const { git, read, version, commit, release } = fixture(t);
  const otherChangeset = read('.changeset/opa.md');
  release('add', helper, 'minor', 'New feature');
  release('add', helper, 'patch', 'First fix');
  assert.equal(git('ls-files', '--others', '.changeset').split('\n').length, 2);
  commit();

  assert.match(release('beta', helper, 'y'), /git push && git push origin dfx-helper-1\.1\.0-beta\.0/);
  assert.equal(version('dfx-helper'), '1.1.0-beta.0');
  assert.equal(version('dfx-opa'), '1.0.0');
  assert.equal(read('.changeset/opa.md'), otherChangeset);
  assert.equal(git('log', '-1', '--format=%s'), 'chore(dfx-helper): release 1.1.0-beta.0');

  const state = read('.changeset/dfx-helper.json');
  release('prod', opa, 'y');
  assert.equal(git('tag', '--points-at', 'HEAD'), 'dfx-opa-1.0.1');
  assert.equal(read('.changeset/dfx-helper.json'), state);
  assert.equal(version('dfx-helper'), '1.1.0-beta.0');

  assert.match(release('beta', helper, 'patch', 'Second fix', 'y'), /No pending changeset for dfx-helper/);
  assert.equal(git('tag', '--points-at', 'HEAD'), 'dfx-helper-1.1.0-beta.1');

  release('prod', helper, 'y');
  assert.equal(git('tag', '--points-at', 'HEAD'), 'dfx-helper-1.1.0');
  assert.equal(git('ls-files', '.changeset'), '.changeset/README.md');
  assert.equal(git('status', '--porcelain'), '');

  const stable = '### Minor Changes\n\n- New feature\n\n### Patch Changes\n\n- First fix\n- Second fix';
  const beta1 = '### Patch Changes\n\n- Second fix';
  const beta0 = '### Minor Changes\n\n- New feature\n\n### Patch Changes\n\n- First fix';
  assert.equal(
    maskDates(read('libs/dfx-helper/CHANGELOG.md')),
    `# Changelog\n\n## 1.1.0 - DATE\n\n${stable}\n\n## 1.1.0-beta.1 - DATE\n\n${beta1}\n\n## 1.1.0-beta.0 - DATE\n\n${beta0}\n${history}`,
  );
});

test('raises the beta target when a later change needs a bigger bump', (t) => {
  const { version, release } = fixture(t);
  release('beta', helper, 'patch', 'Fix', 'y');
  assert.equal(version('dfx-helper'), '1.0.1-beta.0');
  release('beta', helper, 'major', 'Breaking', 'y');
  assert.equal(version('dfx-helper'), '2.0.0-beta.0');
  release('prod', helper, 'y');
  assert.equal(version('dfx-helper'), '2.0.0');
});

test('formats quoted and multi-line changesets', (t) => {
  const { write, read, commit, release } = fixture(t);
  write('.changeset/long.md', '---\r\n"dfx-helper": major\r\n---\r\n\r\nDrop the old pipe\r\n\r\n## Migration\r\n- Use the new one\r\n');
  commit();
  release('prod', helper, 'y');
  assert.equal(
    maskDates(read('libs/dfx-helper/CHANGELOG.md')),
    `# Changelog\n\n## 2.0.0 - DATE\n\n### Major Changes\n\n- Drop the old pipe\n\n  ## Migration\n  - Use the new one\n${history}`,
  );
});

test('supports explicit versions', (t) => {
  const { git, version, release, releaseFails } = fixture(t);
  release('beta 3.0.0', opa, 'y');
  assert.equal(version('dfx-opa'), '3.0.0-beta.0');
  release('beta 3.0.0', opa, 'patch', 'More', 'y');
  assert.equal(version('dfx-opa'), '3.0.0-beta.1');
  release('prod', opa, 'y');
  assert.equal(version('dfx-opa'), '3.0.0');
  release('prod 4.2.0', opa, 'patch', 'Jump', 'y');
  assert.equal(version('dfx-opa'), '4.2.0');

  const head = git('rev-parse', 'HEAD');
  for (const invalid of ['1.0.0', '4.2.0', 'v5.0.0', '5.0', '5.0.0-beta.0']) {
    releaseFails(`prod ${invalid}`, opa, 'patch', 'Invalid', 'y');
  }
  assert.equal(git('rev-parse', 'HEAD'), head);
});

test('rejects explicit versions below the calculated one', (t) => {
  const { git, version, release, releaseFails } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  assert.match(releaseFails('prod 1.0.1', helper, 'major', 'Breaking', 'y'), /1\.0\.1 is lower than 2\.0\.0/);
  assert.match(releaseFails('beta 1.9.0', helper, 'major', 'Breaking', 'y'), /1\.9\.0 is lower than 2\.0\.0/);
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.equal(git('status', '--porcelain'), '');

  release('beta 2.0.0', helper, 'major', 'Breaking', 'y');
  assert.match(releaseFails('prod 1.5.0', helper, 'y'), /1\.5\.0 is lower than 2\.0\.0/);
  release('prod 2.1.0', helper, 'y');
  assert.equal(version('dfx-helper'), '2.1.0');
});

test('dry runs, cancellation and closed input change nothing', (t) => {
  const { git, release, releaseFails } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  assert.match(release('beta 3.0.0 --dry-run', helper, 'minor', 'Preview'), /3\.0\.0-beta\.0[^]*- Preview[^]*Dry run/);
  assert.match(release('prod --dry-run', opa), /1\.0\.1[^]*Other fix/);
  assert.match(release('prod', opa, 'n'), /Cancelled/);
  assert.match(release('prod', opa, ''), /Cancelled/);
  assert.match(releaseFails('prod', opa), /Input closed/);
  assert.match(releaseFails('prod', helper, 'huge'), /major, minor or patch/);
  assert.match(releaseFails('prod', helper, 'patch', ''), /release note/);
  releaseFails('prod', 0);
  releaseFails('unknown');
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.equal(git('tag'), '');
  assert.equal(git('status', '--porcelain'), '');
});

test('refuses tags that exist locally or on origin', (t) => {
  const { root, git, releaseFails } = fixture(t);
  const origin = join(root, 'origin.git');
  git('init', '-q', '--bare', origin);
  git('remote', 'add', 'origin', origin);
  git('tag', 'dfx-opa-1.0.1');
  assert.match(releaseFails('prod', opa, 'y'), /already exists/);
  git('push', '-q', 'origin', 'dfx-opa-1.0.1');
  git('tag', '-d', 'dfx-opa-1.0.1');
  assert.match(releaseFails('prod', opa, 'y'), /already exists/);
  assert.equal(git('status', '--porcelain'), '');
});

test('keeps user changes untouched', (t) => {
  const { git, write, read, releaseFails } = fixture(t);
  write('mine', 'staged');
  git('add', 'mine');
  write('mine', 'unstaged');
  assert.match(releaseFails('prod', opa, 'y'), /Commit or stash/);
  assert.equal(git('status', '--porcelain'), 'AM mine');
  assert.equal(read('mine'), 'unstaged');
});

test('restores the tree when the commit fails', (t) => {
  const { cwd, git, write, releaseFails } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  write('.git/hooks/pre-commit', '#!/bin/sh\nexit 1\n');
  chmodSync(join(cwd, '.git/hooks/pre-commit'), 0o755);
  releaseFails('beta', opa, 'y');
  assert.equal(git('status', '--porcelain', '--untracked-files=all'), '');
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.equal(git('tag'), '');
});

test('restores the files when a stale lock blocks the Git index', (t) => {
  const { cwd, git, write, releaseFails } = fixture(t);
  write('.git/index.lock', '');
  assert.match(releaseFails('beta', opa, 'y'), /index\.lock/);
  rmSync(join(cwd, '.git/index.lock'));
  assert.equal(git('status', '--porcelain', '--untracked-files=all'), '');
});

test('explains how to finish a release when tagging fails', (t) => {
  const { git, releaseFails } = fixture(t);
  git('tag', 'dfx-opa-1.0.1/blocks-the-tag-name');
  const output = releaseFails('prod', opa, 'y');
  assert.equal(git('log', '-1', '--format=%s'), 'chore(dfx-opa): release 1.0.1');
  assert.ok(output.includes(`git tag dfx-opa-1.0.1 ${git('rev-parse', 'HEAD')}`), output);
});

test('rejects invalid changesets and mismatched beta state', (t) => {
  const { git, write, commit, release, releaseFails } = fixture(t);
  release('beta', opa, 'y');
  write('libs/dfx-opa/package.json', JSON.stringify({ name: 'dfx-opa', version: '1.0.1-beta.4' }));
  commit();
  assert.match(releaseFails('beta', opa, 'patch', 'Fix', 'y'), /does not match/);
  assert.match(release('check'), /0 valid/);
  write('.changeset/bad.md', '---\ndfx-helper: minor\ndfx-opa: patch\n---\n\nTwo libraries\n');
  commit();
  assert.match(releaseFails('check'), /bad\.md must have one library/);
  assert.match(releaseFails('prod', helper, 'y'), /bad\.md must have one library/);
  git('rm', '-q', '.changeset/bad.md');
  write('.changeset/private.md', '---\nplayground: minor\n---\n\nPrivate\n');
  commit();
  assert.match(releaseFails('prod', helper, 'y'), /private\.md must have one library/);
  git('rm', '-q', '.changeset/private.md');
  for (const invalid of ['---\ndfx-helper: none\n---\n\nNo bump\n', '---\ndfx-helper: minor\n---\n', 'No frontmatter\n']) {
    write('.changeset/invalid.md', invalid);
    commit();
    assert.match(releaseFails('prod', helper, 'y'), /invalid\.md must have one library/);
  }
});

test('publication requires a matching tag, source, build and notes', (t) => {
  const { cwd, write, read, release, publication } = fixture(t);
  const source = 'libs/dfx-opa/package.json';
  const built = 'dist/dfx-opa/package.json';
  const changelog = 'libs/dfx-opa/CHANGELOG.md';
  const build = () => write(built, read(source));
  mkdirSync(join(cwd, 'dist/dfx-opa'), { recursive: true });
  write('.git/info/exclude', 'dist\nRELEASE_CHANGELOG.md\n');

  release('beta', opa, 'y');
  build();
  assert.equal(publication('dfx-opa-1.0.1-beta.0', 0).trim(), 'beta');
  assert.equal(read('RELEASE_CHANGELOG.md'), '### Patch Changes\n\n- Other fix\n');

  release('prod', opa, 'y');
  publication('dfx-opa-1.0.1', 1);
  build();
  assert.equal(publication('dfx-opa-1.0.1', 0).trim(), 'latest');
  assert.doesNotMatch(read('RELEASE_CHANGELOG.md'), /beta|Angular 22/);

  publication('dfx-opa-1.0.1-beta.0', 1);
  publication('dfx-opa-1.0.10', 1);
  publication('dfx-helper-1.0.1', 1);
  write(built, read('libs/dfx-helper/package.json'));
  publication('dfx-opa-1.0.1', 1);
  build();
  const notes = read(changelog);
  write(changelog, `# Changelog\n${history}`);
  publication('dfx-opa-1.0.1', 1);
  write(changelog, `${notes}\n## 1.0.1\n\nDuplicate\n`);
  publication('dfx-opa-1.0.1', 1);
});
