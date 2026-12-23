import { readFileSync, writeFileSync } from 'node:fs';

export const libraries = ['dfx-bootstrap-table', 'dfx-helper', 'dfx-opa', 'dfx-openapi', 'dfx-qrcode', 'dfx-theme', 'dfx-transloco-markup'];

const versionPattern = /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}(?:-beta\.(?:0|[1-9]\d*))?$/;

export const read = (path) => readFileSync(path, 'utf8');

export function manifest(name, root = 'libs') {
  if (!libraries.includes(name)) throw new Error('Unknown library');
  const path = `${root}/${name}/package.json`;
  const pkg = JSON.parse(read(path));
  if (pkg.name !== name || pkg.private || !versionPattern.test(pkg.version)) {
    throw new Error(`${path} must be the public package ${name} at x.y.z or x.y.z-beta.n`);
  }
  return pkg;
}

function notesFor(name, version) {
  const path = `libs/${name}/CHANGELOG.md`;
  const matches = read(path)
    .split(/^## /m)
    .slice(1)
    .map((section) => /^(\S+)(?: - \d{4}-\d{2}-\d{2})?\n([^]*)$/.exec(section))
    .filter((match) => match?.[1] === version);
  const notes = matches[0]?.[2].trim();
  if (matches.length !== 1 || !notes) throw new Error(`${path} must have exactly one non-empty section for ${version}`);
  return notes;
}

// CI entry point: validate the pushed tag against the source and the build, write the notes and print the npm dist-tag.
if (import.meta.main) {
  const [name, ref] = process.argv.slice(2);
  const { version } = manifest(name);
  const built = manifest(name, 'dist').version;
  if (ref !== `refs/tags/${name}-${version}`) throw new Error(`${ref} does not match ${name}-${version}`);
  if (built !== version) throw new Error(`Built version ${built} does not match ${version}`);
  writeFileSync('RELEASE_CHANGELOG.md', `${notesFor(name, version)}\n`);
  console.log(version.includes('-beta.') ? 'beta' : 'latest');
}
