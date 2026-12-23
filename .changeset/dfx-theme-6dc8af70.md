---
dfx-theme: minor
---

Remove `enableAutoInit`, `ThemeService.initialize()` and `ThemeService.initialized`. The service starts with the application. Delete the option and your `initialize()` calls.
