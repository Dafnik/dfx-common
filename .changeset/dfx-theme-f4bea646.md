---
dfx-theme: minor
---

Remove `ThemeService.cleanup()`. Calling it stopped the whole app from following the system theme. Delete your calls, the service still cleans up when the application is destroyed.
