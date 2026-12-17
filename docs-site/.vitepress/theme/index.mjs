import DefaultTheme from 'vitepress/theme'
import '@fontsource-variable/outfit'
import Layout from './Layout.vue'
import WorkFlow from './WorkFlow.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('WorkFlow', WorkFlow)
  }
}
