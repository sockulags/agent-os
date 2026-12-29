import DefaultTheme from 'vitepress/theme'
import '@fontsource-variable/outfit'
import Layout from './Layout.vue'
import Home from './Home.vue'
import Trace from './Trace.vue'
import History from './History.vue'
import Install from './Install.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('Home', Home)
    app.component('Trace', Trace)
    app.component('History', History)
    app.component('Install', Install)
  }
}
