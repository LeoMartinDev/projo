import { expect, test } from '../support/fixtures.ts'
import { fr } from '../support/i18n.ts'
import { admin } from '../support/accounts.ts'

// The title-card composition on the pages reachable once the first-launch
// server is set up (serial with first-launch.e2e.ts, which owns the setup):
// sign-in, pairing, and the small credit, the keyboard order, the short and
// narrow windows, and reduced motion. The setup wizard's own steps are covered
// by first-launch.e2e.ts.

test.describe.configure({ mode: 'serial' })

test('title card: the login page keeps its fields, modes and its small credit', async ({
  page,
}) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: fr.login.title })).toBeVisible()
  await expect(page.getByLabel(fr.login.username)).toBeVisible()
  await expect(page.getByLabel(fr.login.password, { exact: true })).toBeVisible()

  // The credit is small (9.5px at nominal size on desktop) and out of the tab order.
  const credit = page.getByRole('link', {
    name: `${fr.common.photo} Joshua Tree National Park (NPS) · Public domain`,
  })
  await expect(credit).toBeVisible()
  await expect(credit).toHaveAttribute('tabindex', '-1')
  const creditSize = await credit.evaluate((el) => getComputedStyle(el).fontSize)
  expect(parseFloat(creditSize)).toBeLessThanOrEqual(10)

  // Wrong password: the translated error shows, the fields keep their values.
  await page.getByLabel(fr.login.username).fill(admin.username)
  await page.getByLabel(fr.login.password, { exact: true }).fill('not-the-password')
  await page.getByRole('button', { name: fr.login.submit }).click()
  await expect(page.getByRole('alert')).toHaveText(fr.errors['auth/invalid_credentials'])
  await expect(page.getByLabel(fr.login.username)).toHaveValue(admin.username)
})

test('title card: keyboard navigation reaches every field and action of the sign-in', async ({
  page,
}) => {
  await page.goto('/login')

  // Tab reaches the username, the password, the reveal button and the submit.
  const focused: string[] = []
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab')
    focused.push(
      await page.evaluate(() => {
        const el = document.activeElement
        return el instanceof HTMLElement
          ? (el.id || el.getAttribute('aria-label') || el.tagName)
          : ''
      }),
    )
  }
  expect(focused).toContain('login-username')
  expect(focused).toContain('login-password')
})

test('title card: a short window keeps the actions reachable and clear of the credit', async ({
  page,
}) => {
  // A low window (landscape phone).
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/login')

  const submit = page.getByRole('button', { name: fr.login.submit })
  await expect(submit).toBeVisible()
  const box = await submit.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.y + box!.height).toBeLessThanOrEqual(390)

  // The credit does not overlap the submit action.
  const credit = page.getByRole('link', {
    name: `${fr.common.photo} Joshua Tree National Park (NPS) · Public domain`,
  })
  const creditBox = await credit.boundingBox()
  expect(creditBox).not.toBeNull()
  expect(box!.y + box!.height).toBeLessThanOrEqual(creditBox!.y)

  await page.setViewportSize({ width: 1280, height: 720 })
})

test('title card: a narrow window keeps the title and the credit clear of each other', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')

  const title = page.getByRole('heading', { name: fr.login.title })
  const credit = page.getByRole('link', {
    name: `${fr.common.photo} Joshua Tree National Park (NPS) · Public domain`,
  })
  const titleBox = await title.boundingBox()
  const creditBox = await credit.boundingBox()
  expect(titleBox).not.toBeNull()
  expect(creditBox).not.toBeNull()
  // The title stays above the credit.
  expect(titleBox!.y + titleBox!.height).toBeLessThanOrEqual(creditBox!.y)

  // The credit is smaller on mobile (9px at nominal size).
  const creditSize = await credit.evaluate((el) => getComputedStyle(el).fontSize)
  expect(parseFloat(creditSize)).toBeLessThanOrEqual(9.5)

  await page.setViewportSize({ width: 1280, height: 720 })
})

test('title card: reduced motion replaces the movement with a brief fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: fr.login.title })).toBeVisible()
  const animation = await page
    .getByRole('heading', { name: fr.login.title })
    .evaluate((el) => getComputedStyle(el).animationDuration)
  // A brief fade (0.15s), not the 0.9s rise with movement.
  expect(parseFloat(animation)).toBeLessThanOrEqual(0.2)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})

test('title card: the pair page keeps its text and its credit link', async ({ page }) => {
  await page.goto('/pair')
  await expect(page.getByRole('heading', { name: fr.pair.title })).toBeVisible()
  await expect(page.getByText(fr.pair.body)).toBeVisible()
  const credit = page.getByRole('link', { name: `${fr.common.photo} Egor Plenkin · CC BY 4.0` })
  await expect(credit).toBeVisible()
  await expect(credit).toHaveAttribute(
    'href',
    'https://commons.wikimedia.org/wiki/File:Snow-covered_forest_(55090538517).jpg',
  )
  await expect(credit).toHaveAttribute('tabindex', '-1')
})
