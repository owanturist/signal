---
"@owanturist/signal-form": patch
---

Internal refactor to comply with Biome `^2.6.10` lint rules: `FormList` reads its elements into a variable before iterating over them in `setError`, `setValidateOn`, and `setTouched`. No public API or behavior changes.
