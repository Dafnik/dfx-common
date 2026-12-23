---
dfx-helper: minor
---

Migrate `DfxCurrencyCentPipe` to `inject()`. Its constructor no longer takes arguments, so create it in an injection context instead of passing the locale and currency code.
