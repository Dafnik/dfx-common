---
dfx-theme: patch
---

Make the inline flash prevention script readable and add `defaultTheme`, `enableSystem` and `useStorage` settings to it. If you changed `defaultTheme` or `enableSystem`, or don't use `withThemeStorage()`, run `ng add dfx-theme` again to replace the script in your `index.html`, or copy the one from the README and set the matching values there.

`ng add` uses the values from your existing `withThemeConfig()` call for the script, or warns if it cannot read them.
