---
layout: home
title: agent-os
description: Give Claude Code or Codex a goal and see how the result was verified.

hero:
  name: agent-os
  text: Start with /work
  tagline: Tell Claude Code or Codex what you want done. The agent asks about decisions that matter, carries out the work and shows you how it checked the result.
  image:
    src: /logo.svg
    alt: agent-os
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Where to start
      link: /guide/where-to-start
    - theme: alt
      text: What is agent-os?
      link: /guide/what-is-agent-os
    - theme: alt
      text: GitHub
      link: https://github.com/sockulags/agent-os

features:
  - title: One request
    details: Use /work in Claude Code or $work in Codex. A question gets an answer. A request to build includes any planning and verification it needs.
  - title: Review the result
    details: Consequential changes get independent review. Use the check command on a colleague’s branch or a pull request that has been open for a while.
  - title: Check it in your project
    details: Run create-verify-skill once to teach the agent how to exercise your app. Later runs use those steps and report what they could verify.
---

## Your first run

```text
/work Let support export filtered tickets. The CSV should open in Excel
and contain just the rows on screen.
```

The agent can inspect the existing filters, ask whether the export includes other pages,
then test the CSV with real inputs. You get the result and any gaps in the checks.

[Install Work](/guide/getting-started) or [compare the Work and Classic commands](/skills/).
