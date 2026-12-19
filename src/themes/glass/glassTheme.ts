/**
 * Glass theme for the ML preprocessing pipeline UI.
 *
 * Extends Astryx's neutral theme with:
 *  - an indigo accent,
 *  - translucent card / popover surfaces and hairline light borders,
 *  - a soft mesh gradient behind the layout,
 *  - a backdrop blur on cards and banners (the "frosted glass" look).
 *
 * Build after every edit:  npx astryx theme build src/themes/glass/glassTheme.ts
 */
import { defineTheme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral'

const frosted = {
  backdropFilter: 'blur(18px) saturate(160%)',
  WebkitBackdropFilter: 'blur(18px) saturate(160%)',
}

export const glassTheme = defineTheme({
  name: 'glass',
  extends: neutralTheme,

  radius: { base: 4, multiplier: 2 },

  tokens: {
    '--color-accent': ['#4F46E5', '#8B8CF8'],
    '--color-on-accent': ['#FFFFFF', '#0B0B1A'],
    '--color-background-body': ['#EEF0FB', '#0C0C1A'],
    '--color-background-card': ['rgba(255, 255, 255, 0.62)', 'rgba(28, 28, 48, 0.58)'],
    '--color-background-popover': ['rgba(255, 255, 255, 0.86)', 'rgba(28, 28, 48, 0.88)'],
    '--color-border': ['rgba(255, 255, 255, 0.75)', 'rgba(255, 255, 255, 0.12)'],
    '--shadow-low': '0 4px 16px light-dark(rgba(49, 46, 129, 0.08), rgba(0, 0, 0, 0.35))',
    '--shadow-med': '0 10px 32px light-dark(rgba(49, 46, 129, 0.12), rgba(0, 0, 0, 0.45))',
    '--focus-outline-color': 'var(--color-accent)',
    // Card titles (h5): 15px / 20px, so a title is larger than the 12px description under it.
    '--text-heading-5-size': '15px',
    '--text-heading-5-leading': '1.3333',
    // Page title (h1): 28px / 34px bold, so it clearly outranks the 17px section headings.
    '--text-heading-1-size': '28px',
    '--text-heading-1-leading': '1.2143',
    '--text-heading-1-weight': 'var(--font-weight-bold)',
    // Softer primary text than pure black (about 16:1 on the cards).
    '--color-text-primary': ['#1D1D1F', '#FFFFFF'],
    // Supporting text: 13px / 18px instead of 12px / 20px.
    '--text-supporting-size': '13px',
    '--text-supporting-leading': '1.3846',
  },

  components: {
    layout: {
      base: {
        backgroundImage: [
          'radial-gradient(at 12% 8%, light-dark(rgba(99, 102, 241, 0.28), rgba(99, 102, 241, 0.30)) 0, transparent 45%)',
          'radial-gradient(at 88% 12%, light-dark(rgba(236, 72, 153, 0.20), rgba(236, 72, 153, 0.18)) 0, transparent 40%)',
          'radial-gradient(at 70% 92%, light-dark(rgba(34, 211, 238, 0.22), rgba(34, 211, 238, 0.14)) 0, transparent 45%)',
        ].join(', '),
        backgroundAttachment: 'fixed',
      },
    },
    card: {
      base: {
        ...frosted,
        boxShadow: 'var(--shadow-low)',
        // Inner cards (the filter cards): 28px outer radius − 16px section padding.
        borderRadius: '12px',
      },
      // The five section cards are the only ones with elevation="low".
      'elevation:low': {
        borderRadius: '28px',
      },
    },
    heading: {
      'level:1': {
        letterSpacing: '-0.4px',
      },
    },
    'step-indicator': {
      base: {
        fontSize: '12px',
      },
    },
    selector: {
      base: {
        paddingTop: '4px',
        paddingBottom: '4px',
      },
    },
    'metadata-list-item': {
      base: {
        rowGap: '4px',
        columnGap: '4px',
      },
    },
    'segmented-control': {
      base: {
        rowGap: '4px',
        columnGap: '4px',
      },
    },
    'banner-frame': {
      base: frosted,
    },
    // The card shadow above replaces the default selection ring, so draw our own.
    'selectable-card': {
      base: {
        // Inner cards (the dataset cards): 28px outer radius − 16px section padding.
        borderRadius: '12px',
      },
      'selected:true': {
        boxShadow: '0 0 0 2px var(--color-accent), var(--shadow-med)',
      },
    },
  },
})

export default glassTheme
