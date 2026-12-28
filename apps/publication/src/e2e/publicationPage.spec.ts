import { test, expect } from "@dictybase/playwright-config"
import { EXPECTED_PUBLICATION } from "./utils/expectedData"

const TEST_PUBLICATION = EXPECTED_PUBLICATION.id

test.beforeEach(async ({ page }) => {
  await page.goto(`/publication/${TEST_PUBLICATION}`)
})

test("Displays Publication Data", async ({ page }) => {
  await expect(page.getByText(EXPECTED_PUBLICATION.title)).toBeVisible()
  await expect(page.getByText(EXPECTED_PUBLICATION.abstract)).toBeVisible()
})
