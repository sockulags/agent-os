# Evidence report

Produces `summary.md`, the report the user reads to judge the work without reading code. It is also the body of the pull request.

The report is built by `scripts/evidence-report.mjs` in this plugin. The entry says where `<plugin>` is. The script refuses to build when a claim lacks the artifact its verdict needs.

1. Use one evidence folder per run: `.agent-os/evidence/<run>/` in the main checkout, also when the change lives in another worktree. The folder ignores itself in git. The hook records which worktrees the run changed, so the report is tied to that code and goes stale when it changes. To tie the report to other code, name it with `"code"` in `evidence.json`, as one path or a list of paths. That replaces what the hook recorded.
2. Run `verify-claim.md` for each claim. Save the artifacts in the folder.
3. Write `evidence.json` in the folder. Under `principles`, give one entry for each principle that a step of a playbook the run used, or a tool or role file it opened, names as `principles/<name>.md`. Name the principle by its file name without `.md`. Give `answer`, the answer to the question on its `The test:` line, and `evidence`, what shows that answer: a commit, a test run, an artifact in the folder. When the principle did not apply, give `none` with the reason in place of both. The playbooks are those of the run's stages in `run.json`, and those the hook saw the run open, in its `playbooks` list. The tools and role files are those the hook saw the run or its subagents open, in its `tools` list. The script names each principle without an entry, with the step that names it, and refuses to build. A folder with no `run.json`, and a run whose `run.json` has no `playbooks` list because it opened before this rule, need no entry. A run with no `tools` list is not asked for what tools name.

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
  "principles": [
    { "principle": "verifiable-units", "answer": "yes, each commit passed the tests on its own", "evidence": "treatment/each-commit.txt" },
    { "principle": "separate-shared-state", "none": "one worker changed one file" }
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
6. `video` is required. When the change touches the UI, name the one video of the run there, which shows every UI change. When it has none, write `"video": { "none": "<why the change has no UI>" }`, and the report says so in one line. The build fails when `video` is missing. `file` is the recording and `captions` is its WebVTT file. Both sit inside the evidence folder. `record-video.md` says how to record them. The report names the video by its path, so keep the video in the folder. Keep the recorder's `video/run.json` beside the video as well. The report lists from it the checks that passed, what was done before the recording, what was hidden, and whether the recording started the app. The build fails when that file says the recording used an app that already answered.
7. Leave out `baseline` when a claim has no before side. The claim then shows its result alone.
8. Build the report: `node <plugin>/scripts/evidence-report.mjs <short-name>`. The script finds the run's folder in the main checkout from any worktree. Add `--html` only when the user asks for a page. It writes `report.html` beside the report, which shows each artifact, plays the video, and lists the diff of at most forty files.
9. If the script refuses, fix the evidence. Do not change a verdict to make it build. The build fails when a subfolder holds files that no claim, the video, the baseline, or the deslop receipt refers to. Delete that subfolder or refer to its files from `evidence.json`. This keeps captures from an earlier fix round out of the report.
10. Set `lang` under `video` to the language of the captions. The page has a button that reads each caption aloud with a voice the browser has, and holds the video while a line is still being read. The voice depends on the browser and the system, so say in the reply that nobody has listened to it unless someone has.
11. Read `summary.md` once as the user will. Open each screenshot and check that it shows what its claim says. When there is a video, play it and check that each caption names the claim it shows and that each new or changed element is highlighted.
12. After any later change to the code, rerun the checks and rebuild. `--check` tells you when the report is older than the code, or when `evidence.json` changed after it was built.

Write for a reader who has five minutes and has not seen the diff. Put what changed for the user in `summary`. Put each thing they must decide in `decisions` or `unverified`.

Returns: the path of `summary.md`, its claims table, and the count of each verdict.
