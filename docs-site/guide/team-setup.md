# Team setup

Prepare a project once so a teammate can ask for a result without knowing its build system.

## Maintainer checklist

1. [Install Work](/guide/getting-started) and enable the host hooks. Avoid duplicate user and project copies.
2. Run [create-verify-skill](/skills/create-verify-skill) on a representative action. Repeat the recipe in a clean checkout and commit `.agent-os/verify/verify.md` without credentials.
3. Put shared boundaries and release authority in the [project policy](/guide/project-policy). Set up [optional guards](/reference/guards) for sensitive files. Keep required checks in CI.
4. Ask a teammate to run a low-risk task in a new session. Check the observed outcome, review status and [local evidence](/reference/work-records) together.

## Share a working agreement

Record host versions, required services, where to get safe fixtures, who owns migrations and which actions need approval. Give each parallel writer a separate worktree. Keep durable decisions in the repository or the team’s issue tracker. A local evidence folder may eventually be cleaned up.

## Upgrading a team

Compare `npx @sockulags/agent-os@latest doctor` across machines. For reproducible rollout, replace `latest` with a tested version. If anyone still has Core or Dev, follow [Moving to Work](/guide/migration) on that host. Review old command names in onboarding material before changing the team default.
