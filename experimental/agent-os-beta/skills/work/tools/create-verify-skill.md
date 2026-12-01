# Create verify skill

Produces a skill inside the project that tells any agent how to start the app, drive it as a user does, and capture proof.

You write it for the next agent, not for a person. Every command in it must have been run by you.

## 1. Learn from the repository

Answer these from the code and its documents. Ask the user only what you cannot observe.

- **What a user touches.** A web page, a command line, an interface over HTTP, an email. Pick the main one and note the rest.
- **How it starts.** The documented command, the ports, the environment variables, the data it needs, how a user logs in.
- **What can drive it.** Existing browser tests and scripts first. Then the drivers in `drive-ui.md` and `drive-cli.md`.
- **What can be observed.** Screenshots, responses, logs, stored rows, sent messages.
- **Whether two copies can run side by side.** If not, the skill must say so.

If the app does not start as documented, fix that first or report exactly what fails.

## 2. Write the skill

Write `.agent-os/verify/verify.md` in the project. It is a plain file that agents read by path, so it works in every host and is committed with the code. Check that git does not ignore the folder. Use these sections. Leave no placeholder.

- **Launch.** The exact command, and the sign that the app is usable. Include login.
- **Doctor.** One read-only check that tells whether this instance is worth driving: it runs, it is the build under test, the port is yours, the login works.
- **Drive.** The recipe with real routes, labels, and commands from this repository.
- **Evidence.** What to capture and where it goes. Drive the real user path. Capture the action and the state it leads to. Check the stored result as well as the screen.
- **Record.** How the skill records the evidence video. Run the plan once with no recording first. That run logs in, loads every page, and stops before any video exists when a selector is wrong or a view lacks the text its step expects. Then record all views in one browser session that starts already logged in. Drive the real app, not a component gallery. Keep a calm, slowed pace. Show each caption as film subtitles and write the same lines as a WebVTT text track. Refuse an output folder that git does not ignore. The video shows the changed code only and has no before side. Captions are for the evidence video only and never for a capture used by `playbooks/visual-parity.md`. `scripts/verify-app.mjs` in this plugin does all of this. The project adds only what is its own, in two files beside `verify.md`. `app.json` holds the start command, the address, the path that answers when the app is usable, the other services a run needs, and a selector the video never shows. A login module logs in on the page it is given and reads its test user from the plan. The head of the script lists every field. Copy `verify-app.mjs` and `record-video.mjs` into the project only when agents without this plugin must record too, and say in `verify.md` that they are copies. `drive-ui.md` has the full list.
- **Cleanup.** How to stop what the run started, by process id. Before it ends a process, the helper checks that the id still belongs to the server it started. It never takes over a port something else listens on, and never drives an app it did not start. Cleanup never removes the captures.
- **Helpers.** Each script the skill ships, with the command that runs it. For the app, the commands are `start`, `doctor`, `record`, and `stop` of `scripts/verify-app.mjs`. Put anything else, such as a capture of one component, in one script of the project's own, so every agent runs the same commands.
- **Not covered yet.** What the skill cannot prove, and what a claim needs instead.

Read the project's own rules for verification first. When they name the surface to use, use it. When they rule a surface out, do not drive it. Record a rule that looks out of date as a question for the maintainers.

Write no map of features. The first verify skill made with this tool mapped three, no run needed them, and each one would have had to be kept true. Add a note on a view when a run has had to find the same view a second time, per `principles/encode-the-lesson.md`.

## 3. Prove it

Follow the skill you wrote, from an empty state: launch, doctor, drive one view a user reaches, capture, record, clean up. Confirm the captures and the video still exist after cleanup. Play the video and check that each caption shows while its step runs. Fix each step that failed and run it again. A skill that was never run is a draft.

Run the whole chain again from a stopped state after every change to a helper. The first capture on a freshly started instance is the one that fails: a dev server compiles on the first request, and a wait that is long enough for a warm instance times out on a cold one.

Open each capture. Clip a screenshot to the content, so a small component is not a screen of empty space.

List every step you could not run, with the reason.

Returns: the skill path, the view that was driven with its captures, and the steps that stayed unproven.
