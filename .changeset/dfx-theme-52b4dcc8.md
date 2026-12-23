---
dfx-theme: minor
---

Remove `forcedTheme` and `ThemeService.isForced`. To always use one theme, set it as `defaultTheme`, leave out `withThemeStorage()` and don't call `setTheme()` or `toggle()`.
