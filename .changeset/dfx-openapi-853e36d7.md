---
dfx-openapi: minor
---

Reject unknown request options on `createOpenAPIHttpClient()` at the type level. Options that were silently ignored before are now a type error.
