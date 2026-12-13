import { test, expect } from './base.js'
import { go, signIn, openProjectFromDashboard } from './helpers.js'
import { exportPanel } from './export-rows.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

function savedProject() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  design.fonts.heading.family = 'Manrope'
  design.fonts.body.family = 'Manrope'
  design.typeScale.base = 17
  design.typeScale.ratio = 1.333
  design.tints.scale = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  design.states.warning = 1 // a decision on a role: the semantic colours part is set
  const now = new Date().toISOString()
  return { id: 'export-project', name: 'Harbour', design, createdAt: now, updatedAt: now }
}

// The old "UI and code files" mode of the export dialog is gone: Export project opens the kits and
// nothing else. Red if a files mode, its Export type radios or the UI kit button come back.
for (const width of [390, 1440]) {
  test.describe(`saved project export at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, hasTouch: true })

    for (const [openerName, area] of [['the header Export project', '.pjv-rail'], ['the export bar Export project', '.pjv-exb']]) {
      test(`${openerName} opens the kits and offers no files mode`, async ({ page }) => {
        await signIn(page, { plan: 'free', projects: [savedProject()] })
        await go(page, '/projects')
        await openProjectFromDashboard(page, 'Harbour')
        await expect(page.getByRole('heading', { level: 1, name: 'Harbour' })).toBeVisible()

        const opener = page.locator(area).getByRole('button', { name: 'Export project', exact: true })
        await opener.click()
        const panel = exportPanel(page)
        await expect(panel).toBeVisible()
        await expect(panel.getByRole('heading', { name: 'Export your brand' }), 'the popup opens on the kits and takes focus').toBeFocused()
        await expect(page.locator('#main')).toHaveAttribute('inert', '')
        await expect(panel.getByRole('button', { name: 'UI and code files', exact: true })).toHaveCount(0)
        await expect(panel.getByRole('radiogroup', { name: 'Export type' })).toHaveCount(0)
        await expect(panel.getByRole('button', { name: 'Export UI kit', exact: true })).toHaveCount(0)
        await page.keyboard.press('Escape')
        await expect(panel).toHaveCount(0)
        await expect(opener).toBeFocused()
      })
    }
  })
}
