# Choosing a command

Use Work when you have a goal. A shortcut is useful when you want one specific kind of answer.

| What you need | Start here in Claude Code |
|---|---|
| Deliver a change | [`/work`](/skills/work) Let buyers download a receipt for a paid order. |
| Decide how to approach it | [`/work`](/skills/work) Plan the receipt export. Stop before implementation. |
| Check an older branch | [`/check`](/skills/check) Review this branch against main for duplicate charges. |
| Prepare the project | [`/create-verify-skill`](/skills/create-verify-skill) Test how to run checkout locally. |
| Understand behavior | [`/how`](/skills/how) Trace a payment from click to confirmation. |
| Understand a decision | [`/why`](/skills/why) Why do we store totals in cents? |
| Learn from the project | [`/teach`](/skills/teach) Explain idempotency using our refund code. |
| Recover context | [`/recall`](/skills/recall) What did we decide about taxes? |
| Return after a break | [`/catch-up`](/skills/catch-up) What changed since my last message? |
| Improve a request | [`/sharpen`](/skills/sharpen) Help me define “quick checkout”. |
| Find precise terms | [`/reframe`](/skills/reframe) What do we call a payment we undo before settlement? |
| Save preferences | [`/personal-mode`](/skills/personal-mode) Remember how I want results summarized. |

In Codex, replace `/` with `$`. In the Claude plugin use `/agent-os-work:` before the command name. During a run, the agent can use these methods without asking you to invoke another skill.
