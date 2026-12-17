<script setup>
import { computed, ref, watch } from 'vue'
import { IconArrowLeft, IconArrowRight, IconCopy, IconCheck } from '@tabler/icons-vue'
import { flows } from './flows.mjs'

const props = defineProps({ example: String })
const choices = ['feature', 'bug', 'review']
const chosen = ref('feature')
const flow = computed(() => flows[props.example || chosen.value])
const step = ref(0)
const selection = computed(() => flow.value.steps[step.value])
const host = ref('/work')
const command = computed(() => host.value + ' ' + flow.value.prompt)
const copied = ref('')
watch(flow, () => { step.value = 0 })
watch(command, () => { copied.value = '' })

async function copy() {
  try {
    await navigator.clipboard.writeText(command.value)
    copied.value = 'Copied'
  } catch {
    copied.value = 'Select the prompt to copy it'
  }
}

// Coordinates follow the reading direction. On narrow screens the same graph
// runs top to bottom. Curves meet the centre of each node edge.
const layouts = {
  split: [[0,0],[1,0],[2,-1],[2,1],[3,0],[4,0]],
  fork: [[0,0],[1,0],[2,0],[3,-1],[3,1]],
  loop: [[0,0],[1,0],[2,0],[3,0],[4,0]]
}

const nodes = computed(() => {
  const shape = flow.value.shape
  const gap = shape === 'fork' ? 26 : 21
  return layouts[shape].map(([col, row], i) => ({
    x: 50 + (col - (shape === 'fork' ? 1.5 : 2)) * gap,
    y: (shape === 'loop' ? 38 : 50) + row * 25,
    column: col + 1,
    row,
    label: flow.value.steps[i][0],
    icon: flow.value.steps[i][1]
  }))
})

const lines = computed(() => nodes.value.flatMap((from, i) =>
  nodes.value.flatMap((to, j) => {
    if (to.column !== from.column + 1) return []
    const x = from.x * 10
    const y = from.y * 2.4
    const end = to.x * 10
    const target = to.y * 2.4
    const mid = (x + end) / 2
    return [{
      d: 'M' + x + ' ' + y + ' H' + (mid - 34) + ' C' + (mid + 16) + ' ' + y + ' ' + (mid - 16) + ' ' + target + ' ' + (mid + 34) + ' ' + target + ' H' + end,
      arrow: y === target ? ' M' + (mid - 4) + ' ' + (y - 4) + ' l5 4 -5 4' : '',
      active: i === step.value || j === step.value
    }]
  })
))
</script>

