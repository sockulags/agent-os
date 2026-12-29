// Invented examples of how one request moves through the skills.
export const examples = {
  fix: {
    tab: 'Fix a bug',
    ask: 'Fix the wrong total in the monthly report.',
    steps: [
      ['build-or-fix', 'Reproduces the wrong total and finds the cause before it edits.'],
      ['protect-existing-code', 'Discovers that finance reads the same export by column position.'],
      ['verify-change', 'Starts the project the way its own guide says and checks the report.']
    ],
    file: '.agent-os/traps.md',
    line: 'src/export.ts: finance reads columns by position. Add new ones last.',
    result: 'The fix, a test that failed before it, and one line for the next person.'
  },
  plan: {
    tab: 'Plan a change',
    ask: 'Plan how customers can split an invoice.',
    steps: [
      ['plan-change', 'Reads the code first and asks only what changes the result for you.'],
      ['protect-existing-code', 'Lists what depends on an invoice having a single payer.'],
      ['draw-flow', 'Draws the payment before and after the change.']
    ],
    result: 'A plan you can build from. No code has changed.'
  },
  history: {
    tab: 'Learn from history',
    ask: 'Which bugs do we keep fixing here?',
    steps: [
      ['find-recurring-bugs', 'Links each fix in Git to the earlier change it had to correct.'],
      ['find-recurring-bugs', 'Reads both changes and drops the ones that only look related.'],
      ['find-recurring-bugs', 'Groups the rest by cause and suggests one action for each.']
    ],
    file: '.agent-os/traps.md',
    line: 'Discounts are rounded in two places. Change both, or move them together.',
    result: 'The patterns that keep costing you fixes, with the commits that show them.'
  },
  screen: {
    tab: 'Decide a screen',
    ask: 'Show me three ways the settings page could look.',
    steps: [
      ['sketch-screen', 'Studies the closest screen you already have, and its components.'],
      ['sketch-screen', 'Sketches three versions side by side with the same data.'],
      ['plan-change', 'Records the one you choose, and why.']
    ],
    result: 'A decision made by looking. The sketch never becomes product code.'
  }
}
