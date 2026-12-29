<script setup>
import { computed, ref } from 'vue'
import { IconCopy, IconCheck } from '@tabler/icons-vue'

const hosts = { claude: 'Claude Code', codex: 'Codex', antigravity: 'Antigravity', all: 'All three' }
const host = ref('all')
const parts = computed(() => ['npx', '@sockulags/agent-os@latest', 'install', `--platform ${host.value}`, '--yes'])
const command = computed(() => parts.value.join(' '))
const status = ref('')

function choose(key) { host.value = key; status.value = '' }
async function copy() {
  try {
    await navigator.clipboard.writeText(command.value)
    status.value = 'Copied'
  } catch {
    status.value = 'Select the text to copy it'
  }
}
</script>

<template>
  <div class="install">
    <div class="hosts" role="group" aria-label="Choose where to install">
      <button v-for="(label, key) in hosts" :key="key" type="button" :aria-pressed="host === key" @click="choose(key)">{{ label }}</button>
    </div>
    <div class="line">
      <code><template v-for="part in parts" :key="part"><span>{{ part }}</span>{{ ' ' }}</template></code>
      <button type="button" aria-label="Copy the command" @click="copy">
        <IconCheck v-if="status === 'Copied'" :size="18" aria-hidden="true" /><IconCopy v-else :size="18" aria-hidden="true" />
      </button>
    </div>
    <span class="status" role="status">{{ status }}</span>
  </div>
</template>

<style scoped>
.install { position: relative; margin: 20px 0 }
.hosts { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-bottom: 8px }
.hosts button { min-height: 36px; font-size: 15px; font-weight: 500; color: var(--vp-c-text-2); border-bottom: 2px solid transparent }
.hosts button:hover { color: var(--vp-c-text-1) }
.hosts button[aria-pressed=true] { color: var(--accent); border-color: var(--accent) }
.line { display: flex; align-items: center; gap: 8px; border-radius: 13px; background: var(--paper); box-shadow: inset 0 0 0 1px var(--ring), 0 8px 24px -18px #0006; padding: 6px 6px 6px 16px }
.line code { flex: 1; font: 13.2px/1.6 var(--vp-font-family-mono); color: var(--vp-c-text-1); background: none; padding: 6px 0; overflow-wrap: anywhere }
.line code span { display: inline-block }
.line button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 9px; color: var(--accent); background: var(--tint) }
.line button:hover { background: var(--accent); color: var(--vp-c-bg) }
.status { position: absolute; right: 4px; top: 8px; font-size: 14px; color: var(--accent) }
.install :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
</style>
