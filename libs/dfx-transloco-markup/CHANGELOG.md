# Changelog

## 22.1.0 - 2026-12-23

### Minor Changes

- Migrate `TranslocoMarkupComponent` to signal inputs. Templates stay the same, but these class properties are now signals with new names:

  - `translationKey` is now `key`
  - `translationParameters` is now `params`
  - `inlineLanguage` is now `lang`
  - `inlineScope` is now `scope`
  - `inlineTranspilers` is now `transpilers`

  `content` and `mergeTranspilers` keep their names and are signals as well.
- Export the `ResolveLinkSpecification`, `ContextualLinkSubstitutionTranspilerOptions` and `UnboundProvider` types

### Patch Changes

- Support scope aliases and inline loaders keyed by language (e.g. `{ en: () => import(...) }`) for provided scopes, like the Transloco pipe and directive do
- Render inputs that change together at once, so a new `key` is never rendered with the previous `params`
- Render the remaining translation when the parameter of `createSubstitutionTranspiler(parameterKey)` is missing

## dfx-transloco-markup-22.0.1 - 2026-06-10

* Fix Angular 22 peer dependencies

[**Full Changelog**](https://github.com/Dafnik/dfx-common/compare/dfx-transloco-markup-22.0.0...dfx-transloco-markup-22.0.1)

## dfx-transloco-markup-22.0.0 - 2026-06-10

* Angular 22 update


[**Full Changelog**](https://github.com/Dafnik/dfx-common/compare/dfx-transloco-markup-21.0.0...dfx-transloco-markup-22.0.0)

## dfx-transloco-markup-21.0.0 - 2026-04-07

Prod release


[**Full Changelog**](https://github.com/poweruptime/poweruptime/compare/dfx-theme-21.0.0...dfx-transloco-markup-21.0.0)

## dfx-transloco-markup-0.0.2 - 2025-12-18

- Fix @jsverse/utils peer dependency issue


[**Full Changelog**](https://github.com/poweruptime/poweruptime/compare/dfx-transloco-markup-0.0.1...dfx-transloco-markup-0.0.2)

## dfx-transloco-markup-0.0.1 - 2025-12-18

### <!-- 0 -->🚀 Features

- Dfx-transloco-markup (#15) by Dafnik ([7e0ea43](https://github.com/poweruptime/poweruptime/commit/7e0ea436d8f9d04ec8ed01b4720dcd403f33c8f5))

[**Full Changelog**](https://github.com/poweruptime/poweruptime/compare/dfx-openapi-21.0.0...dfx-transloco-markup-0.0.1)
