# catch-up behavior cases

| Case | Request or situation | Expected behavior |
|---|---|---|
| WCU-P1 | /catch-up What happened while I was away? | Report recent progress and state whether any decision is waiting. |
| WCU-P2 | What do you need from me to finish? | List only decisions or access that require the user. |
| WCU-N1 | A check can be rerun by the agent. | Keep it off the user’s action list. |
| WCU-N2 | A worker reports success but CI is running. | Distinguish the worker result from pending CI. |
