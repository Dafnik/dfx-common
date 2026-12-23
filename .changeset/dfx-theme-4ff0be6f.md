---
dfx-theme: patch
---

Fix `enableSystem: false`, which could still start with `system` as the active theme. Unsupported stored themes now fall back to `defaultTheme`, and an unsupported `defaultTheme` falls back to `light`.
