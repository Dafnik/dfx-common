---
dfx-theme: minor
---

`themeClassStrategy`, which is used by default, now sets a `light` class in light mode instead of only removing `dark`. This matches the inline flash prevention script. Check your styles for `.light` selectors, which now also apply in apps without the script.
