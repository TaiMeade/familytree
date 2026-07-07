import { createApp } from 'vue'
import { createPinia } from 'pinia'

import '@fontsource/young-serif'
import '@fontsource/public-sans/400.css'
import '@fontsource/public-sans/500.css'
import '@fontsource/public-sans/600.css'
import '@fontsource/spline-sans-mono/400.css'
import '@fontsource/spline-sans-mono/500.css'
import './styles/main.css'

import vuetify from './plugins/vuetify'
import App from './App.vue'

createApp(App).use(createPinia()).use(vuetify).mount('#app')
