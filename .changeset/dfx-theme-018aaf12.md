---
dfx-theme: patch
---

Fix `ng add dfx-theme --storage` and `--storage-key` for apps that already use `provideTheme()`. Storage is added to the existing call, and the inline script is updated to match the storage settings.
