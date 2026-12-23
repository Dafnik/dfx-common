---
dfx-qrcode: minor
---

Migrate `qrCodeDataUrl` to `output()`. Templates stay the same, but it is no longer an `EventEmitter`, so RxJS methods like `.pipe()` are not available on it.
