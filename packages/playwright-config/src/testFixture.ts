import { test as base } from "@playwright/test"

const GA_MEASUREMENT_IDS: ReadonlyArray<string> = [
  "G-HH6PJHYGFZ", // production
  "G-8SCNR6ZTGV", // development
]

const disableGoogleAnalytics = (ids: ReadonlyArray<string>): void => {
  const globalWindow = globalThis as Record<string, unknown>
  ids.forEach((id) => {
    globalWindow[`ga-disable-${id}`] = true
  })
}

const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(disableGoogleAnalytics, GA_MEASUREMENT_IDS)
    await use(context)
  },
})

export { GA_MEASUREMENT_IDS, disableGoogleAnalytics, test }
export { expect } from "@playwright/test"
export type { Page } from "@playwright/test"
