---
description: The seven Agent OS skills, what to write and what you get.
---

# Skills

The agent chooses these on its own from what you write. You can also name one.

| Skill | What it is for |
|---|---|
| `plan-change` | Plan a change before any code is written |
| `build-or-fix` | Build, fix or refactor, and prove that it works |
| `protect-existing-code` | Change old code without breaking what depends on it |
| `verify-change` | Run and test the project by its own `verify.md` |
| `find-recurring-bugs` | Find what had to be fixed again and which features brought bugs |
| `sketch-screen` | Decide a screen by looking at it first |
| `draw-flow` | See how code, data or a user flow fits together |

## plan-change

> Plan how customers can split an invoice.

Reads the code before it asks, and asks only what changes the result. The plan covers the outcome, what is left out, what could break and how the result will be proven. Work is split only into parts that can be delivered on their own.

**You get** a plan, and no changed code.

## build-or-fix

> Fix the wrong total in the monthly report.

Decides how success will be seen, finds the cause, makes the smallest complete change and proves it. A risky change also gets a separate review. At the end it corrects the [project’s notes](/guide/project-notes) when the work proved them wrong.

**You get** the change, what was run and what is still unproven.

## protect-existing-code

> Remove the special case for customer 4711.

Finds out why the code looks as it does and who depends on it before anything is edited. The other skills use it whenever they touch code that already exists. [Read more about old code](/guide/old-code).

**You get** a change that keeps today’s behavior, and code that is slightly better than before.

## verify-change

> Check that the export works in the app.

Follows `.agent-os/verify/verify.md` in your repository. If the file is missing or a step no longer works, it finds the way that does and writes that down.

**You get** a result from the running project, not only from the tests.

## find-recurring-bugs

> Which bugs do we keep fixing here?

Reads the Git history and connects each fix to the change it corrected. [See an example](/guide/recurring-bugs).

**You get** the patterns that cost the most, with one action for each.

## sketch-screen

> Show me three ways the settings page could look.

Builds a sketch outside your product, inside the real layout and with made-up data. It includes the states that affect the choice, such as empty, loading and error. A real choice gets two or three versions side by side.

**You get** something to look at, and a recommendation.

## draw-flow

> Draw what happens when an order is saved.

Answers one question with a picture traced from the actual code. Guesses are drawn as dashed lines. A planned change is shown before and after.

**You get** a diagram that renders in Markdown, with links to the files behind it.

## Writing for others

`plan-change` and `build-or-fix` share a short guide for pull requests and issues. It is read only when one is being written. A pull request leads with what changed and why. An issue describes the problem and lists outcomes someone can check.
