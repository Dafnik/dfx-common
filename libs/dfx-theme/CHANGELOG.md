# Changelog

## 22.2.0 - 2026-12-23

### Minor Changes

- In workspaces with multiple applications, `ng add dfx-theme` now sets up the application of the current folder if you don't pass `--project`.

## 22.1.0 - 2026-12-23

### Minor Changes

- Export the theme injection tokens
- Remove `forcedTheme` and `ThemeService.isForced`. To always use one theme, set it as `defaultTheme`, leave out `withThemeStorage()` and don't call `setTheme()` or `toggle()`.
- Remove `enableAutoInit`, `ThemeService.initialize()` and `ThemeService.initialized`. The service starts with the application. Delete the option and your `initialize()` calls.
- `ng add` now requires `bootstrapApplication` with an app config imported from a relative path. Set up NgModule apps and apps with an inline config manually.
- `themeClassStrategy`, which is used by default, now sets a `light` class in light mode instead of only removing `dark`. This matches the inline flash prevention script. Check your styles for `.light` selectors, which now also apply in apps without the script.
- Remove the unused `storage` property from the `ThemeStorageManager` interface. Custom storage managers can still have their own `storage` property.
- Remove `ThemeService.cleanup()`. Calling it stopped the whole app from following the system theme. Delete your calls, the service still cleans up when the application is destroyed.

### Patch Changes

- Fix `ng add dfx-theme --storage` and `--storage-key` for apps that already use `provideTheme()`. Storage is added to the existing call in your app config. If `provideTheme()` is in another file, or gets features that cannot be read, like `...features`, `ng add` prints a warning and you have to add `withThemeStorage()` yourself. If the inline script is also missing, `ng add` cannot find your `provideTheme()` and adds a second one to your app config.

  `ng add dfx-theme` now also replaces an existing inline flash prevention script with the current version and the values from `provideTheme()`. Run it again after an update to get the latest script. Your own changes to the script are lost, except for attributes of the `<script>` tag.
- Keep the `light`/`dark` class, `data-theme` and `color-scheme` set by the inline flash prevention script in sync when the theme changes
- Fix `enableSystem: false`, which could still start with `system` as the active theme. Unsupported stored themes now fall back to `defaultTheme`, and an unsupported `defaultTheme` falls back to `light`.
- Make the inline flash prevention script readable and add `defaultTheme`, `enableSystem` and `useStorage` settings to it. If you changed `defaultTheme` or `enableSystem`, or don't use `withThemeStorage()`, run `ng add dfx-theme` again to replace the script in your `index.html`, or copy the one from the README and set the matching values there.

  `ng add` uses the values from your existing `withThemeConfig()` call for the script, or warns if it cannot read them.
- Remove the `@schematics/angular` dependency
- Only save the theme after `setTheme()` or `toggle()`, so that a changed `defaultTheme` reaches new visitors who never chose a theme. Earlier versions saved the default on the first visit, so returning visitors keep the old one until they choose another theme.

  If you changed `defaultTheme` and still have the old inline script in your `index.html`, run `ng add dfx-theme` again to replace it, or copy the one from the README. The old script does not know your `defaultTheme`, so visitors who never chose a theme can now see the wrong theme flash on every load, not only on the first.

## dfx-theme-22.0.2 - 2026-06-10

* Include Angular ng-add schematics


[**Full Changelog**](https://github.com/Dafnik/dfx-common/compare/dfx-theme-22.0.1...dfx-theme-22.0.2)

## dfx-theme-22.0.1 - 2026-06-10

* Fix Angular 22 peer dependencies


[**Full Changelog**](https://github.com/Dafnik/dfx-common/compare/dfx-theme-22.0.0...dfx-theme-22.0.1)

## dfx-theme-22.0.0 - 2026-06-10

* Angular 22 update

[**Full Changelog**](https://github.com/Dafnik/dfx-common/compare/dfx-theme-21.0.0...dfx-theme-22.0.0)

## dfx-theme-21.0.0 - 2026-04-07

Prod release
