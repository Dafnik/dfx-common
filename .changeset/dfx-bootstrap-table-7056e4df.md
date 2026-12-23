---
dfx-bootstrap-table: minor
---

Migrate `NgbPaginator` to `inject()`. Its constructor no longer takes arguments, so update subclasses that call `super(...)` with them.
