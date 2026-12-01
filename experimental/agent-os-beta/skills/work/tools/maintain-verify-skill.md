# Maintain verify skill

Produces a verify skill that matches the app as it is now.

A verify skill goes stale when the app changes how it starts, how a user logs in, or what its pages are called. Edit only the verify skill's own folder. Never edit product code in this pass.

1. Find the verify skill at `.agent-os/verify/verify.md`. With none, stop and point at `create-verify-skill.md`.
2. Read the skill against the repository: the start command, the ports, the login, and each command the skill names. List what no longer matches.
3. Follow the skill yourself, from a stopped state: launch, doctor, drive one view a user reaches, capture, record, clean up. Run the doctor before the first drive and after any drive that failed. Play the video.
   - Check that the plan runs once with no recording first, and that the recording starts already logged in.
   - Check that the skill records all views in one browser session, at a calm, slowed pace, in the real app and not a component gallery.
   - Check that each caption shows as film subtitles and that the same lines are in the WebVTT text track.
   - Check that the video has no before side, and that no capture for `playbooks/visual-parity.md` carries a caption.
   - Check that the helper refuses an output folder git does not ignore.
   - When the record helper is missing or differs from these rules, fix it from `scripts/verify-app.mjs` and `scripts/record-video.mjs` in this plugin. `drive-ui.md` has the full list.
4. Sort what you found.
   - The skill describes the app wrongly. Fix the skill.
   - The app works and the skill cannot drive it. Fix the skill and drive it again.
   - The app is broken. Record it for the user and change nothing.
5. Stop what you started. Confirm the captures are still there.

End in one of three states and say which: `clean` when the skill ran as written and nothing needed a change, `changed` when the skill was corrected and each correction was driven live, `blocked` when the run could not finish, with the reason.

Returns: the state, what was driven, the corrections made, and the product problems found.
