import {
  IconTargetArrow, IconGitFork, IconFileTypeCsv, IconAdjustmentsHorizontal, IconReportSearch,
  IconClipboardCheck, IconBug, IconTestPipe, IconTools, IconRepeat, IconGitCompare,
  IconFileDescription, IconEye, IconShieldCheck, IconAlertCircle,
  IconCode, IconChecklist, IconLink, IconGitMerge, IconFileCheck
} from '@tabler/icons-vue'

// Each example describes one possible run. Array order is the reading order.
export const flows = {
  feature: {
    name: 'Feature',
    prompt: 'Let support export filtered tickets. The CSV should open in Excel.',
    shape: 'split',
    steps: [
      ['Set the check', IconTargetArrow, 'Agree on the result', 'Filter twelve tickets down to three. The exported file must open in Excel with just those three rows. Ask about hidden columns if the policy is unclear.'],
      ['Plan', IconGitFork, 'Find independent work', 'Check the existing export, permissions and tests. Agree on the filter format before splitting the interface and the CSV writer.'],
      ['Export action', IconAdjustmentsHorizontal, 'Pass the active filters', 'Connect the export button to the agreed request. Check that clearing a filter also changes the next export.'],
      ['CSV writer', IconFileTypeCsv, 'Write only allowed rows', 'In a separate worktree, apply the same filters and permissions on the server. Test quotes, accents and empty results.'],
      ['Verify & review', IconReportSearch, 'Try the combined change', 'Review the units and the whole diff independently. Export as support and open the file in Excel. If Excel is unavailable, state which part is still unverified.'],
      ['Report', IconClipboardCheck, 'Show the evidence', 'Link the sample file, observed rows and review findings. Name any remaining gap. Opening a pull request or merging needs authority from the user.']
    ]
  },
  bug: {
    name: 'Bug fix',
    prompt: 'Fix the cart losing its quantity after a reload.',
    shape: 'loop',
    steps: [
      ['Reproduce', IconBug, 'See the failure first', 'Put three items in the cart, reload and observe the count. Record the starting state so the same test can run again.'],
      ['Isolate', IconTestPipe, 'Pin down the cause', 'Trace the saved quantity through storage and rendering. Capture a failing regression check where practical.'],
      ['Fix', IconTools, 'Change the faulty path', 'Correct the point where a saved quantity gets replaced with the default. Keep the existing behavior for an empty cart.'],
      ['Recheck', IconRepeat, 'Repeat the original steps', 'Run the regression check and reload the real cart. If the count is still wrong, return to the cause and retest the next fix.'],
      ['Report', IconFileCheck, 'Compare before and after', 'Review the change at the level its risk warrants. Show both observed counts and the check for an empty cart.']
    ]
  },
  review: {
    name: 'Review',
    prompt: 'Review the open billing change against the refund policy. Leave the code untouched.',
    shape: 'fork',
    steps: [
      ['Scope', IconTargetArrow, 'Recover the original requirement', 'Read the policy and the request. Identify who can issue a refund and what should happen when a second request arrives.'],
      ['Capture diff', IconGitCompare, 'Identify the exact change', 'Record the base, head and relevant local changes. If the branch moves, findings on the old snapshot do not cover the new code.'],
      ['Fresh review', IconEye, 'Look for a counterexample', 'A reviewer who did not write the change checks the diff and the evidence. Try retrying the same refund before accepting the claim.'],
      ['Clear', IconShieldCheck, 'No blocking finding', 'Describe which cases were checked and what remains uncertain. A clear review alone does not authorize a merge.'],
      ['Finding', IconAlertCircle, 'Report a concrete failure', 'If a retry pays twice, identify the affected code, reproduction steps and impact. Stop at findings for this request. A later fix needs a fresh review.']
    ]
  },
  units: {
    name: 'Delegation',
    prompt: 'Add a saved search and a daily digest. Show me a real email for a saved search.',
    shape: 'split',
    steps: [
      ['Inspect', IconFileDescription, 'Check ownership and prerequisites', 'Read the plan and open branches. Reuse an existing claim. Leave work owned by another person or agent with them.'],
      ['Contract', IconLink, 'Settle the shared input', 'Agree on the saved query, schedule and time zone. If the schema is still changing, keep dependent tasks waiting.'],
      ['Search UI', IconCode, 'Assign the first unit', 'Give the builder a worktree, files, constraints and acceptance check. Verify that a saved search survives a reload.'],
      ['Email job', IconChecklist, 'Assign the independent unit', 'Use a different worktree and separate files. Test the job against the agreed saved query and a safe mail sink. Review each unit independently.'],
      ['Integrate', IconGitMerge, 'Test the handoff', 'Inspect the whole diff with a fresh reviewer. Save a search in the UI and trigger the job. Compare the received message to the saved filter.'],
      ['Run log', IconFileCheck, 'Make the work resumable', 'Keep the branch, pull request, test and next step for each unit in the run log. Record the combined result and any pending decision.']
    ]
  },
  verify: {
    name: 'Verification',
    prompt: 'Fix the save button. The new name should survive a restart.',
    shape: 'fork',
    steps: [
      ['Baseline', IconTestPipe, 'Observe the current behavior', 'Rename a record, restart and inspect its name. Record the project version and the data used.'],
      ['Change', IconTools, 'Make the smallest useful change', 'Trace the save path. Fix the persistence error and run the focused regression check.'],
      ['Restart', IconRepeat, 'Test what the user asked for', 'Restart the app using the project instructions. Read the value after a fresh load. A success notification cannot prove persistence.'],
      ['Evidence', IconClipboardCheck, 'Support the claim', 'Attach the observed value, test result and any required review. Explain what you exercised and where the evidence lives.'],
      ['Blocked', IconAlertCircle, 'Name the missing observation', 'If the app cannot start, record the blocker and the checks that did run. Leave persistence unverified until the restart succeeds.']
    ]
  }
}