<template>
  <section class="workflow" :aria-label="flow.name + ' walkthrough'">
    <div class="flow-toolbar">
      <div v-if="!example" class="examples" role="group" aria-label="Example">
        <button v-for="name in choices" :key="name" :aria-pressed="chosen === name"
                @click="chosen = name">{{ flows[name].name }}</button>
      </div>
      <span v-else class="flow-title">{{ flow.name }} example</span>
      <select v-model="host" aria-label="Choose your host">
        <option value="/work">Claude Code</option>
        <option value="$work">Codex</option>
        <option value="/agent-os-work:work">Claude plugin</option>
      </select>
    </div>
    <div class="prompt">
      <span><strong>{{ host }}</strong> {{ flow.prompt }}</span>
      <button class="tool" aria-label="Copy prompt" title="Copy prompt" @click="copy">
        <IconCheck v-if="copied === 'Copied'" :size="17" />
        <IconCopy v-else :size="17" />
      </button>
      <span class="copy-status" role="status">{{ copied }}</span>
    </div>
    <div class="graph" :class="flow.shape">
      <svg class="edges" viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden="true">
        <path v-for="line in lines" :key="line.d" :d="line.d + line.arrow" :class="{ trace: line.active }" />
        <path v-if="flow.shape === 'loop'" class="retry" d="M710 90 V162 Q710 186 686 186 H314 Q290 186 290 162 V90"/>
      </svg>
      <span v-if="flow.shape === 'loop'" class="retry-label">↶ &nbsp;If the check fails</span>
      <button v-for="(node, i) in nodes" :key="node.label" class="node"
              :style="{ left: node.x + '%', top: node.y + '%', gridRow: node.column, gridColumn: node.row === 0 ? '1 / -1' : node.row === 1 ? 2 : 1 }"
              :aria-pressed="step === i" @click="step = i">
        <component :is="node.icon" :size="22" stroke="1.7" aria-hidden="true" />
        {{ node.label }}
      </button>
    </div>
    <div class="inspection">
      <div class="step-controls">
        <span>{{ String(step + 1).padStart(2, '0') }} / {{ String(nodes.length).padStart(2, '0') }}</span>
        <button class="tool" aria-label="Previous step" :disabled="step === 0" @click="step--"><IconArrowLeft :size="17" /></button>
        <button class="tool" aria-label="Next step" :disabled="step === nodes.length - 1" @click="step++"><IconArrowRight :size="17" /></button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <b>{{ selection[2] }}</b>
        <p>{{ selection[3] }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.workflow {
  container-type: inline-size;
  margin: 24px 0 30px;
  background: var(--glass);
  border: 1px solid var(--ring);
  border-radius: 16px;
  box-shadow: 0 2px 6px #00000005;
  overflow: hidden;
  font-size: 15px;
}
.flow-toolbar, .prompt, .examples, .tool, .step-controls {
  display: flex;
  align-items: center;
}
.flow-toolbar { justify-content: space-between; padding: 16px 21px 14px; gap: 12px; flex-wrap: wrap }
.examples { border-radius: 9px; background: var(--vp-c-default-soft); padding: 3px; gap: 2px }
.examples button, select, .step-controls { font-size: 14px; color: var(--vp-c-text-2) }
.examples button { border-radius: 7px; padding: 3px 14px; font-weight: 500 }
.examples button[aria-pressed=true] {
  background: var(--paper); color: var(--vp-c-text-1);
  box-shadow: 0 1px 3px #0001, 0 0 0 1px var(--ring);
}
.flow-title { font-weight: 550 }
select { appearance: auto; cursor: pointer; border-radius: 5px; background: transparent }
option { background: var(--paper) }
.prompt {
  margin: 0 21px; padding: 9px 10px 9px 14px; gap: 10px;
  background: var(--vp-c-default-soft); border-radius: 9px; position: relative;
  justify-content: space-between; line-height: 1.5;
}
.prompt strong { font: 600 14px var(--vp-font-family-mono); color: var(--accent); margin-right: 5px }
.copy-status:empty { display: none }
.copy-status:not(:empty) { position: absolute; top: 100%; right: 0; font-size: 13px; z-index: 1; background: var(--paper); padding: 1px 9px; border-radius: 6px }
.tool { border-radius: 7px; justify-content: center; width: 30px; height: 30px; flex-shrink: 0 }
.tool:hover:not(:disabled), .examples button:hover { color: var(--accent); background: var(--tint) }
.tool:disabled { opacity: .35; cursor: default }
.graph { position: relative; margin: 2px 3%; height: 240px }
.edges { width: 100%; height: 100%; fill: none; stroke: var(--line); stroke-width: 1.4 }
.edges path { vector-effect: non-scaling-stroke }
.edges .trace { stroke: var(--accent) }
.edges .retry { stroke-dasharray: 4 4 }
.retry-label {
  position: absolute; left: 50%; top: 77.5%; transform: translate(-50%,-50%); border-radius: 8px;
  font-size: 13px; color: var(--vp-c-text-2); background: var(--paper); padding: 0 10px;
}
.node {
  position: absolute; transform: translate(-50%, -50%);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-size: clamp(13px, 1.7cqw, 15px); line-height: 1.15; font-weight: 500; gap: 9px;
  background: var(--paper); border: 1px solid var(--line); border-radius: 11px;
  width: 15%; height: 84px; padding: 3px 5px;
  transition: border-color .15s, background-color .15s;
}
.node svg { color: var(--vp-c-text-2) }
.fork .node { width: 19% }
.node:hover { border-color: var(--accent) }
.node[aria-pressed=true] {
  color: var(--accent); border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, var(--paper));
}
.node[aria-pressed=true] svg { color: inherit }
.inspection { border-top: 1px solid var(--ring); padding: 20px 24px 22px; background: var(--wash); min-height: 142px }
.inspection b { font-size: 18px; font-weight: 550; line-height: 30px }
.inspection p { color: var(--vp-c-text-2); margin: 7px 0 0; line-height: 1.55; max-width: 78ch }
.step-controls { gap: 6px; float: right; margin-left: 10px; font-variant-numeric: tabular-nums }
.step-controls span { margin-right: 5px; font-size: 13px }
.step-controls .tool { background: var(--paper); border: 1px solid var(--ring) }
.workflow :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
@container (max-width: 610px) {
  .flow-toolbar { padding: 12px 12px 10px }
  .examples button { padding: 4px 10px }
  .prompt { margin: 0 12px; font-size: 14px }
  .graph { display: grid; height: auto; grid-template-columns: repeat(2, 1fr); gap: 17px 12px; margin: 20px 14px }
  .edges { display: none }
  .node, .fork .node {
    position: relative; left: auto !important; top: auto !important; width: 100%; transform: none;
    height: auto; min-height: 44px; flex-direction: row; font-size: 14px; gap: 6px;
  }
  .node svg { width: 18px; flex-shrink: 0 }
  .node:not(:first-of-type)::before, .split .node:nth-of-type(3)::after, .split .node:nth-of-type(4)::after {
    content: ''; position: absolute; width: 1px; background: var(--line); height: 17px; bottom: calc(100% + 1px); left: 50%;
  }
  .split .node:nth-of-type(5)::before { display: none }
  .split .node:nth-of-type(3)::after, .split .node:nth-of-type(4)::after { top: calc(100% + 1px) }
  .retry-label { position: static; transform: none; grid-row: 6; grid-column: 1 / -1; text-align: center; background: transparent }
  .inspection { padding: 14px 16px 18px }
  .step-controls { float: none; margin: 0 0 6px; justify-content: end }
  .step-controls span { margin-right: auto }
  .tool { height: 34px; width: 34px }
}
</style>
