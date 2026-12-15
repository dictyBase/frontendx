import { test, expect, afterEach } from "vitest"
import { GA_MEASUREMENT_IDS, disableGoogleAnalytics } from "../testFixture"

afterEach(() => {
  const globalWindow = globalThis as Record<string, unknown>
  GA_MEASUREMENT_IDS.forEach((id) => {
    delete globalWindow[`ga-disable-${id}`]
  })
  delete globalWindow["ga-disable-G-CUSTOM1234"]
})

test("disableGoogleAnalytics sets ga-disable flags on globalThis for each measurement ID", () => {
  disableGoogleAnalytics(GA_MEASUREMENT_IDS)

  const globalWindow = globalThis as Record<string, unknown>
  GA_MEASUREMENT_IDS.forEach((id) => {
    expect(globalWindow[`ga-disable-${id}`]).toBe(true)
  })
})

test("disableGoogleAnalytics handles custom measurement IDs", () => {
  disableGoogleAnalytics(["G-CUSTOM1234"])

  const globalWindow = globalThis as Record<string, unknown>
  expect(globalWindow["ga-disable-G-CUSTOM1234"]).toBe(true)
})
