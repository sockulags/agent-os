import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineConfig } from 'vitepress'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  IconHome, IconTerminal2, IconRoute, IconPuzzle, IconShieldHalf, IconFileCheck, IconHistoryToggle, IconUsers,
  IconSwitchHorizontal, IconAdjustments, IconPencil, IconRocket, IconHistory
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
  description: 'Short skills for Claude Code, Codex and Antigravity that plan, build and look after existing code.',
  base: '/agent-os/',
  lang: 'en-US',
  cleanUrls: true,
  // Keep published bookmarks working without adding retired commands to search or navigation.
  async buildEnd({ outDir, site }) {
    const retired = {
      skills: ['batch-work', 'capture-intent', 'check-work', 'deliver-work', 'design-work',
        'diagnose-before-fix', 'dispatch-next', 'explain-work', 'init-agent-os', 'list-skills',
        'plain-voice', 'plan-work', 'proportional-testing', 'quality-ratchet', 'record-lesson',
        'scope-guard', 'shape-work', 'simplify', 'verify-before-done', 'catch-up', 'check',
        'create-verify-skill', 'how', 'personal-mode', 'recall', 'reframe', 'sharpen', 'teach', 'why', 'work'],
      guide: ['delegation', 'global-policy', 'glossary', 'project-policy', 'review', 'team-setup',
        'the-work-loop', 'troubleshooting', 'what-is-agent-os', 'where-to-start'],
      reference: ['batches', 'codex-custom-instructions', 'implementation-issues', 'intents',
        'maps-and-tickets', 'prototypes', 'workflow-file', 'evals', 'guards', 'plugin-manifests',
        'proportional-testing', 'work-records']
    }
    const url = site.base + 'guide/migration'
    const redirect = `<!doctype html><html lang="en"><meta charset="utf-8">
<link rel="icon" href="${site.base}logo.svg"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${url}">
<title>Moving to the new skills</title><a href="${url}">This page moved. See the migration guide.</a></html>`
    for (const [section, pages] of Object.entries(retired)) {
      await mkdir(join(outDir, section), { recursive: true })
      for (const name of pages) await writeFile(join(outDir, section, name + '.html'), redirect, { flag: 'wx' })
    }
  },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/agent-os/logo.svg' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:image', content: 'https://sockulags.github.io/agent-os/og.jpg' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }]
  ],
  themeConfig: {
    logo: '/logo.svg',
    search: { provider: 'local' },
    nav: [
      { text: 'Guide', link: '/guide/getting-started', activeMatch: '/guide/' },
      { text: 'Skills', link: '/skills' },
      { text: 'v0.22.0', link: '/changelog' }
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/sockulags/agent-os' }],
    outline: { level: [2, 3], label: 'On this page' },
    sidebar: [
      await section('Start', [
        ['Overview', '/', IconHome],
        ['Getting started', '/guide/getting-started', IconTerminal2],
        ['How it works', '/guide/how-it-works', IconRoute],
        ['Skills', '/skills', IconPuzzle]
      ]),
      await section('Your codebase', [
        ['Working in old code', '/guide/old-code', IconShieldHalf],
        ['What your repository keeps', '/guide/project-notes', IconFileCheck],
        ['Finding recurring bugs', '/guide/recurring-bugs', IconHistoryToggle],
        ['Sharing with your team', '/guide/team', IconUsers]
      ]),
      await section('Reference', [
        ['Moving from Work, Core or Dev', '/guide/migration', IconSwitchHorizontal],
        ['Installer', '/reference/installer', IconAdjustments],
        ['Writing skills', '/reference/writing-skills', IconPencil],
        ['Releases', '/reference/release', IconRocket],
        ['Changelog', '/changelog', IconHistory]
      ])
    ]
  }
})
