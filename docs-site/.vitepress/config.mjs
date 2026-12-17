import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineConfig } from 'vitepress'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  IconHome, IconTerminal2, IconSwitchHorizontal, IconRoute, IconBooks, IconGitPullRequest,
  IconUsers, IconShieldCheck, IconHistory, IconFileCheck, IconSettings, IconWorld, IconVocabulary,
  IconLifebuoy, IconPuzzle, IconFlask, IconPencil, IconPackage, IconRocket, IconListCheck
} from '@tabler/icons-vue'

async function section(text, entries) {
  const items = await Promise.all(entries.map(async ([title, link, icon]) => {
    const svg = await renderToString(h(icon, { size: 17, stroke: 1.7, 'aria-hidden': true }))
    return { text: svg + title, link }
  }))
  return { text, items }
}

export default defineConfig({
  title: 'Agent OS',
  description: 'Use Work in Claude Code and Codex. Give a goal, agree on a check and inspect the evidence.',
  base: '/agent-os/',
  lang: 'en-US',
  cleanUrls: true,
  // Keep published bookmarks working without adding retired commands to search or navigation.
  async buildEnd({ outDir, site }) {
    const retired = {
      skills: ['batch-work', 'capture-intent', 'check-work', 'deliver-work', 'design-work',
        'diagnose-before-fix', 'dispatch-next', 'explain-work', 'init-agent-os', 'list-skills',
        'plain-voice', 'plan-work', 'proportional-testing', 'quality-ratchet', 'record-lesson',
        'scope-guard', 'shape-work', 'simplify', 'verify-before-done'],
      reference: ['batches', 'codex-custom-instructions', 'implementation-issues', 'intents',
        'maps-and-tickets', 'prototypes', 'workflow-file']
    }
    const url = site.base + 'guide/migration'
    const redirect = `<!doctype html><html lang="en"><meta charset="utf-8">
<link rel="icon" href="${site.base}logo.svg"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${url}">
<title>Moving to Work</title><a href="${url}">This page moved. See the migration guide.</a></html>`
    for (const [section, pages] of Object.entries(retired)) {
      for (const name of pages) await writeFile(join(outDir, section, name + '.html'), redirect, { flag: 'wx' })
    }
  },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/agent-os/logo.svg' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { name: 'twitter:card', content: 'summary' }]
  ],
  themeConfig: {
    logo: '/logo.svg',
    search: { provider: 'local' },
    nav: [{ text: 'v0.21.0', link: '/changelog' }],
    socialLinks: [{ icon: 'github', link: 'https://github.com/sockulags/agent-os' }],
    outline: { level: [2, 3], label: 'On this page' },
    sidebar: [
      await section('Documentation', [
        ['Overview', '/', IconHome],
        ['Getting started', '/guide/getting-started', IconTerminal2],
        ['Moving to Work', '/guide/migration', IconSwitchHorizontal],
        ['Choosing a command', '/guide/where-to-start', IconBooks]
      ]),
      await section('How Work runs', [
        ['The work loop', '/guide/the-work-loop', IconRoute],
        ['Delegation', '/guide/delegation', IconUsers],
        ['Independent review', '/guide/review', IconGitPullRequest],
        ['Verification', '/reference/proportional-testing', IconListCheck],
        ['Evidence and storage', '/reference/work-records', IconFileCheck]
      ]),
      await section('Your project', [
        ['Team setup', '/guide/team-setup', IconUsers],
        ['Project policy', '/guide/project-policy', IconSettings],
        ['Global policy', '/guide/global-policy', IconWorld],
        ['Guard hooks', '/reference/guards', IconShieldCheck],
        ['Troubleshooting', '/guide/troubleshooting', IconLifebuoy]
      ]),
      await section('Reference', [
        ['All skills', '/skills/', IconPuzzle],
        ['Concepts', '/guide/what-is-agent-os', IconBooks],
        ['Glossary', '/guide/glossary', IconVocabulary],
        ['Plugin manifests', '/reference/plugin-manifests', IconPackage],
        ['Writing skills', '/reference/writing-skills', IconPencil],
        ['Evaluations', '/reference/evals', IconFlask],
        ['Releases', '/reference/release', IconRocket],
        ['Changelog', '/changelog', IconHistory]
      ])
    ]
  }
})
