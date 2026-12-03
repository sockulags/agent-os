# Record video

Produces one video of the real app with captions, checks that stop the recording when the app does not do what a caption says, and one frame per step to review.

The recorder is `agent-video`, a command installed on the machine. It is not a part of this plugin. `agent-video schema` prints every field of a script.

1. Run `agent-video doctor`. When the command is missing, stop and tell the user to install it from `https://github.com/sockulags/video`. Never run `agent-video setup` without the user's yes. It downloads a voice model and a browser. When `agent-video validate` later rejects `setup` or `hide` in the script, the installed recorder is too old. Stop and tell the user.
2. List the claims the video must show, two to five. Each claim becomes an `expect` in the script.
3. Work from the run's evidence folder from here on, so every path below is inside it. The hook prints the folder's full path. Write the script as `video/run.yaml`. Start from the template the project's verify skill names, when it has one. Set these fields.
   - `server` holds the project's start command. `cwd` is the full path of the checkout that holds the changed code. `reuseExisting` is `false`, so the recording starts the app and refuses when something already listens on the port. `timeout` is the seconds the app may take to answer, 120 when left out. Set it higher for an app that compiles on its first request. Each of steps 4, 5, and 6 starts the app and stops it again.
   - `setup` logs in before the recording begins. Name the project's login module by its full path under `module`, and the test user under `with`. Use a list of actions under `do` for a login that needs no code.
   - `hide` names what is not the app, such as a development server's badge. Never hide a thing a claim is about.
   - `voice` is `{ provider: none }` unless the user asked for a voice.
   - Each step has a caption under `say`, in the user's language. It says what the viewer sees and which claim it proves, as one or two full sentences.
   - Each claim has an `expect` in the step that states it, or in the next one.
   - Every new or changed element gets a `highlight` action with a short `label`, in the step that shows it. The video covers every UI change of the run, not only the claims.
4. Run `agent-video explore video/run.yaml`. It logs in the same way and lists the elements of the page with selectors. Use those selectors.
5. Try the script: `agent-video render video/run.yaml --preview --json -o video/preview.mp4`.
   - Exit code 1 means the script is wrong. `agent-video validate video/run.yaml` names the field.
   - Exit code 2 means the recording could not run. Read the message, since it has four causes. An action or the login failed: the message lists the elements the page has, so fix the selector. A selector under `hide` is not valid: fix it in the script. The app did not start: the message ends with the app's own output. Something already listens on the port: choose a free port in `server.command`, `server.url`, and `url`. Never stop an app you did not start. It can belong to another run.
   - Exit code 3 means a part of the recorder is not installed. Go back to step 1.
   - Exit code 4 means a check failed. The app does not do what the caption says. Fix the app, or the claim when the claim was wrong. Never weaken the check.
   - The trial performs every action for real. When a step writes data, put the data back before step 6, or the recording starts from what the trial left.
   - Remove the trial: `agent-video clean video/preview.mp4 --outputs`.
6. Record: `agent-video render video/run.yaml --json -o video/run.mp4`.
7. Review the frames: `agent-video inspect video/run.mp4`. Open the overview and the frame of each step. Check each frame.
   - It shows what the caption says: the right page, the right data, the right result.
   - The thing the claim is about is in the picture. The camera has not cut it and the caption does not cover it.
   - It shows no error, no spinner, and no empty list that should not be there.
   - It shows no person other than a test user.
   - Copy a frame into the evidence folder when a claim needs it as its capture. Then run `agent-video clean video/run.mp4`.
8. Read `video/run.json`, the recorder's own report. It is not the `run.json` at the top of the evidence folder, which belongs to the hook. When `server.started` is not `true`, the video shows an app the recording did not start, and it proves nothing about this checkout. When `server.cwd` is not the checkout that holds the changed code, the video shows other code. Record again in both cases. The report refuses to build when the value is `false`. When the script had no `server`, the report builds and says in one line that nothing shows which checkout ran.
9. Name the video in `evidence.json`: `"video": { "file": "video/run.mp4", "captions": "video/run.vtt", "lang": "<the language of the captions>" }`. Leave `video/run.json` beside the video. `evidence-report.md` reads it and writes what it says into the report.

Hold to these rules.

- One run has one video and one user. A session cannot switch user without a new login.
- Record the real app, not a component gallery such as Storybook.
- The video shows the changed code only. It has no before side.
- Never record, stop, or take over an app the run did not start.
- A capture for `playbooks/visual-parity.md` is a screenshot and never a frame with a caption, since the caption would differ between the two sides.
- The video, its GIF, and its frames can hold data from test accounts. Keep them inside the evidence folder, which git ignores. The recorder writes the GIF beside the video. Whether it goes into the pull request is your call, made in `playbooks/evidence-and-pr.md`, and only where the project's rules allow a capture there.

When the recorder cannot reach a view, say what you tried. The claim is `INCONCLUSIVE`.

Returns: the video path, the count of checks that passed, what was done before the recording, what was hidden, and whether the recording started the app.
