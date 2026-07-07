import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'

/** "Family Ledger" theme — sage paper, green ink, pine primary, brass accent. */
const familyLedger = {
  dark: false,
  colors: {
    background: '#EFF1EA',
    surface: '#FDFCF8',
    'surface-variant': '#E4E8DD',
    'on-surface-variant': '#41503F',
    primary: '#33604A',
    'primary-darken-1': '#254A38',
    secondary: '#A5763B',
    'secondary-darken-1': '#845D2C',
    error: '#8C3B2E',
    info: '#3B5F8C',
    success: '#33604A',
    warning: '#A5763B',
    'on-background': '#1F2A21',
    'on-surface': '#1F2A21',
  },
}

export default createVuetify({
  theme: {
    defaultTheme: 'familyLedger',
    themes: { familyLedger },
  },
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: { mdi },
  },
  defaults: {
    VBtn: { rounded: 'lg', class: 'text-none' },
    VTextField: { variant: 'outlined', density: 'comfortable', color: 'primary' },
    VSelect: { variant: 'outlined', density: 'comfortable', color: 'primary' },
    VTextarea: { variant: 'outlined', density: 'comfortable', color: 'primary' },
    VAutocomplete: { color: 'primary' },
    VCheckbox: { color: 'primary' },
    VDialog: { maxWidth: 480 },
    VChip: { rounded: 'lg' },
  },
})
