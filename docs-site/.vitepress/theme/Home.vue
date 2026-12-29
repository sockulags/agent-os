<script setup>
import { withBase } from 'vitepress'
import { IconArrowRight } from '@tabler/icons-vue'
import skills from './skills.json'
import { icons } from './icons.mjs'
import Trace from './Trace.vue'
import Install from './Install.vue'

const plain = text => text.replaceAll('`', '')
const notes = [
  { file: '.agent-os/verify/verify.md', title: 'How to run it', lines: ['npm run dev, then open localhost:3000', 'Log in as demo@example.com', 'Export the open tickets', 'Good: the file has the rows on screen'] },
  { file: '.agent-os/traps.md', title: 'What breaks without warning', lines: ['src/export.ts: finance reads columns by position. Add new ones last.', 'orders.status: the nightly job still expects "C" for closed.'] }
]
</script>

<template>
  <div class="home">
    <header class="hero">
      <div class="pitch">
        <h1>Say what you want. The right skill follows.</h1>
        <p class="lead">Agent OS is seven short skills for Claude Code, Codex and Antigravity. They plan, build with proof and take care of the old code nobody dares to touch.</p>
        <Install />
        <a class="more" :href="withBase('/guide/getting-started')">Get started <IconArrowRight :size="18" aria-hidden="true" /></a>
      </div>
      <div class="frame">
        <Trace />
      </div>
    </header>

    <section class="index">
      <h2>Seven skills, no commands to learn</h2>
      <p>Write as you normally do. Each skill is named after the task, so the agent can find it in every host.</p>
      <ul>
        <li v-for="skill in skills" :key="skill.name">
          <a :href="withBase('/skills#' + skill.name)">
            <component :is="icons[skill.name]" :size="24" stroke="1.6" aria-hidden="true" />
            <span class="name">{{ skill.name }}</span>
            <span class="what">{{ plain(skill.summary) }}</span>
            <span class="say">{{ skill.ask }}</span>
          </a>
        </li>
      </ul>
    </section>

    <section class="memory">
      <div>
        <h2>Your repository remembers, so you don’t have to</h2>
        <p>The skills stay short because the knowledge lives in your project. When the agent has to discover something the hard way, it writes one line for the next person. When a line turns out to be wrong, it corrects it. Most days it changes nothing.</p>
        <a class="more" :href="withBase('/guide/project-notes')">See what is kept <IconArrowRight :size="18" aria-hidden="true" /></a>
      </div>
      <div class="files">
        <article v-for="note in notes" :key="note.file">
          <header>{{ note.file }}</header>
          <h3>{{ note.title }}</h3>
          <ul><li v-for="line in note.lines" :key="line">{{ line }}</li></ul>
        </article>
        <small>Example content</small>
      </div>
    </section>

    <section class="old">
      <h2>Old code gets the benefit of the doubt</h2>
      <ol>
        <li><h3>Ask why it is there</h3><p>Odd code may have a reason. The agent checks the history and the data before it calls something a mistake.</p></li>
        <li><h3>Find who depends on it</h3><p>Reports, scheduled jobs and other systems rarely show up in a search for the name.</p></li>
        <li><h3>Leave it a little better</h3><p>A test, a clearer name or a written reason. Larger rebuilding is suggested, never started.</p></li>
      </ol>
      <a class="more" :href="withBase('/guide/old-code')">How old code is handled <IconArrowRight :size="18" aria-hidden="true" /></a>
    </section>

    <footer>
      <p><strong>No hooks. No logs. Nothing running in the background.</strong> Rules that must never be broken belong in your CI.</p>
      <nav aria-label="More">
        <a :href="withBase('/guide/migration')">Moving from Work, Core or Dev</a>
        <a :href="withBase('/changelog')">Changelog</a>
        <a href="https://github.com/sockulags/agent-os">GitHub</a>
      </nav>
    </footer>
  </div>
</template>

<style scoped>
.home { --gut: max(5vw, 20px); font-size: 17px; line-height: 1.6; color: var(--vp-c-text-1) }
.home > * { padding-inline: max(var(--gut), calc((100% - 1200px) / 2)) }
h1, h2, h3, p { margin: 0 }
h1 { font-size: clamp(33px, 4.7vw, 62px); line-height: 1.03; letter-spacing: -.035em; font-weight: 600; text-wrap: balance }
h2 { font-size: clamp(28px, 3.1vw, 42px); line-height: 1.1; letter-spacing: -.028em; font-weight: 580; text-wrap: balance }
.lead { margin: 22px 0 28px; font-size: 19px; line-height: 1.55; color: var(--vp-c-text-2); max-width: 52ch }
.more { display: inline-flex; align-items: center; gap: 7px; min-height: 44px; font-weight: 550; color: var(--accent) }
.more svg { transition: translate .15s }
.more:hover svg { translate: 4px }
.home a:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 6px }

.hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.02fr); gap: clamp(48px, 6vw, 92px); align-items: center; padding-block: clamp(40px, 6vw, 84px) clamp(56px, 7vw, 100px) }
.frame { position: relative }
/* The brackets come from the logo and hold the request. */
.frame::before, .frame::after { content: ''; position: absolute; top: -22px; bottom: -22px; width: 58px; border: 7px solid; pointer-events: none }
.frame::before { left: -22px; border-right: 0; border-radius: 36px 0 0 36px; border-color: #6c4df6 #6c4df6 #3f82cc }
.frame::after { right: -22px; border-left: 0; border-radius: 0 36px 36px 0; border-color: #3f82cc #12b5a0 #12b5a0 }

.index { padding-block: clamp(48px, 6vw, 88px); background: var(--wash); border-block: 1px solid var(--ring) }
.index > p { margin-top: 12px; color: var(--vp-c-text-2); max-width: 60ch }
.index ul { list-style: none; margin: 34px 0 0; padding: 0; border-top: 1px solid var(--ring) }
.index li a { display: grid; grid-template-columns: 24px minmax(0, 15rem) minmax(0, 1fr) minmax(0, 1fr); gap: 20px; align-items: center; padding: 17px 10px; border-bottom: 1px solid var(--ring); color: inherit; transition: background-color .15s }
.index li a:hover { background: var(--tint) }
.index svg { color: var(--accent) }
.name { font: 600 16px/1.4 var(--vp-font-family-mono); letter-spacing: -.02em }
.what { line-height: 1.45 }
.say { color: var(--vp-c-text-2); line-height: 1.45 }
.say::before { content: '“' } .say::after { content: '”' }

.memory { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1fr); gap: clamp(36px, 6vw, 88px); align-items: center; padding-block: clamp(56px, 8vw, 116px) }
.memory p { margin: 18px 0 14px; color: var(--vp-c-text-2); max-width: 54ch }
.files { display: grid; gap: 16px }
.files article { border-radius: 16px; overflow: hidden; background: var(--paper); box-shadow: 0 0 0 1px var(--ring), 0 24px 44px -34px #0b3f3caa }
.files article:nth-child(2) { margin-left: clamp(0px, 4vw, 48px) }
.files article:nth-child(1) { margin-right: clamp(0px, 4vw, 48px) }
.files header { padding: 9px 18px; font: 13.5px/1.5 var(--vp-font-family-mono); color: var(--vp-c-text-2); background: var(--vp-c-default-soft) }
.files h3 { padding: 15px 18px 5px; font-size: 18px; font-weight: 570 }
.files ul { list-style: none; margin: 0; padding: 0 18px 17px; font-size: 15.5px; line-height: 1.5 }
.files li { position: relative; padding: 4px 0 4px 18px }
.files li::before { content: ''; position: absolute; left: 1px; top: 12px; width: 7px; height: 7px; rotate: 45deg; border-radius: 1.5px; background: var(--accent) }
.files small { font-size: 13.5px; color: var(--vp-c-text-2) }

.old { padding-block: clamp(48px, 6vw, 84px); color: #f3fbf9; background: linear-gradient(120deg, #0d4a46, #08302f 70%) }
.old ol { list-style: none; margin: 36px 0 26px; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(24px, 4vw, 56px) }
.old li { padding-top: 20px; border-top: 2px solid #6fe3cf }
.old h3 { font-size: 21px; line-height: 1.25; font-weight: 570 }
.old p { margin-top: 9px; color: #b9d6d1 }
.old .more { color: #6fe3cf }

footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 22px 60px; padding-block: 44px 56px; color: var(--vp-c-text-2); font-size: 16px }
footer p { max-width: 56ch }
footer strong { color: var(--vp-c-text-1); font-weight: 570 }
footer nav { display: flex; flex-wrap: wrap; gap: 0 24px }
footer nav a { display: inline-flex; align-items: center; min-height: 32px; color: var(--vp-c-text-1) }
footer nav a:hover { color: var(--accent) }

@media (max-width: 1040px) {
  .hero, .memory { grid-template-columns: minmax(0, 1fr) }
  .hero { gap: 62px }
  .frame { max-width: 640px }
  .index li a { grid-template-columns: 24px minmax(0, 1fr); gap: 3px 16px; padding: 15px 4px }
  .index li a svg { grid-row: 1 / 4; align-self: start; margin-top: 1px }
  .what, .say { grid-column: 2 }
}
@media (max-width: 700px) {
  .lead { font-size: 17.5px }
  .old ol { grid-template-columns: minmax(0, 1fr) }
  .frame { margin-inline: 2px }
  .frame::before, .frame::after { top: -13px; bottom: -13px; width: 34px; border-width: 5px }
  .frame::before { left: -13px; border-radius: 27px 0 0 27px }
  .frame::after { right: -13px; border-radius: 0 27px 27px 0 }
}
</style>
