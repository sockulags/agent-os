# Drive UI

Produces screenshots and page state from a running web app, taken the way a user would reach them.

Use the project's verify skill when it exists. This file is for a project without one, and for building one.

1. Start the app with the command the repository documents. Wait until it is usable, not only until a port answers.
2. Pick the driver, in this order. Take the first one that works.
   - The repository's own browser tests or scripts: Playwright, Cypress, Storybook.
   - A browser tool this session offers.
   - A headless browser from the command line for a page a URL reaches without interaction. On Windows: `msedge --headless=new --screenshot=<file> --window-size=1280,900 <url>`.
3. Find elements by role, label, or a stable `data-` attribute. Use coordinates only right after a fresh screenshot.
4. Capture the action and the state it leads to, not only the last screen. Take the screenshot after the page has settled.
5. Capture at 1280 wide. Add 390 wide when the change affects layout.
6. Save each capture under the evidence folder with the claim it belongs to in the file name.
7. Stop what you started, by process id. Never stop or drive an instance you did not start. Leave the captures in place.

Record the evidence video when the change has a screen. `scripts/verify-app.mjs` in this plugin starts the app, logs in, records, and stops the app. It reads what is the project's own from `.agent-os/verify/app.json`. `scripts/record-video.mjs` is the part that records. It takes a plan of steps, uses the project's own Playwright, and writes `run.webm` and `run.vtt`.

- Record all views in one browser session, so the run is one video and no clip has to be joined. The login happens in the run that is not recorded, and the video starts logged in. One video has one user, since a session cannot switch user without a new login.
- Drive the real app, not a component gallery such as Storybook.
- Keep a calm, slowed pace. Hold each view for two to three seconds after it settles.
- Write a caption for each step. It says what the viewer sees and which claim it proves. Write it as you would tell it: one or more full sentences.
- Show the caption the way a film shows subtitles: short lines near the bottom, two at most at a time, one after the other while the view stays. Each line stays for its reading time, about 15 characters a second.
- Give each step an `expect`: a text the view must show, such as its heading. A caption is written before anyone has seen the view. The run stops before any video exists when the view does not show that text.
- Run the whole plan once with no recording first. That loads every page and catches a wrong selector. Draw a subtitle only when the view has settled.
- Write the same lines as a WebVTT text track, timed from when each line was shown.
- Show only the changed code. The video has no before side.
- Draw a caption only for the evidence video. A capture for `playbooks/visual-parity.md` never carries a caption, since the caption would differ between the two sides.
- Save the video and its captions in the evidence folder and name them under `video` in `evidence.json`. `evidence-report.md` says how.

Screenshots and videos can hold personal data from test accounts. Keep them inside the evidence folder, which git ignores. Do not publish them.

When no driver can reach the screen, say which ones you tried. The claim is `INCONCLUSIVE`.

Returns: the capture paths, the video and caption paths when recorded, the driver used, and the steps taken to reach each screen.
