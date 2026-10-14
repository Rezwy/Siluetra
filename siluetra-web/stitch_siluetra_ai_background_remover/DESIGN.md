---
name: Siluetra Precision Light
colors:
  surface: '#fbf8ff'
  surface-dim: '#dad9e5'
  surface-bright: '#fbf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f4f2ff'
  surface-container: '#eeecf9'
  surface-container-high: '#e8e7f3'
  surface-container-highest: '#e2e1ee'
  on-surface: '#1a1b24'
  on-surface-variant: '#484550'
  inverse-surface: '#2f3039'
  inverse-on-surface: '#f1effc'
  outline: '#797581'
  outline-variant: '#c9c4d1'
  surface-tint: '#605597'
  primary: '#574d8e'
  on-primary: '#ffffff'
  primary-container: '#7065a8'
  on-primary-container: '#f5efff'
  inverse-primary: '#cabeff'
  secondary: '#605599'
  on-secondary: '#ffffff'
  secondary-container: '#beb2fd'
  on-secondary-container: '#4c4184'
  tertiary: '#00624c'
  on-tertiary: '#ffffff'
  tertiary-container: '#007d62'
  on-tertiary-container: '#c0ffe6'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e6deff'
  primary-fixed-dim: '#cabeff'
  on-primary-fixed: '#1c0e50'
  on-primary-fixed-variant: '#483d7d'
  secondary-fixed: '#e6deff'
  secondary-fixed-dim: '#cabeff'
  on-secondary-fixed: '#1c0d51'
  on-secondary-fixed-variant: '#483d7f'
  tertiary-fixed: '#93f5d3'
  tertiary-fixed-dim: '#77d8b8'
  on-tertiary-fixed: '#002117'
  on-tertiary-fixed-variant: '#00513e'
  background: '#fbf8ff'
  on-background: '#1a1b24'
  surface-variant: '#e2e1ee'
typography:
  display:
    fontFamily: Space Grotesk
    fontSize: 3.5rem
    fontWeight: '600'
    lineHeight: 4rem
    letterSpacing: -0.03em
  display-mobile:
    fontFamily: Space Grotesk
    fontSize: 2.25rem
    fontWeight: '600'
    lineHeight: 2.75rem
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 2.25rem
    fontWeight: '600'
    lineHeight: 2.75rem
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 1.75rem
    fontWeight: '600'
    lineHeight: 2.25rem
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 1.5rem
    fontWeight: '500'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 1.25rem
    fontWeight: '500'
    lineHeight: 1.75rem
    letterSpacing: -0.005em
  body-lg:
    fontFamily: Inter
    fontSize: 1.125rem
    fontWeight: '400'
    lineHeight: 1.75rem
  body-md:
    fontFamily: Inter
    fontSize: 0.9375rem
    fontWeight: '400'
    lineHeight: 1.5rem
  body-sm:
    fontFamily: Inter
    fontSize: 0.8125rem
    fontWeight: '400'
    lineHeight: 1.25rem
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 0.8125rem
    fontWeight: '500'
    lineHeight: 1.125rem
    letterSpacing: 0.02em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 0.6875rem
    fontWeight: '500'
    lineHeight: 0.9375rem
    letterSpacing: 0.04em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system embodies high-craft digital product architecture: calm, razor-sharp, editorial, and focused. Designed for high-agency practitioners in creative and technical domains, the visual language avoids gratuitous ornamentation, opting instead for structural discipline, typographic gravitas, and refined contrast.

The emotional baseline is quiet confidence. Interfaces feel like curated physical workspaces: generous warm-white surfaces, razor-thin framing lines, disciplined hierarchy, and intentional pops of atmospheric iris. It draws from structural minimalism and contemporary editorial layout, delivering utility without sterile austerity.

## Colors

Color is applied with strict economy to preserve attention and elevate content.

- **Canvas & Surface Tier:** The ambient background defaults to warm white (`#FAFAF8`), providing a soft, non-fatiguing foundation. Active operational surfaces, content cards, and canvas modules elevate onto pure crisp white (`#FFFFFF`).
- **Brand & Action Tier:** Iris Purple (`#7065A8`) handles interactive primary triggers, focus indicators, and selected status badges. Deep Iris (`#554A8D`) serves as the hover and active pressed state for critical controls.
- **Data & Semantic Tier:** Deep Emerald (`#16866A`) signals validation, success metrics, and live states.
- **Neutral & Typographic Tier:** Core body and header typography rests at near-black (`#20212A`), secondary metadata and auxiliary labels utilize cool slate (`#70717D`), and structural separations are articulated via hairline boundary borders (`#E7E6EB`). Subtle fills for hover states or inactive tracks utilize ultra-light tints (`#F3F2F6`).

## Typography

Typographic hierarchy establishes clear functional division across three specialized font families:

- **Display & Headings (Space Grotesk):** Provides structured geometric rigor and architectural character. Tight negative tracking across larger styles creates an authoritative editorial silhouette.
- **Body & Longform (Inter):** Highly legible, neutral, and balanced for continuous reading across dense creative tooling panes, dialogs, and property panels.
- **Labels, Values, & Technical Metadata (JetBrains Mono):** Injects technical precision into badges, status monitors, numeric inputs, metrics, and micro-tags.

