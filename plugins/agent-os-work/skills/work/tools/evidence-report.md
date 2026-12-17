# Evidence report

Produces `summary.md`, the report the user reads to judge the work without reading code. It is also the body of the pull request.

The report is built by `scripts/evidence-report.mjs` in this plugin. The entry says where `<plugin>` is. The script refuses to build when a claim lacks the artifact its verdict needs.

1. Use one evidence folder per run: `.agent-os/evidence/<run>/` in the main checkout, also when the change lives in another worktree. The folder ignores itself in git. The hook records which worktrees the run changed, so the report is tied to that code and goes stale when it changes. To tie the report to other code, name it with `"code"` in `evidence.json`, as one path or a list of paths. That replaces what the hook recorded.
2. Read the latest decision before reusing observations. When `run.json` has a `decisionRevision`, rerun the affected checks and copy that revision into `evidence.json`. For a report built without `run.json`, such as one written by hand when no hook ran, put the revision as a positive integer in `decisionRevision` and the current check on one line in `acceptance`. Reuse current observations from `verify-claim.md` for each claim. Save the artifacts in the folder.
3. For a run with a stored check, run `node <plugin>/scripts/evidence-report.mjs <short-name> --candidate` before review. Set any custom `code` paths first. Include the printed ID verbatim in the reviewer's brief. Copy that same ID into `review.candidate` in `evidence.json`. Never refresh the ID on an old answer.

   Record `mode` as `self` or `independent`. For independent review give the checked `scope` and the returned reviewer's ID or role in `reviewer`. Keep the original `status` and your final `decision` under the rules in `workers/reviewer.md`. Give the risk and finding in `result`. Give a `reason` if you differ. When no answer arrives, use `BLOCKED` for both, omit `reviewer` and say what is missing. Include `principles` only for decisions they changed or exceptions. Give the principle name, answer and evidence. Older runs with a playbook list but no acceptance check still require an entry for each principle named by the stages, opened playbooks, tools and roles. Use `none` with a reason when one did not apply. This older rule also applies before `end` without code changes.

```json
{
  "title": "what was done, as the user would say it",
  "summary": "two or three sentences on what changed for the user",
  "video": { "file": "video/run.mp4", "captions": "video/run.vtt", "title": "optional, one line", "lang": "sv" },
  "claims": [
    {
      "claim": "a statement that could have failed",
      "verdict": "VERIFIED",
      "check": "the command or the steps that were run",
      "baseline": { "image": "baseline/field-error.png" },
      "treatment": { "image": "treatment/field-error.png", "note": "optional, one line" }
    },
    {
      "claim": "a new behavior",
      "verdict": "VERIFIED",
      "check": "npm test -- field",
      "baseline": { "none": "the behavior did not exist before" },
      "treatment": { "text": "treatment/field-test.txt" }
    },
    {
      "claim": "something no check could reach",
      "verdict": "INCONCLUSIVE",
      "missing": "what a valid check would need"
    }
  ],
  "deslop": {
    "removed": ["src/form.ts removed a duplicate check already enforced by the parser."],
    "check": "pnpm test -- form",
    "result": "12 passed, exit 0",
    "text": "treatment/deslop-check.txt"
  },
  "review": {
    "mode": "independent",
    "candidate": "<ID captured before review>",
    "reviewer": "reviewer-1",
    "scope": "Retry handling and storage",
    "status": "APPROVED",
    "result": "The reviewer repeated the retry and found one stored row.",
    "decision": "APPROVED"
  },
  "principles": [
    { "principle": "idempotent-operations", "answer": "Retries reuse the request key to avoid duplicate rows.", "evidence": "treatment/retry.txt" }
  ],
  "decisions": [{ "decision": "what you chose alone", "reason": "why" }],
  "discoveries": [{ "what": "what you found", "done": true, "commit": "abc1234" }],
  "unverified": ["what the user still has to check, and where"],
  "changes": {
    "base": "main",
    "core": [{ "file": "src/field.ts", "note": "one line on what this file now does" }]
  }
}
```

4. For a registered code run, `deslop` is required. Replace `removed` with `none` and its reason when no removal was needed. Save the check output inside the run folder and give its path in `deslop.text`. The report shows the hook receipt from `run.json` with the deslop receipt. A manual report with no hook receipt shows that registration is unverified.
5. Under `changes.core`, list only the files that carry the change. They are what the page shows first when the user asks for it.
6. Include `video`. For a sequence use `record-video.md` and keep the recording, WebVTT captions and recorder metadata together. Otherwise use `"video": {"none": "Static layout checked in screenshots"}` or the actual reason. If recording was necessary but failed, mark the affected claim `INCONCLUSIVE`.
7. Leave out `baseline` when a claim has no before side. The claim then shows its result alone.
8. Build the report: `node <plugin>/scripts/evidence-report.mjs <short-name>`. The script finds the run's folder in the main checkout from any worktree. Add `--html` only when the user asks for a page. It writes `report.html` beside the report, which shows each artifact, plays the video, and lists the diff of at most forty files.
9. If the script refuses, fix the evidence. Do not change a verdict to make it build. The build fails when a subfolder holds files that no claim, the video, the baseline, or the deslop receipt refers to. Delete that subfolder or refer to its files from `evidence.json`. This keeps captures from an earlier fix round out of the report.
10. Set `lang` under `video` to the language of the captions. The page has a button that reads each caption aloud with a voice the browser has, and holds the video while a line is still being read. The voice depends on the browser and the system, so say in the reply that nobody has listened to it unless someone has.
11. Read `summary.md` once as the user will. Open each screenshot and check that it shows what its claim says. When there is a video, play it and check that each caption names the claim it shows and that each new or changed element is highlighted.
12. When code or the user decision changes, repeat the affected checks and review before rebuilding. `--check` tells you when the report is older than the code, or when `evidence.json` changed after it was built.

Write for a reader who has five minutes and has not seen the diff. Put what changed for the user in `summary`. Put each thing they must decide in `decisions` or `unverified`.

Returns: the path of `summary.md`, the claims table, the review and the delivery decision.
