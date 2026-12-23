---
dfx-theme: patch
---

Only save the theme after `setTheme()` or `toggle()`, so that a changed `defaultTheme` reaches new visitors who never chose a theme. Earlier versions saved the default on the first visit, so returning visitors keep the old one until they choose another theme.

If you changed `defaultTheme` and still have the old inline script in your `index.html`, run `ng add dfx-theme` again to replace it, or copy the one from the README. The old script does not know your `defaultTheme`, so visitors who never chose a theme can now see the wrong theme flash on every load, not only on the first.
