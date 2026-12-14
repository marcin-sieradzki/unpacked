// Contrast of the crypto look's tokens in both themes (WCAG 2.2: 4.5:1 for text, 3:1 for controls
// and graphics; ADR 0012). Reads the tokens from src/view/styles.css, so a token change shows up
// here. Run: node scripts/contrast.mjs (exits 1 if a required pair fails).
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/view/styles.css', import.meta.url), 'utf8')

/** The colour tokens of every block with this selector. */
function block(selector) {
  const tokens = {}
  let start = css.indexOf(selector)
  if (start < 0) throw new Error(`No ${selector} in styles.css`)
  while (start >= 0) {
    const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start))
    for (const [, name, value] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      const colour = parse(value.trim())
      if (colour) tokens[name] = colour
    }
    start = css.indexOf(selector, start + selector.length)
  }
  return tokens
}

function parse(value) {
  const hex = value.match(/^#([0-9a-f]{6})$/i)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]
  }
  const rgba = value.match(/^rgba?\(([^)]+)\)$/)
  if (rgba) {
    const [r, g, b, a = '1'] = rgba[1].split(/[,\s/]+/).filter(Boolean)
    return [Number(r), Number(g), Number(b), Number(a)]
  }
  return null
}

const themes = {
  dark: block(":root,\n:root[data-theme='dark'] {"),
  light: block(":root[data-theme='light'] {"),
}

/** Layers from the bottom up, the first opaque; the colour a person sees. */
function on(...layers) {
  return layers.reduce((below, top) =>
    [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])).concat(1),
  )
}

function luminance([r, g, b]) {
  const lin = (c) => {
    c /= 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function ratio(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

// The surfaces: the page, the hero, a card on the page, the well (field, rows) in each.
const surfaces = (t) => ({
  page: t.bg,
  hero: t['hero-top'],
  card: on(t.bg, t['card-top']),
  heroWell: on(t['hero-top'], t.well),
  cardWell: on(t.bg, t['card-top'], t.well),
  head: on(t.bg, t['head-bg']),
  // The demo strip's gradient, at both ends.
  demoFrom: on(t.bg, t['demo-from']),
  demoTo: on(t.bg, t['demo-to']),
  heroChip: on(t['hero-top'], t.chip),
  headChip: on(t.bg, t['head-bg'], t.chip),
})

/** Each check: what it is, the pair, the ratio needed. */
const checks = [
  ['text', 'text on page', (t, s) => [t.text, s.page]],
  ['text', 'text on header', (t, s) => [t.text, s.head]],
  ['text', 'text on hero', (t, s) => [t.text, s.hero]],
  ['text', 'text on card', (t, s) => [t.text, s.card]],
  ['text', 'text in a field (hero well)', (t, s) => [t.text, s.heroWell]],
  ['text', 'text on a card row (card well)', (t, s) => [t.text, s.cardWell]],
  ['text', 'text-2 on hero (lead)', (t, s) => [t['text-2'], s.hero]],
  ['text', 'muted on header (tagline)', (t, s) => [t.muted, s.head]],
  ['text', 'muted on hero', (t, s) => [t.muted, s.hero]],
  ['text', 'muted on card', (t, s) => [t.muted, s.card]],
  ['text', 'muted in a field (placeholder)', (t, s) => [t.muted, s.heroWell]],
  ['text', 'muted on a card row', (t, s) => [t.muted, s.cardWell]],
  ['text', 'accent-text on hero (Start here)', (t, s) => [t['accent-text'], s.hero]],
  ['text', 'text on chip button (hero)', (t, s) => [t.text, s.heroChip]],
  ['text', 'text on chip button (header)', (t, s) => [t.text, s.headChip]],
  [
    'text',
    'accent-text on accent-soft (Look it up, word picked)',
    (t, s) => [t['accent-text'], on(s.heroWell, t['accent-soft'])],
  ],
  ['text', 'accent-ink on gradient start', (t) => [t['accent-ink'], t['accent-from']]],
  ['text', 'accent-ink on gradient middle', (t) => [t['accent-ink'], t['accent-mid']]],
  ['text', 'accent-ink on gradient end', (t) => [t['accent-ink'], t['accent-to']]],
  ['text', 'off-ink on off (Look it up, empty)', (t, s) => [t['off-ink'], on(s.heroWell, t.off)]],
  ['text', 'pos on pos-bg (Steady)', (t, s) => [t.pos, on(s.cardWell, t['pos-bg'])]],
  ['text', 'warn on warn-bg (Moves with crypto)', (t, s) => [t.warn, on(s.cardWell, t['warn-bg'])]],
  [
    'text',
    'neg on neg-bg (Very jumpy, red Permission)',
    (t, s) => [t.neg, on(s.cardWell, t['neg-bg'])],
  ],
  ['text', 'neg on hero (invalid address, Things to check)', (t, s) => [t.neg, s.hero]],
  ['text', 'pos on hero (Things to check: 0)', (t, s) => [t.pos, s.hero]],
  ['text', 'text on a red Permission', (t, s) => [t.text, on(s.card, t['neg-bg'])]],
  ['text', 'muted on a red Permission', (t, s) => [t.muted, on(s.card, t['neg-bg'])]],
  ['text', 'neg-ink on neg (Take permission back, red)', (t) => [t['neg-ink'], t.neg]],
  [
    'text',
    'text on chip on a card row (Take permission back)',
    (t, s) => [t.text, on(s.cardWell, t.chip)],
  ],
  ['graphic', 'warn dot on a card row (amber Permission)', (t, s) => [t.warn, s.cardWell]],
  ['graphic', 'neg dot on a red Permission', (t, s) => [t.neg, on(s.card, t['neg-bg'])]],
  ['graphic', 'pos dot on a card row (green Permission)', (t, s) => [t.pos, s.cardWell]],
  ['text', 'demo-ink on demo strip (start)', (t, s) => [t['demo-ink'], s.demoFrom]],
  ['text', 'demo-ink on demo strip (end)', (t, s) => [t['demo-ink'], s.demoTo]],
  ['text', 'text-2 on demo strip (end)', (t, s) => [t['text-2'], s.demoTo]],
  ['text', 'text on Exit demo', (t, s) => [t.text, on(s.demoTo, t['demo-btn'])]],
  ['graphic', 'field edge on hero', (t, s) => [on(s.heroWell, t['field-line']), s.hero]],
  ['graphic', 'focus ring (accent) on hero', (t, s) => [t.accent, s.hero]],
  ['graphic', 'focus ring (accent) on card', (t, s) => [t.accent, s.card]],
  ['graphic', 'focus ring (accent) on header', (t, s) => [t.accent, s.head]],
]

const NEED = { text: 4.5, graphic: 3 }
let failed = 0
const rows = []
for (const [kind, label, pick] of checks) {
  const cells = []
  for (const name of ['dark', 'light']) {
    const t = themes[name]
    const [fg, bg] = pick(t, surfaces(t))
    const r = ratio(fg[3] < 1 ? on(bg, fg) : fg, bg)
    const ok = r >= NEED[kind]
    if (!ok) failed += 1
    cells.push(`${r.toFixed(2)}${ok ? '' : ' FAIL'}`)
  }
  rows.push(`| ${label} | ${NEED[kind]}:1 | ${cells.join(' | ')} |`)
}
console.log('| Pair | Needs | Dark | Light |\n|---|---|---|---|\n' + rows.join('\n'))
process.exit(failed ? 1 : 0)
