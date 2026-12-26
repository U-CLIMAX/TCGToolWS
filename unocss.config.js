import { defineConfig, presetIcons, presetWind3 } from 'unocss'

export default defineConfig({
  presets: [
    presetWind3({
      // Disabled during Stages 1-6 to avoid clobbering unmigrated Vuetify styles.
      // Minimal explicit reset (_reset.css) is activated in Stage 7.
      preflight: false,
    }),
    presetIcons({
      warn: true,
    }),
  ],
  theme: {
    breakpoints: {
      sm: '600px',
      md: '960px',
      lg: '1280px',
      xl: '1920px',
      xxl: '2560px',
    },
    borderRadius: {
      'sm': '2px',
      'DEFAULT': '4px',
      'md': '4px',
      '3sm': '6px',
      'lg': '8px',
      '3md': '12px',
      '2lg': '16px',
      '5md': '20px',
      'xl': '24px',
      'xxl': '56px',
      'pill': '9999px',
      'circle': '50%',
    },
    colors: {
      // Semantic theme tokens backed by RGB CSS variables (_tokens.css)
      'background': 'rgb(var(--ui-background) / <alpha-value>)',
      'surface': 'rgb(var(--ui-surface) / <alpha-value>)',
      'on-surface': 'rgb(var(--ui-on-surface) / <alpha-value>)',
      'surface-bright': 'rgb(var(--ui-surface-bright) / <alpha-value>)',
      'surface-light': 'rgb(var(--ui-surface-light) / <alpha-value>)',
      'surface-variant': 'rgb(var(--ui-surface-variant) / <alpha-value>)',
      'on-surface-variant': 'rgb(var(--ui-on-surface-variant) / <alpha-value>)',
      'primary': 'rgb(var(--ui-primary) / <alpha-value>)',
      'primary-darken-1': 'rgb(var(--ui-primary-darken-1) / <alpha-value>)',
      'secondary': 'rgb(var(--ui-secondary) / <alpha-value>)',
      'secondary-darken-1': 'rgb(var(--ui-secondary-darken-1) / <alpha-value>)',
      'error': 'rgb(var(--ui-error) / <alpha-value>)',
      'info': 'rgb(var(--ui-info) / <alpha-value>)',
      'success': 'rgb(var(--ui-success) / <alpha-value>)',
      'warning': 'rgb(var(--ui-warning) / <alpha-value>)',
      'default': 'rgb(var(--ui-default) / <alpha-value>)',
      'ws-rose': 'rgb(var(--ui-ws-rose) / <alpha-value>)',
      'ws-cn': 'rgb(var(--ui-ws-cn) / <alpha-value>)',
      'grey-btn': 'rgb(var(--ui-grey-btn) / <alpha-value>)',
      'currency': 'rgb(var(--ui-currency) / <alpha-value>)',

      // Exact Material palette shades used across the codebase
      'amber': '#ffc107',
      'amber-darken-1': '#ffb300',
      'amber-darken-2': '#ffa000',
      'blue': '#2196f3',
      'blue-accent-2': '#448aff',
      'blue-darken-1': '#1e88e5',
      'blue-grey-lighten-2': '#90a4ae',
      'blue-grey-lighten-4': '#cfd8dc',
      'cyan-accent-2': '#18ffff',
      'deep-orange-darken-2': '#e64a19',
      'deep-purple-darken-2': '#512da8',
      'deep-purple-lighten-1': '#7e57c2',
      'green': '#4caf50',
      'green-darken-1': '#43a047',
      'green-lighten-2': '#81c784',
      'grey': '#9e9e9e',
      'grey-darken-1': '#757575',
      'grey-darken-2': '#616161',
      'grey-darken-3': '#424242',
      'grey-darken-4': '#212121',
      'grey-lighten-1': '#bdbdbd',
      'grey-lighten-2': '#e0e0e0',
      'grey-lighten-3': '#eeeeee',
      'grey-lighten-4': '#f5f5f5',
      'grey-lighten-5': '#fafafa',
      'indigo-darken-1': '#3949ab',
      'indigo-lighten-2': '#7986cb',
      'light-blue': '#03a9f4',
      'light-blue-accent-3': '#00b0ff',
      'light-blue-darken-1': '#039be5',
      'light-blue-lighten-2': '#4fc3f7',
      'orange-lighten-2': '#ffb74d',
      'pink-accent-3': '#f50057',
      'red': '#f44336',
      'red-accent-2': '#ff5252',
      'red-accent-3': '#ff1744',
      'teal-accent-3': '#1de9b6',
      'teal-accent-4': '#00bfa5',
      'teal-darken-1': '#00897b',
      'teal-lighten-1': '#26a69a',
      'yellow-accent-4': '#ffd600',
    },
  },
  shortcuts: {
    // Material typography scale (1:1 parity with Vuetify)
    'text-h2': 'text-[3.75rem] leading-[1] tracking-[-0.0083333333em] font-light',
    'text-h3': 'text-[3rem] leading-[1.05] tracking-normal font-normal',
    'text-h4': 'text-[2.125rem] leading-[1.175] tracking-[0.0073529412em] font-normal',
    'text-h5': 'text-[1.5rem] leading-[1.333] tracking-normal font-normal',
    'text-h6': 'text-[1.25rem] leading-[1.6] tracking-[0.0125em] font-medium',
    'text-subtitle-1': 'text-[1rem] leading-[1.75] tracking-[0.009375em] font-normal',
    'text-subtitle-2': 'text-[0.875rem] leading-[1.6] tracking-[0.0071428571em] font-medium',
    'text-body-1': 'text-[1rem] leading-[1.5] tracking-[0.03125em] font-normal',
    'text-body-2': 'text-[0.875rem] leading-[1.425] tracking-[0.0178571429em] font-normal',
    'text-button': 'text-[0.875rem] leading-[2.25] tracking-[0.0892857143em] font-medium uppercase',
    'text-caption': 'text-[0.75rem] leading-[1.667] tracking-[0.0333333333em] font-normal',

    // Emphasis helpers
    'text-high-emphasis': 'text-[rgba(var(--ui-on-surface),var(--ui-high-emphasis-opacity))]',
    'text-medium-emphasis': 'text-[rgba(var(--ui-on-surface),var(--ui-medium-emphasis-opacity))]',
    'text-disabled': 'text-[rgba(var(--ui-on-surface),var(--ui-disabled-opacity))]',

    // Material elevation shadows
    'elevation-0': 'shadow-none',
    'elevation-1':
      'shadow-[0_2px_1px_-1px_rgba(0,0,0,0.2),0_1px_1px_0_rgba(0,0,0,0.14),0_1px_3px_0_rgba(0,0,0,0.12)]',
    'elevation-2':
      'shadow-[0_3px_1px_-2px_rgba(0,0,0,0.2),0_2px_2px_0_rgba(0,0,0,0.14),0_1px_5px_0_rgba(0,0,0,0.12)]',
    'elevation-3':
      'shadow-[0_3px_3px_-2px_rgba(0,0,0,0.2),0_3px_4px_0_rgba(0,0,0,0.14),0_1px_8px_0_rgba(0,0,0,0.12)]',
    'elevation-4':
      'shadow-[0_2px_4px_-1px_rgba(0,0,0,0.2),0_4px_5px_0_rgba(0,0,0,0.14),0_1px_10px_0_rgba(0,0,0,0.12)]',
    'elevation-6':
      'shadow-[0_3px_5px_-1px_rgba(0,0,0,0.2),0_6px_10px_0_rgba(0,0,0,0.14),0_1px_18px_0_rgba(0,0,0,0.12)]',
    'elevation-8':
      'shadow-[0_5px_5px_-3px_rgba(0,0,0,0.2),0_8px_10px_1px_rgba(0,0,0,0.14),0_3px_14px_2px_rgba(0,0,0,0.12)]',

    // Shared UI chrome
    'ui-surface': 'bg-surface text-high-emphasis',
    'ui-border':
      'border border-solid border-[rgba(var(--ui-border-color),var(--ui-border-opacity))]',
    'ui-focus-ring':
      'focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-1',
  },
  content: {
    filesystem: ['./node_modules/vuetify/lib/iconsets/mdi-unocss.js'],
  },
})
