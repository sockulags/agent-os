import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'

export default withMermaid(defineConfig({
  title: 'agent-os',
  description: 'Start with one goal in Claude Code or Codex. Agent OS Work plans, verifies and reports the result.',
  base: '/agent-os/',
  lang: 'en-US',
  lastUpdated: true,
  cleanUrls: true,

  transformHead({ title, description }) {
    return [
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }]
    ]
  },

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/agent-os/logo.svg' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:url', content: 'https://sockulags.github.io/agent-os/' }],
    ['meta', { name: 'twitter:card', content: 'summary' }]
  ],

  themeConfig: {
    logo: '/logo.svg',

    nav: [
      { text: 'Guide', link: '/guide/what-is-agent-os', activeMatch: '/guide/' },
      { text: 'Skills', link: '/skills/', activeMatch: '/skills/' },
      { text: 'Evals', link: '/reference/evals' },
      { text: 'Reference', link: '/reference/plugin-manifests', activeMatch: '/reference/' },
      {
        text: 'v0.20.0',
        items: [
          { text: 'Changelog', link: '/changelog' },
          { text: 'Releases', link: 'https://github.com/sockulags/agent-os/releases' },
          { text: 'Commit history', link: 'https://github.com/sockulags/agent-os/commits/main' }
        ]
      }
    ],

    sidebar: {
      '/guide/': [
        {
          text: 'Introduction',
          items: [
            { text: 'What is agent-os?', link: '/guide/what-is-agent-os' },
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Where to start', link: '/guide/where-to-start' },
            { text: 'Glossary', link: '/guide/glossary' }
          ]
        },
        {
          text: 'Using agent-os',
          items: [
            { text: 'The work loop', link: '/guide/the-work-loop' },
            { text: 'Global policy', link: '/guide/global-policy' },
            { text: 'Project policy', link: '/guide/project-policy' },
            { text: 'Team setup', link: '/guide/team-setup' },
            { text: 'Troubleshooting', link: '/guide/troubleshooting' }
          ]
        }
      ],
      '/skills/': [
        {
          text: 'Skills',
          items: [
            { text: 'Overview', link: '/skills/' }
          ]
        },
        {
          text: 'Work (default)',
          items: [
            { text: 'work', link: '/skills/work' },
            { text: 'check', link: '/skills/check' },
            { text: 'create-verify-skill', link: '/skills/create-verify-skill' },
            { text: 'how', link: '/skills/how' },
            { text: 'why', link: '/skills/why' },
            { text: 'teach', link: '/skills/teach' },
            { text: 'recall', link: '/skills/recall' },
            { text: 'catch-up', link: '/skills/catch-up' },
            { text: 'personal-mode', link: '/skills/personal-mode' },
            { text: 'sharpen', link: '/skills/sharpen' },
            { text: 'reframe', link: '/skills/reframe' }
          ]
        },
        {
          text: 'Classic · agent-os-core',
          items: [
            { text: 'capture-intent', link: '/skills/capture-intent' },
            { text: 'plan-work', link: '/skills/plan-work' },
            { text: 'explain-work', link: '/skills/explain-work' },
            { text: 'scope-guard', link: '/skills/scope-guard' },
            { text: 'verify-before-done', link: '/skills/verify-before-done' },
            { text: 'plain-voice', link: '/skills/plain-voice' },
            { text: 'record-lesson', link: '/skills/record-lesson' },
            { text: 'list-skills', link: '/skills/list-skills' }
          ]
        },
        {
          text: 'Classic · agent-os-dev',
          items: [
            { text: 'design-work', link: '/skills/design-work' },
            { text: 'shape-work', link: '/skills/shape-work' },
            { text: 'deliver-work', link: '/skills/deliver-work' },
            { text: 'batch-work', link: '/skills/batch-work' },
            { text: 'dispatch-next', link: '/skills/dispatch-next' },
            { text: 'check-work', link: '/skills/check-work' },
            { text: 'simplify', link: '/skills/simplify' },
            { text: 'init-agent-os', link: '/skills/init-agent-os' },
            { text: 'diagnose-before-fix', link: '/skills/diagnose-before-fix' },
            { text: 'proportional-testing', link: '/skills/proportional-testing' },
            { text: 'quality-ratchet', link: '/skills/quality-ratchet' }
          ]
        }
      ],
      '/reference/': [
        {
          text: 'Reference',
          items: [
            { text: 'Plugin manifests', link: '/reference/plugin-manifests' },
            { text: 'Intent, spec, and plan files', link: '/reference/intents' },
            { text: 'Workflow file', link: '/reference/workflow-file' },
            { text: 'Guard hooks', link: '/reference/guards' },
            { text: 'Work records', link: '/reference/work-records' },
            { text: 'Batch manifests', link: '/reference/batches' },
            { text: 'Maps and decision tickets', link: '/reference/maps-and-tickets' },
            { text: 'Implementation issues', link: '/reference/implementation-issues' },
            { text: 'Prototype evidence', link: '/reference/prototypes' },
            { text: 'Proportional testing', link: '/reference/proportional-testing' },
            { text: 'Codex custom instructions', link: '/reference/codex-custom-instructions' },
            { text: 'Writing skills', link: '/reference/writing-skills' },
            { text: 'Evals', link: '/reference/evals' },
            { text: 'Release routine', link: '/reference/release' }
          ]
        }
      ]
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/sockulags/agent-os' }
    ],

    footer: {
      message: 'A personal framework, published in the open.',
      copyright: 'Copyright © 2026 Lucas Skog'
    },

    search: { provider: 'local' },

    editLink: {
      pattern: 'https://github.com/sockulags/agent-os/edit/main/docs-site/:path',
      text: 'Edit this page on GitHub'
    },

    lastUpdated: {
      text: 'Last updated',
      formatOptions: {
        dateStyle: 'medium',
        timeStyle: 'short',
        forceLocale: true
      }
    }
  },

  mermaid: {
    theme: 'neutral'
  }
}))
