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

Record the evidence video when the change touches the UI. `record-video.md` says how.

Screenshots and videos can hold personal data from test accounts. Keep them inside the evidence folder, which git ignores. Publish none of them, except the GIF that `playbooks/evidence-and-pr.md` step 7 may put in a pull request.

When no driver can reach the screen, say which ones you tried. The claim is `INCONCLUSIVE`.

Returns: the capture paths, the video and caption paths when recorded, the driver used, and the steps taken to reach each screen.
