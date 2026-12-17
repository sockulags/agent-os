---
name: minimal-verification
description: Use during Work Minimal when proving behavior or checking a regression.
---

# When proving behavior

Follow the project verification guide. Exercise the real path and the adjacent behavior most at risk. Inspect the resulting state. For a bug or critical contract, keep a regression test that fails for the intended reason in isolation on broken behavior and passes on the final version. Never weaken a check. Save the raw evidence once.
