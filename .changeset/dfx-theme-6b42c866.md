---
dfx-theme: patch
---

Make the inline flash prevention script readable and add `defaultTheme`, `enableSystem` and `useStorage` settings to it. If you changed `defaultTheme` or `enableSystem`, or don't use `withThemeStorage()`, replace the script in your `index.html` with the one from the README and set the matching values there.

When `ng add` inserts the script, it uses the values from your existing `withThemeConfig()` call, or warns if it cannot read them.
