// The accessibility check (ticket #13): axe on the built app in both themes, on the start screen,
// a bad address, the connect dialog, the Demo wallet (ADR 0009) with a Holding open, the confirm
// sheet and the Demo wallet's own prompt, and on a phone. It also lists every visible control
// smaller than 44 px each way. Exits 1 on a serious or critical axe violation or a small control.
// Needs a browser, so it is not part of `npm run check`. `npm run a11y` builds first.
// The functions passed to page.evaluate run in the page.
/* global window, document, getComputedStyle */
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { preview } from 'vite'

const axeSource = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const FAIL_ON = new Set(['serious', 'critical'])

const server = await preview({
  preview: { host: '127.0.0.1', port: 4173, strictPort: false },
  logLevel: 'silent',
})
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch()

/** Runs axe and the 44 px check on the page as it stands; returns one line per failure. */
async function audit(page, where) {
  await page.addScriptTag({ path: axeSource })
  const { violations, small } = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
      },
    })
    // Inside an open dialog, only its controls can be reached.
    const scope = document.querySelector('[role="dialog"], [role="alertdialog"]') ?? document
    const small = [...scope.querySelectorAll('button, a[href], input, [role="button"]')]
      .filter((el) => {
        const box = el.getBoundingClientRect()
        if (box.width === 0 || getComputedStyle(el).visibility === 'hidden') return false
        // A link inside a sentence is exempt (WCAG 2.5.8, inline).
        if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') return false
        return box.width < 44 || box.height < 44
      })
      .map((el) => {
        const box = el.getBoundingClientRect()
        const name = el.getAttribute('aria-label') ?? el.textContent.trim().slice(0, 40)
        return `${el.tagName.toLowerCase()} "${name}" ${Math.round(box.width)}x${Math.round(box.height)}`
      })
    return {
      violations: result.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
      })),
      small,
    }
  })
  const failing = violations.filter((v) => FAIL_ON.has(v.impact))
  const minor = violations.filter((v) => !FAIL_ON.has(v.impact))
  const ok = failing.length === 0 && small.length === 0
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${where}${minor.length ? ` (${minor.length} minor)` : ''}`)
  for (const v of minor) console.log(`     minor: ${v.id} (${v.impact}) ${v.targets[0]}`)
  return [
    ...failing.map(
      (v) => `${where}: ${v.id} (${v.impact}) ${v.help}\n    ${v.targets.join('\n    ')}`,
    ),
    ...small.map((s) => `${where}: under 44 px: ${s}`),
  ]
}

const failures = []
for (const theme of ['dark', 'light']) {
  for (const [device, viewport] of [
    ['desktop', { width: 1280, height: 860 }],
    ['phone', { width: 390, height: 844 }],
  ]) {
    const at = `${theme}, ${device}`
    const page = await browser.newPage({ viewport, colorScheme: theme, reducedMotion: 'reduce' })

    await page.goto(base)
    await page.getByRole('heading', { level: 1 }).waitFor()
    failures.push(...(await audit(page, `${at}, start screen`)))

    const field = page.getByRole('textbox', { name: 'Wallet address or .sol name' }).last()
    await field.fill('not an address')
    await field.press('Enter')
    await page.waitForTimeout(300)
    failures.push(...(await audit(page, `${at}, bad address`)))

    await page.getByRole('button', { name: 'Connect wallet' }).first().click()
    await page.getByRole('dialog').waitFor()
    failures.push(...(await audit(page, `${at}, connect dialog`)))
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })

    await page.goto(`${base}?demo`)
    await page.getByRole('region', { name: 'What you own' }).waitFor()
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: /^SOL / }).click()
    await page.waitForTimeout(300)
    failures.push(...(await audit(page, `${at}, demo wallet`)))

    await page.getByRole('button', { name: 'Take permission back' }).first().click()
    await page.getByRole('dialog').waitFor()
    await page.waitForTimeout(400)
    failures.push(...(await audit(page, `${at}, confirm sheet`)))
    await page.getByRole('dialog').getByRole('button', { name: 'Take it back' }).click()
    await page.getByRole('dialog', { name: 'Approve this request?' }).waitFor()
    await page.waitForTimeout(400)
    failures.push(...(await audit(page, `${at}, demo wallet prompt`)))
    await page.getByRole('button', { name: 'Approve' }).click()
    await page.waitForTimeout(2500)
    failures.push(...(await audit(page, `${at}, after Revoke`)))
    await page.close()
  }
}

await browser.close()
await server.close()
if (failures.length > 0) {
  console.error(`\n${failures.length} failure(s):\n${failures.join('\n')}`)
  process.exit(1)
}
console.log('\nNo serious or critical axe violations and no control under 44 px, in either theme.')
