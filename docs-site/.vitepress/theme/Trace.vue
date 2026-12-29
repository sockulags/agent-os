<script setup>
import { computed, ref } from 'vue'
import { IconPlus, IconFileText } from '@tabler/icons-vue'
import { examples } from './examples.mjs'
import { icons } from './icons.mjs'

const props = defineProps({ example: String })
const chosen = ref(props.example || 'fix')
const item = computed(() => examples[chosen.value])
</script>

<template>
  <section class="trace" aria-label="Example of a request moving through the skills">
    <div v-if="!example" class="tabs" role="group" aria-label="Choose an example">
      <button v-for="(entry, key) in examples" :key="key" type="button" :aria-pressed="chosen === key" @click="chosen = key">{{ entry.tab }}</button>
    </div>
    <div :key="chosen" class="run" aria-live="polite">
      <p class="ask">{{ item.ask }}</p>
      <ol>
        <li v-for="([name, text], i) in item.steps" :key="i" :style="{ '--i': i }">
          <span class="dot"><component :is="icons[name]" :size="19" stroke="1.8" aria-hidden="true" /></span>
          <div><code>{{ name }}</code><p>{{ text }}</p></div>
        </li>
      </ol>
      <div class="end">
        <p class="result">{{ item.result }}</p>
        <div v-if="item.file" class="note">
          <span><IconFileText :size="15" aria-hidden="true" /> {{ item.file }}</span>
          <p><IconPlus :size="14" stroke="2.4" aria-label="Added line" /> {{ item.line }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.trace {
  --on: #f3fbf9; --dim: #b4d3cd; --edge: #ffffff24; --lit: #6fe3cf;
  position: relative; color: var(--on); border-radius: 22px; padding: 14px 14px 20px;
  background: radial-gradient(34rem 22rem at 100% 0, #4b3fa866, transparent 70%), linear-gradient(160deg, #0d4a46, #08302f 75%);
  box-shadow: 0 30px 60px -30px #06282799, inset 0 0 0 1px #ffffff14;
}
.tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px; border-radius: 12px; background: #0003 }
.tabs button { min-height: 40px; border-radius: 9px; font-size: 14px; line-height: 1.2; font-weight: 500; color: var(--dim); padding: 4px 6px; transition: background-color .15s, color .15s }
.tabs button:hover { color: var(--on) }
.tabs button[aria-pressed=true] { background: var(--on); color: #0a3936 }
.trace :focus-visible { outline: 2px solid var(--lit); outline-offset: 2px }
.run { padding: 22px 14px 0 }
.ask { margin: 0 0 22px; font-size: 22px; line-height: 1.3; font-weight: 520; letter-spacing: -.01em; color: var(--on); text-wrap: balance }
ol { list-style: none; margin: 0; padding: 0 }
li, li + li { margin: 0 }
li { position: relative; display: grid; grid-template-columns: 40px 1fr; gap: 14px; padding-bottom: 18px }
li::before { content: ''; position: absolute; left: 19px; top: 40px; bottom: 0; width: 2px; background: var(--lit); opacity: .55; transform-origin: top; animation: draw .35s calc(var(--i) * .16s + .1s) both }
.dot { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: #ffffff12; box-shadow: inset 0 0 0 1px var(--edge); color: var(--lit) }
li code { font: 600 14.5px/1.4 var(--vp-font-family-mono); color: var(--lit); background: none; padding: 0 }
li p { margin: 2px 0 0; font-size: 15.5px; line-height: 1.45; color: var(--on) }
.end { position: relative; padding: 2px 0 0 54px }
.end::before { content: ''; position: absolute; left: 13px; top: 5px; width: 14px; height: 14px; rotate: 45deg; border-radius: 3px; background: var(--lit) }
.result { margin: 0; font-size: 16.5px; line-height: 1.45; font-weight: 550; color: var(--on) }
.note { margin-top: 14px; border-radius: 11px; overflow: hidden; background: #03201f; box-shadow: inset 0 0 0 1px var(--edge); font: 13px/1.55 var(--vp-font-family-mono) }
.note span { display: flex; align-items: center; gap: 7px; padding: 7px 12px; color: var(--dim); border-bottom: 1px solid var(--edge) }
.note p { display: grid; grid-template-columns: 14px 1fr; gap: 9px; margin: 0; padding: 9px 12px; background: #6fe3cf1c; color: #d8fff6; line-height: 1.55 }
.note svg { margin-top: 3px; flex: none }
.note span svg { margin: 0 }
@keyframes draw { from { transform: scaleY(0) } }
@media (prefers-reduced-motion: reduce) { li::before { animation: none } }
@media (max-width: 600px) {
  .trace { border-radius: 18px; padding: 10px 10px 16px }
  .tabs { grid-template-columns: 1fr 1fr }
  .run { padding: 20px 8px 0 }
  .ask { font-size: 20px }
  .end { padding-left: 0; padding-top: 28px }
}
</style>
