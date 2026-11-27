# Evidence report

Produces `report.html`, one file the user opens to judge the work without reading code, and `summary.md` for the pull request.

The report is built by `scripts/evidence-report.mjs` in this plugin. The script is two folders above this file's folder. It refuses to build when a claim lacks the artifact its verdict needs.

1. Use one evidence folder per piece of work: `.agent-os/evidence/<short-name>/` in the repository. The script makes the folder ignore itself in git.
2. Run `verify-claim.md` for each claim. Save the artifacts in the folder.
3. Write `evidence.json` in the folder.

```json
{
  "title": "what was done, as the user would say it",
  "summary": "two or three sentences on what changed for the user",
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
5. Build the report: `node <plugin>/scripts/evidence-report.mjs .agent-os/evidence/<short-name>`.
6. If the script refuses, fix the evidence. Do not change a verdict to make it build.
7. Open `report.html` in a browser once and look at it. Check that each screenshot shows what its claim says.
8. After any later change to the code, rerun the checks and rebuild. `--check` tells you when the report is older than the code.

Write for a reader who has five minutes and has not seen the diff. Put what changed for the user in `summary`. Put each thing they must decide in `decisions` or `unverified`.

Returns: the path of `report.html`, the path of `summary.md`, and the count of each verdict.