## Layout & Spacing

The layout model utilizes a fluid 12-column grid anchored by strict component spacing scales derived from an 8pt base grid (with a 4pt sub-grid for dense tool panels).

- **Desktop (1024px+):** 12 columns with 24px (`1.5rem`) gutters and minimum 32px (`2rem`) screen margins. Sidebars and tool drawers pin to standardized widths (e.g., 280px left navigation, 320px right inspector), allowing the central creative canvas to remain fully fluid.
- **Tablet (768px - 1023px):** 8 columns with 20px gutters and 24px margins. Tool panels collapse into overlays or slide-over sheets.
- **Mobile (< 768px):** 4 columns with 16px (`1rem`) gutters and 16px (`1rem`) canvas margins. Navigation collapses to persistent bottom toolbars or compact header drawers.

## Elevation & Depth

Visual hierarchy relies on structural planes and subtle tonal layering rather than heavy drop shadows:

- **Surface Layering:** Base layer rests at `#FAFAF8`. Primary cards, working artboards, and inspectors elevate to `#FFFFFF` bounded by crisp 1px borders (`#E7E6EB`).
- **Ambient Lighting & Shadow:** Shadows are faint, tinted slightly with the cool slate undertone (`rgba(32, 33, 42, 0.04)` to `rgba(32, 33, 42, 0.08)`):
  - *Level 0 (Flat):* Bounded solely by `#E7E6EB` 1px stroke.
  - *Level 1 (Card / Resting Inspector):* `0 1px 3px rgba(32, 33, 42, 0.04), 0 1px 2px rgba(32, 33, 42, 0.02)`.
  - *Level 2 (Popovers / Dropdowns / Hovered Cards):* `0 4px 12px rgba(32, 33, 42, 0.06), 0 1px 3px rgba(32, 33, 42, 0.04)`.
  - *Level 3 (Modals / Floating Canvas HUD):* `0 12px 32px rgba(32, 33, 42, 0.08), 0 2px 6px rgba(32, 33, 42, 0.04)`.
- **Frosted Overlays:** Modal scrims and floating utility toolbars may apply `backdrop-filter: blur(8px)` with `rgba(250, 250, 248, 0.85)` fill to preserve context while maintaining extreme legibility.

## Shapes

The design system enforces a Soft (`1`) roundedness philosophy. This slight curvature tempers pure mechanical geometry without lapsing into playful or bubbly forms.

- **Inputs, Buttons, and Chips:** 4px (`0.25rem`) border radius maintains a crisp, architectural profile.
- **Cards, Drawers, and Flyout Menus:** 8px (`0.5rem`) border radius (`rounded-lg`).
- **Modal Dialogs and Overlays:** 12px (`0.75rem`) border radius (`rounded-xl`).
- **Pill Exceptions:** Applied strictly to circular icon-only buttons or status indicator pills (`rounded-full`).

## Components

### Buttons
- **Primary:** Background `#7065A8`, text `#FFFFFF`, radius 4px, height 36px (compact) or 40px (default). Hover shifts background to `#554A8D`. Active state compresses slightly with a subtle inward inset shadow. Focus shows a 2px offset ring in `#7065A8`.
- **Secondary:** Background `#FFFFFF`, border 1px solid `#E7E6EB`, text `#20212A`. Hover transitions background to `#FAFAF8` and border color to `#70717D`.
- **Ghost:** No border or background; text `#70717D`. Hover gains `#F3F2F6` background with `#20212A` text.

### Chips & Badges
- **Status Chips:** Height 22px, padding `0 8px`, typography `label-sm`. Emerald badges for success (`#16866A` text on `rgba(22, 134, 106, 0.08)` background). Iris badges for active/selected state (`#554A8D` text on `rgba(112, 101, 168, 0.1)` background).

### Form Controls
- **Input Fields:** Height 36px or 40px, background `#FFFFFF`, border 1px solid `#E7E6EB`, border radius 4px, typography `body-md`. Placeholder in `#70717D`. Active focus state features an immediate crisp border swap to `#7065A8` with a 1px matching outline ring.
- **Checkboxes & Radios:** 16px × 16px geometry, 3px radius for checkboxes, full circle for radios. Unchecked: 1px border `#E7E6EB`, background `#FFFFFF`. Checked: background `#7065A8`, border `#7065A8`, icon/pip in `#FFFFFF`.

### Cards & Panels
- **Structure:** Pure white `#FFFFFF` surface framed by a 1px solid border (`#E7E6EB`). Card headers feature `headline-sm` with optional right-aligned metadata rendered in `label-sm`. Inner padding adheres to `space-md` or `space-lg`.

### Lists & Tables
- **Data Rows:** Low-height compact rows (36px to 44px) separated by 1px bottom borders (`#E7E6EB`). Alternating hover highlight in `#FAFAF8`. Headers set in uppercase `label-sm` with `#70717D` color.

### Toolbar & Tooltips
- **Floating Toolbars:** Docked or canvas-floating tool strips set in `#FFFFFF` with Level 2 elevation and a 1px `#E7E6EB` border.
- **Tooltips:** Compact technical popovers in `#20212A` background with crisp `#FAFAF8` text in `label-sm`, providing instantaneous parameter clarity without visual noise.
