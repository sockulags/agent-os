---
name: minimal-contracts
description: Use during Work Minimal when changing state ownership, interfaces or migrations.
---

# For state or interface changes

Name the data owner, validate inputs at the boundary and make invalid states hard to express. Make retries safe after interruption. Migrate internal callers before deleting old paths and protect external consumers.
