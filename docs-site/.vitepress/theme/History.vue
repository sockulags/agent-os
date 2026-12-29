<script setup>
// Real commits from this repository. Days are counted from the first one.
const commits = [
  { sha: 'ef60174', day: 0, text: 'Record complete release verification policy', kind: 'The change' },
  { sha: 'db30324', day: 25, text: 'Fix public release verification on npm 11', kind: 'First fix' },
  { sha: '8488369', day: 35, text: 'Fix npm 11 release verification', kind: 'Fixed again' }
]
</script>

<template>
  <figure class="history">
    <ol>
      <li v-for="(c, i) in commits" :key="c.sha" :class="{ again: i === 2 }" :style="{ '--at': c.day / 35 }">
        <b>{{ c.kind }}</b>
        <a :href="'https://github.com/sockulags/agent-os/commit/' + c.sha">{{ c.text }}</a>
        <span>{{ i ? 'Day ' + c.day : 'Day 0' }}</span>
      </li>
    </ol>
    <figcaption>Three commits from the Agent OS repository. Both fixes changed the same release script.</figcaption>
  </figure>
</template>

<style scoped>
.history { margin: 28px 0 32px; padding: 24px 24px 18px; border-radius: 16px; background: var(--glass); box-shadow: inset 0 0 0 1px var(--ring) }
ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 25fr 10fr 13fr; position: relative }
ol::before { content: ''; position: absolute; top: 8px; left: 8px; right: 26%; height: 2px; background: linear-gradient(90deg, var(--line), var(--accent) 70%, var(--again)) }
li, li + li { margin: 0 }
li { position: relative; padding: 30px 14px 0 0; display: flex; flex-direction: column; gap: 3px; font-size: 14.5px; line-height: 1.4 }
li::before { content: ''; position: absolute; left: 2px; top: 2px; width: 14px; height: 14px; rotate: 45deg; border-radius: 3px; background: var(--accent) }
li:first-child::before { background: var(--vp-c-text-2) }
li.again::before { background: var(--again) }
li b { font-size: 16px; font-weight: 570; color: var(--vp-c-text-1) }
li.again b { color: var(--again) }
li a { color: var(--vp-c-text-1); text-decoration-color: var(--ring); font-weight: 420 }
li span { color: var(--vp-c-text-2); font-variant-numeric: tabular-nums }
figcaption { margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--ring); font-size: 14px; color: var(--vp-c-text-2) }
@media (max-width: 760px) {
  ol { display: block }
  ol::before { left: 8px; right: auto; top: 10px; bottom: 60px; width: 2px; height: auto; background: var(--line) }
  li { padding: 0 0 18px 32px }
  li:last-child { padding-bottom: 0 }
}
</style>
