# Evidence report

Produces `report.html`, one file the user opens to judge the work without reading code, and `summary.md` for the pull request.

The report is built by `scripts/evidence-report.mjs` in this plugin. The entry says where `<plugin>` is. The script refuses to build when a claim lacks the artifact its verdict needs.

1. Use one evidence folder per run: `.agent-os/evidence/<run>/` in the main checkout. The folder ignores itself in git. When the change lives in another worktree, add `"code": "<path to that worktree>"` to `evidence.json`, so the report is tied to that code and goes stale when it changes.
2. Run `verify-claim.md` for each claim. Save the artifacts in the folder.
3. Write `evidence.json` in the folder.

```json
{
  "title": "what was done, as the user would say it",
  "summary": "two or three sentences on what changed for the user",
  "video": { "file": "video/run.webm", "captions": "video/run.vtt", "title": "optional, one line", "lang": "sv" },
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
  "decisions": [{ "decision": "what you chose alone", "reason": "why" }],
  "discoveries": [{ "what": "what you found", "done": true, "commit": "abc1234" }],
  "unverified": ["what the user still has to check, and where"],
  "changes": {
    "base": "main",
    "core": [{ "file": "src/field.ts", "note": "one line on what this file now does" }]
  }
}
```

4. Under `changes.core`, list only the files that carry the change. The script lists every other changed file below them, closed.
5. When the change has a screen, name the one video of the run under `video`. `file` is the recording and `captions` is its WebVTT file. Both sit inside the evidence folder. `drive-ui.md` says how to record them. The report plays the video above the claims and points at the file by its path. It never copies the video into the HTML, so keep the video beside the report.
6. Leave out `baseline` when a claim has no before side. The claim then shows its result alone.
7. Build the report for one folder: `node <plugin>/scripts/evidence-report.mjs .agent-os/evidence/<short-name>`. When the gate's `run.json` sits in that folder, the report also lists what the run opened and which subagents it started.
8. If the script refuses, fix the evidence. Do not change a verdict to make it build. The build fails when a subfolder holds files that no claim, the video, or the baseline refers to. Delete that subfolder or refer to its files from `evidence.json`. This keeps captures from an earlier fix round out of the report.
9. Set `lang` under `video` to the language of the captions. The report has a button that reads each caption aloud with a voice the browser has, and holds the video while a line is still being read. The voice depends on the browser and the system, so say in the reply that nobody has listened to it unless someone has.
10. Open `report.html` in a browser once and look at it. Check that each screenshot shows what its claim says. Play the video and check that each caption names the claim it shows.
11. After any later change to the code, rerun the checks and rebuild. `--check` tells you when the report is older than the code.

Write for a reader who has five minutes and has not seen the diff. Put what changed for the user in `summary`. Put each thing they must decide in `decisions` or `unverified`.

Returns: the path of `report.html`, the path of `summary.md`, and the count of each verdict.
