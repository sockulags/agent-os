# Evaluations

Test whether the agent chose an appropriate path, respected authority and supplied evidence for the result. A good answer to a read-only request can involve zero edits.

## Reproducible checks

```sh
npm run test:evals
npm run test:work
```

The first command tests the behavior scorer against versioned fixtures. The second runs the Work contract and runtime tests. These commands exercise deterministic behavior. They do not measure how often a particular model will succeed on a real project.

## Test a model

Choose an existing project and freeze the starting commit. Prepare the same verification file before showing any agent the task. Give each run an isolated checkout and the same user request. Decide which tools and delegation rights each variant gets.

Collect the actual edits, tests, observations, clarification requests and human interventions. Ask an independent reviewer to check the final behavior against the original request without seeing the variant label. Record missing access and budget limits.

## Interpret the results

Compare quality, unresolved risk, cost and human time together. A fast run that claims an unobserved result has missed the goal. Keep historical results tied to the version and test conditions that produced them.

See the [behavior suite](https://github.com/sockulags/agent-os/tree/main/evals/behavior) and [writing guide](/reference/writing-skills).
