---
description: Validate, publish and verify an Agent OS release.
---

# Releases

This page is for maintainers. A release is finished when the source, npm, GitHub and this site all show the same version.

## 1. Check the change

```sh
npm run validate
node scripts/test-validate-agent-os.mjs
npm test
npm --prefix docs-site run build
git diff --check
```

## 2. Set the version

Use the same version in every place.

- Both manifests under `plugins/agent-os`
- `package.json`
- The navigation in `docs-site/.vitepress/config.mjs`
- A new heading in the [changelog](/changelog)

## 3. Merge

Push an `agent/<description>` branch with the configured Git identity and no AI attribution. Merge the pull request to `main` when the checks pass on its exact head. Never release from a dirty worktree or an unmerged branch.

## 4. Try the package

```sh
npm pack --dry-run --json
node scripts/smoke-packed-install.mjs
```

The second command installs and updates the packed files in isolated Claude, Codex and Antigravity homes, and proves that unrelated skills stay. When the marketplace files changed, try `--method plugin` separately.

## 5. Publish

Tag the merged release commit. Then create a GitHub Release that is neither a draft nor a prerelease, and mark the newest stable version `Latest`.

The release starts `.github/workflows/publish.yml`, which publishes to npm through Trusted Publishing with short-lived credentials. Never store a long-lived npm token in GitHub.

::: details Settings this depends on
npm must trust the repository `sockulags/agent-os`, the workflow `publish.yml`, the environment `npm` and the `npm publish` action. The GitHub environment with the same name is where a publication is approved.
:::

## 6. Verify what is public

```sh
node scripts/verify-release.mjs <version>
```

The workflow runs this and retries while npm catches up. It compares the package with the tag, checks GitHub and this site, and installs the public package in an isolated prefix. The Validate and Docs runs on `main` must pass as well.

## This site

The site is built with [VitePress](https://vitepress.dev) from `docs-site/`.

```sh
npm --prefix docs-site install
npm --prefix docs-site run dev
```

A push to `main` that touches `docs-site/**` publishes it. The base path `/agent-os/` must match the repository name. The picture in the README and in link previews is a 1200 × 630 screenshot of `docs-site/social-card.html`.
