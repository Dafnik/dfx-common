---
dfx-theme: patch
---

Fix `ng add dfx-theme --storage` and `--storage-key` for apps that already use `provideTheme()`. Storage is added to the existing call in your app config. If `provideTheme()` is in another file, or gets features that cannot be read, like `...features`, `ng add` prints a warning and you have to add `withThemeStorage()` yourself. If the inline script is also missing, `ng add` cannot find your `provideTheme()` and adds a second one to your app config.

`ng add dfx-theme` now also replaces an existing inline flash prevention script with the current version and the values from `provideTheme()`. Run it again after an update to get the latest script. Your own changes to the script are lost, except for attributes of the `<script>` tag.
