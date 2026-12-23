# dfx-common

[![combined downloads](https://img.shields.io/npm-stat/dw/dafnik?label=combined%20downloads&color=%237469B6&cacheSeconds=86400)](https://github.com/Dafnik/dfx-common)

The collection of collections.

## Useful commands

Use Node.js 24.15.0 or later within Node 24 and [Vite+](https://viteplus.dev/guide/). Run `vp install` from the repository root. Vite+ uses the pnpm version pinned in `package.json`.

| Description                   | Command                                  |
| ----------------------------- | ---------------------------------------- |
| Format all with Oxfmt         | `vp fmt`                                 |
| Check formatting              | `vp fmt --check`                         |
| Lint                          | `vp lint`                                |
| Test all                      | `vp run test`                            |
| Build all libraries and demos | `vp run build`                           |
| Build playground              | `vp run build:playground`                |
| Test                          | `vp exec ng test <LIBRARY>`              |
| Build                         | `vp exec ng build <LIBRARY>`             |
| Serve demo                    | `vp exec ng serve <DEMO>`                |
| Add a changeset               | `vp run changeset`                       |
| Release                       | `vp run release <prod\|beta> <VERSION?>` |
| Test release tooling          | `vp run test:release`                    |

## Linting

Run `vp lint` (or `vp run lint`) from the root. Oxlint checks the libraries, demos, playground scripts, and repository tooling.
It skips `libs/ui` because Spartan manages the Helm components there.
Angular template checks run through each component. After an HTML-only edit, lint the owning TypeScript file or run the full command as CI does.
External template diagnostics point to `templateUrl` and include the HTML position. ESLint remains a peer for the template bridge.

## Releases

Each library is versioned and released on its own. Pending release notes use the [Changesets](https://github.com/changesets/changesets) file format,
read by `tools/release.mjs`.

### Adding a changeset

Run `vp run changeset` next to a library change, then commit the generated file. It asks for the library, the bump and a release note:

```md
---
dfx-helper: minor
---

Add a date pipe
```

Each file covers one library. Run the command again for another library or another note. CI does not require a changeset, but it
rejects invalid ones.

### Creating a release

Run `vp run release prod` or `vp run release beta` in a clean checkout and select one library. Other libraries and their changesets stay untouched.

- Without a pending changeset, the command asks for a bump and a release note.
- Add a version, such as `vp run release beta 23.0.0`, to jump ahead of the calculated one. Lower versions are rejected.
- Add `--dry-run` to preview the version and notes only.
- After you confirm, it creates a local commit and tag, then prints the push commands. Pushing the tag publishes the release.

Betas count up as `beta.0`, `beta.1` and so on. Their notes are kept in `.changeset/<LIBRARY>.json` until `vp run release prod` promotes them to
one stable release. Do not edit or delete that file. Betas go to the npm `beta` tag and a GitHub prerelease, stable versions to `latest`.

## Branch protection

Select **Required CI** as the sole required status check. It requires formatting, linting, release tooling tests, change detection, the playground build
(including all five demos), and tests and builds for every affected library. Shared build and tooling changes select all seven libraries.
Only a successful detection result of `[]` allows both library matrices to skip, for example on a README-only change.
Failed, cancelled, missing, or unexpectedly skipped jobs fail the check. Pages deployment runs separately and is optional.

## Subprojects

### dfx-helper

Angular Library with tons of utility tools helping in all projects.

[![npm version](https://npmx.dev/api/registry/badge/version/dfx-helper?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-helper)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfx-helper?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-helper)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfx-helper?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-helper)

### dfx-bootstrap-table

Angular table CDK implementation for Bootstrap with filtering, sorting and pagination.

[![npm version](https://npmx.dev/api/registry/badge/version/dfx-bootstrap-table?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-bootstrap-table)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfx-bootstrap-table?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-bootstrap-table)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfx-bootstrap-table?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-bootstrap-table)

### dfx-qrcode

`dfx-qrcode` is a tiny and simple-to-use Angular QR-Code generator library.

[![npm version](https://npmx.dev/api/registry/badge/version/dfx-qrcode?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-qrcode)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfx-qrcode?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-qrcode)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfx-qrcode?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-qrcode)

### dfx-openapi

`dfx-openapi` is a type-safe Angular HttpClient that pulls in your OpenAPI schema.
It has virtually zero runtime and is fully compatible with Http interceptors.

[![npm version](https://npmx.dev/api/registry/badge/version/dfx-openapi?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-openapi)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfx-openapi?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-openapi)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfx-openapi?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-openapi)

### dfx-transloco-markup

A translation component to render translations with markup

[![npm version](https://npmx.dev/api/registry/badge/version/dfx-transloco-markup?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-transloco-markup)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfx-transloco-markup?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-transloco-markup)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfx-transloco-markup?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-transloco-markup)

### dfx-theme

`dfx-theme` is a tiny and simple-to-use Angular Theme management library.

[![npm version](https://npmx.dev/api/registry/badge/version/dfx-theme?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-theme)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfx-theme?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-theme)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfx-theme?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-theme)

### dfx-opa

Angular services, directives and guards for frontend authorization based on [@open-policy-agent/opa](https://npmx.dev/package/%40open-policy-agent%2Fopa).

[![npm version](https://npmx.dev/api/registry/badge/version/dfx-opa?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-opa)
[![npm bundle size](https://npmx.dev/api/registry/badge/size/dfx-opa?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-opa)
[![npm download per month](https://npmx.dev/api/registry/badge/downloads-month/dfx-opa?color=7469B6&style=shieldsio)](https://npmx.dev/package/dfx-opa)
