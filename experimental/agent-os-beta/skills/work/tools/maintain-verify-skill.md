# Maintain verify skill

Produces a verify skill and feature map that match the app as it is now.

A feature map goes stale when the app changes. Edit only the verify skill's own folder. Never edit product code in this pass.

1. Find the verify skill at `.agent-os/verify/verify.md`. With none, stop and point at `create-verify-skill.md`.
2. Read the map's index and list its files. Fix entries that are missing, doubled, or dead.
3. Start one read-only subagent per feature file, at the same time. Each one explains from the source how the feature works for a user, cites where the map looks wrong, and returns one recipe to check it live.
4. Drive every feature once, yourself, following the skill's own launch section. Run the doctor before the first drive and after any drive that failed. Record one video of the drive with the skill's record helper and play it.
   - Check that the skill records all views in one browser session, at a calm, slowed pace, in the real app and not a component gallery.
   - Check that each claim gets a caption on the page and the same caption in the WebVTT text track.
   - Check that the video has no before side, and that no capture for `playbooks/visual-parity.md` carries a caption.
   - When the record helper is missing or differs from these rules, fix it from `scripts/record-video.mjs` in this plugin. `drive-ui.md` has the full list.
5. Sort what you found.
   - The map describes the feature wrongly. Fix the map.
   - The feature works and the skill cannot drive it. Fix the skill and drive it again.
   - The app is broken. Record it for the user and change nothing.
6. Stop what you started. Confirm the captures are still there.

End in one of three states and say which: `clean` when every feature was covered and nothing needed a change, `changed` when the map or skill was corrected and each correction was driven live, `blocked` when coverage could not finish, with the reason.

Returns: the state, the features covered, the corrections made, and the product problems found.
