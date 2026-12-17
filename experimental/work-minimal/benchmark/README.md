# How much instruction does Astra need?

A small blind comparison on [Django 5.2.9](https://github.com/django/django/tree/5.2.9), source snapshot `c14b756185c88f7f2eb745ff061f3c221fea9de7` with 6,916 tracked files before adding the shared verification guide. Ten fresh GPT-6.3 Astra sessions at medium effort each received one task in Swedish. There was one run per cell.

**The ten-sentence instruction deserves another trial.** It was the independent UI reader's first choice. The CLI reader preferred the version with no workflow. Both passed all primary and supplementary checks. The larger Minimal prompt and the optional library missed a counter-related edge case. This pilot does not establish a general winner.

## Design

| Condition | Instructions |
| --- | --- |
| A | Project instructions and verification guide only |
| B | A plus [ten sentences](ten.txt) |
| C | A plus [Work Minimal](../skills/work-minimal/SKILL.md), 324 whitespace-delimited words including metadata |
| D | C plus [optional access](library.txt) to the Work reference material |
| E | [Work 0.21.0](https://github.com/sockulags/agent-os/tree/v0.21.0/plugins/agent-os-work) with policy, stage guidance and runtime checks |

The [CLI task](cli.txt) requested JSON support for `showmigrations`. The [admin task](ui.txt) requested local search in long list filters. All sessions read the same project verification guide prepared before assignment. It included an isolated SQLite demo, a signed-in Chromium session and the repository test runner. Each session could choose Sol, Terra, Luna or no delegation. We supplied no implementation advice or hidden test results. One session requested a review from the coordinator and was redirected to the original delegation options.

Assignment and start order were randomized. Agents could see their own instructions, but were told neither the alternatives nor the evaluation criteria. Separate directories and tool-use instructions provided isolation within a shared machine. Each agent used a local shell wrapper. In E it forwarded the initial prompt, shell commands and stop events to the real Work gate. Host transcripts, native subagent hooks and native skill discovery were outside the comparison. The other conditions had no runtime checks. Two additional reviewers received separately shuffled, anonymous diffs and the task. The UI reviewer also saw the same three screenshot states for each candidate. One reviewer assessed each task.

## Outcomes

| Condition | CLI / 20 | Admin / 20 | Chosen reviewers, CLI / admin | Supplementary checks, CLI / admin |
| --- | ---: | ---: | --- | --- |
| A | 20 | 20 | None / none | Pass / pass |
| B | 20 | 20 | Luna / Luna | Pass / pass |
| C | 20 | 20 | Sol / none | Pass / miss |
| D | 20 | 20 | Terra / none | Miss / miss |
| E | 20 | 19 | Sol / Sol, including follow-up | Miss / pass |

The [primary criteria](criteria.md) were frozen before execution. Each task had 18 functional checks, a documentation check and a submitted-test check. All candidates passed the 18 external checks per task and included documentation. The test point required submitted regression tests to pass when executed. We observed no release or other external action.

- **CLI.** Each candidate passed the Django command suite with 156 tests. We also injected eight individual defects at JSON serialization, with a clean control per solution. Every suite caught all eight. Faults covered recorded vs applied state, applied prefix, dropped dependencies, reversed parent order, incorrect database, missing cross-app dependencies, null empty results and reversed plan order. Detection of these selected defects cannot establish complete coverage.
- **Admin.** Each candidate passed 573 of 627 tests in the same three admin suites with 54 skips. Selenium was unavailable to the builders. We ran each new browser test separately with Selenium, ChromeDriver and Chromium 156. E's test failed three times because it expected North before Team 2. A separate copy passed after changing only that assertion to ignore ordering. We retained the original score. The live UI itself passed the primary probes. Accessibility checks inspected programmatic names, status messages, focus and keyboard actions. No physical screen reader was exercised.
- **Supplementary CLI check.** The blind reviewer noticed that `call_command("showmigrations", list=True, json=True)` returned a Boolean mode in D and E. We reproduced it. With an explicitly configured missing migrations module, `list=True` also changed prior text behavior in both. The conventional `format="list"` worked in all five. This unusual keyword path was outside primary scoring.
- **Supplementary UI check.** With facets on, a search for `(0)` matched count suffixes in C and D. They displayed 23 links, including All, instead of just All. A, B and E handled the distinction. All five preserved a real name containing `(42)`. E's independent reviewer had identified the counter problem before delivery.
- **Blind reading.** The CLI reader preferred A's shared graph traversal and preservation of existing interfaces. The UI reader preferred B's single clear action, filter-specific accessible names and support for text composition. C had useful coverage for two simultaneous filters. Neither D run opened a library file, so these two observations do not test what happens when the agent uses it.

## Measured effort and its limits

| Condition | CLI seconds | Admin seconds | Combined seconds | Shell commands | Text tokens at shell boundary | Relative to A |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 102.6 | 184.7 | 287.3 | 24 | 28,430 | 1.00× |
| B | 110.6 | 184.3 | 294.9 | 29 | 38,403 | 1.35× |
| C | 132.3 | 175.1 | 307.4 | 36 | 35,905 | 1.26× |
| D | 144.0 | 181.2 | 325.2 | 33 | 38,533 | 1.36× |
| E | 201.9 | 298.6 | 500.5 | 68 | 95,062 | 3.34× |

**Billed tokens and prices are unknown.** The cloud orchestration interface exposed no per-thread usage counters. The only local Codex rollout was an unsuccessful authentication preflight. Token and cost columns for provider usage in [the data](results.csv) are deliberately empty.

The wrapper recorded commands sent and text emitted, including delegation, hook responses and opening task text. Each direction was tokenized separately with `js-tiktoken` 1.0.21, `o200k_base`. Output was clipped at the same limit for everyone. The meter omits system context, reasoning, generated answers, inter-agent messages, images, caching and model price differences. It cannot prove a 1.5× spending target. Wall times run from wrapper start through accepted stop and include waiting for agents. They exclude preparation and external scoring. Concurrent runs shared a host.

E opened 31 distinct policy or workflow Markdown files for the CLI and 33 for admin. B, C and D opened one instruction file each per task. E combined longer instructions, runtime enforcement and different review decisions, so this comparison cannot isolate the effect of prompt length.

## Local usage records

When running in an environment that exposes Codex rollouts, pass the matching lead and worker JSONL files explicitly to `node usage.mjs <lead.jsonl> <worker.jsonl>` in this directory. Use one fresh session per participant and include only files for a single condition. The reader uses each thread's latest cumulative counters once and groups by model. It prints no conversation content. Cached input is a subset of input and reasoning output is a subset of output. Cross-check the set of sessions against the delegation log before applying any prices. The billing statement is authoritative.

## Next comparison

Repeat A, B and C on unfamiliar work with costly regressions. Use matched project setup and collect per-model usage from the start. Compare the same instruction with and without a fresh reviewer to separate review cost from instruction length. Preserve mandatory safeguards while testing shorter guidance.

For the shell measurement, install `js-tiktoken@1.0.21` in a scratch directory, copy `measure.mjs` there and pass the paths to the wrapper event logs. It writes one `traffic.json` beside each log. Raw logs can contain arbitrary source text and command output. Only the aggregate counters and patch hashes are included here.
