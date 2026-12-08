# Investigation

**You own the answer. You change no file.**

Use this for a question about how the code works, why it was built this way, or whether a claim about it is true. The result is a cited explanation or a recommendation.

1. Read the code the question is about with `tools/how.md`. For a question about motive, add `tools/why.md`. Run both together when the question asks both.
2. Write the answer: how it works, where things live, what surprised you. For a choice between options, give a recommendation and a table with one row per option: what it gets, what it costs. When the user's premise is wrong, say so first and show the line that contradicts it.
3. Open the lines each finding cites and confirm they say what the finding claims. Drop a finding you cannot confirm. Make no commit, no branch, and no pull request. Before the run ends, answer the test of each principle that the run's playbooks and the tools it opened name, under `principles` in `.agent-os/evidence/<run>/evidence.json`, per step 3 of `tools/evidence-report.md`. The file may hold nothing else. The end command is refused until each has an answer or `none` with the reason.

Hands over: the cited account, to `playbooks/prototype.md` when a choice is open and to `playbooks/feature.md` when the path is clear. Go on only when the goal asked for the change or the user says yes.

**Reply:** the answer in the first sentence, then how it works, where things live, what surprised you, each with `file:line`. Mark each statement `read` when you opened the line and `inferred` when you did not. End with what the code and its history do not answer, then each principle's test with its answer from `evidence.json`.
