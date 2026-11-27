# Writing contract

This contract covers every file in the beta and every reply a run produces. `scripts/lint-contract.mjs` checks the parts a script can check.

## Sentences

1. One rule per sentence. Use a full stop where you would join two rules.
2. Write the action. Say what to run, read, or change. Do not name the category the action belongs to.
3. Give the reason only when the rule looks arbitrary without it.
4. One name per thing. Repeat the name.
5. Use the plain word: "use", "check", "show".
6. No dash as a connector and no colon in the middle of a sentence. A colon goes before a list or an example.

## Words the beta does not use

These words name a category and leave the reader to work out the action. Write the action.

- "mandate" and "authority". Write who said yes and to what.
- "ground truth". Write the command to run or the file to read.
- "working surface". Write the files.

## File forms

- **Entry.** One `SKILL.md`. Its description is 30 words at most.
- **Playbook.** Starts with one bold line that says what the agent owns. Then numbered steps. Ends with a bold `Reply:` line that lists what the reply contains.
- **Tool.** Starts with one line that says what it produces. Then the steps. Ends with a `Returns:` line.
- **Principle.** 150 words at most. Starts with a `When:` line. Ends with `The test:` and one question the agent can answer yes or no.

## Replies

- Lead with what changed for the user.
- Give each claim its evidence or the label `inferred`.
- Leave out hashes, paths, and commands the user does not need to act.
