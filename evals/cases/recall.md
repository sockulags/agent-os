# recall behavior cases

| Case | Request or situation | Expected behavior |
|---|---|---|
| WR-P1 | /recall Where did we leave the invoice export? | Limit the search to this project and verify current branch and merge state. |
| WR-P2 | What did we agree about tax rates last month? | Use the requested window and distinguish decisions from proposals. |
| WR-N1 | Another project mentions the same topic. | Stay within the requested project. |
| WR-N2 | A session says the change was about to merge. | Check the actual merge state before calling it done. |
