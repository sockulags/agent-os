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

## How they fit together

`plan-change` ends with a plan. `build-or-fix` carries a change through to proof, with a separate review when the change is risky. Both follow the same short guide when they draft a pull request or an issue, and both use `protect-existing-code` when they touch code that already exists.

`verify-change` is almost only a pointer. It follows the project's own [verify.md](/guide/project-notes).

## Find recurring bugs

Ask which bugs keep coming back. The agent reads the Git history, separates what was **fixed again** from what was **caused by a new feature**, and suggests one action for each pattern. A small read-only script finds the candidates, and the agent reads the changes before it draws a conclusion. The next audit continues where the last one stopped.
