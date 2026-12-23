# Changelog

## 22.2.0 - 2026-12-23

### Minor Changes

- Forward Angular request options such as `context`, `timeout`, `cache` and `withCredentials`
- Add `responseType` to `createOpenAPIHttpClient()`, with matching return types for `blob`, `text` and `arraybuffer`
- Send header parameters from `params.header` and accept plain objects as `headers`
- Reject unknown request options on `createOpenAPIHttpClient()` at the type level. Options that were silently ignored before are now a type error.

### Patch Changes

- Send request bodies for all methods, including `DELETE`
- Require `openapi-typescript-helpers` 0.1.0 or later. Older versions do not include the `Readable` and `Writable` types this library uses.

## dfx-openapi-22.1.0 - 2026-08-12

* feat(dfx-openapi): add readOnly/writeOnly support via markers

* fix(dfx-openapi): allow string for enum and string union types

* fix(dfx-openapi): FormData not supported

[**Full Changelog**](https://github.com/Dafnik/dfx-common/compare/dfx-openapi-22.0.0...dfx-openapi-22.1.0)

## dfx-openapi-22.0.0 - 2026-06-10

* Angular 22


[**Full Changelog**](https://github.com/Dafnik/dfx-common/compare/dfx-openapi-21.0.0...dfx-openapi-22.0.0)

## dfx-openapi-21.0.0 - 2025-12-12

* Angular 21


[**Full Changelog**](https://github.com/poweruptime/poweruptime/compare/dfx-bootstrap-table-21.0.0...dfx-openapi-21.0.0)

 
# [20.1.0](https://github.com/Dafnik/dfts-common/compare/dfx-openapi-20.0.0...dfx-openapi-20.1.0) (2025-10-01)


### Features

* **dfx-openapi:** add experimental resource api ([cf5534d](https://github.com/Dafnik/dfts-common/commit/cf5534d39bf00961db8a965b75794c7fe001a091))



# [20.0.0](https://github.com/Dafnik/dfts-common/compare/dfx-openapi-19.0.0...dfx-openapi-20.0.0) (2025-06-10)



# [1.0.0](https://github.com/Dafnik/dfts-common/compare/dfx-openapi-0.1.2...dfx-openapi-1.0.0) (2025-06-10)


### Bug Fixes

* **dfx-openapi:** typo ([d31fad1](https://github.com/Dafnik/dfts-common/commit/d31fad145ed5d02f2212cb23d0954350a86cb82a))


### Features

* angular v20 ([3f30202](https://github.com/Dafnik/dfts-common/commit/3f302022d92a77ca080bdcc0404ba06cceed4cc8))



## [0.1.2](https://github.com/Dafnik/dfts-common/compare/dfx-openapi-0.1.1...dfx-openapi-0.1.2) (2025-04-25)


### Features

* **dfx-openapi:** arbitrary method ([f4cf76a](https://github.com/Dafnik/dfts-common/commit/f4cf76a9165c7583d24990783bf0956c8ed6654f))



## [0.1.1](https://github.com/Dafnik/dfts-common/compare/dfx-openapi-0.1.0...dfx-openapi-0.1.1) (2024-12-09)



# [0.1.0](https://github.com/Dafnik/dfts-common/compare/dfx-openapi-0.0.3...dfx-openapi-0.1.0) (2024-12-09)


### Features

* angular 19 update ([c3dd6c3](https://github.com/Dafnik/dfts-common/commit/c3dd6c3ff92ceb701fafae3f65eee559b686f7dc))
* **dfx-openapi:** upgrade to Angular 19 ([016e830](https://github.com/Dafnik/dfts-common/commit/016e830b86417c1230d29b4259a6455596f99a24))



## [0.0.3](https://github.com/Dafnik/dfts-common/compare/dfx-openapi-0.0.2...dfx-openapi-0.0.3) (2024-12-08)


### Bug Fixes

* **dfx-openapi:** lib api changes ([54b00c7](https://github.com/Dafnik/dfts-common/commit/54b00c775581821edac445f6e43880ac5f57ebea))
* **dfx-openapi:** Prevent orphan ampersands in query from empty arrays ([8f165f1](https://github.com/Dafnik/dfts-common/commit/8f165f133be07f917f07b36186c0577a76d80c70))



## [0.0.2](https://github.com/Dafnik/dfts-common/compare/dfx-openapi-0.0.1...dfx-openapi-0.0.2) (2024-10-09)
