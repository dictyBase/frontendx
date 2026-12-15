# @dictybase/playwright-config

Shared Playwright configuration, test fixtures, and post-flight reporter for dictyBase applications.

## Writing E2E Tests

Always import `test` and `expect` from `@dictybase/playwright-config` instead of `@playwright/test`:

```ts
import { test, expect } from "@dictybase/playwright-config"

test("displays homepage title", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveTitle(/dictyBase/)
})
```

Type-only imports such as `Page` are also re-exported:

```ts
import { test, expect, type Page } from "@dictybase/playwright-config"
```

### Why?

The shared `test` fixture automatically runs context-level setup before any page scripts execute, including disabling Google Analytics tracking (`window["ga-disable-<MEASUREMENT_ID>"] = true`) so automated E2E runs from local machines and GitHub Actions workflows do not pollute GA4 analytics data.

Importing `test` directly from `@playwright/test` in `*.spec.ts` / `*.spec.tsx` files is disallowed by both ESLint and Oxlint (`no-restricted-imports`).

## Application Playwright Configuration

Each app's `playwright.config.ts` uses `createPlaywrightConfig`:

```ts
import { createPlaywrightConfig } from "@dictybase/playwright-config"

// eslint-disable-next-line import/no-default-export
export default createPlaywrightConfig()
```

## Running E2E Tests

Run E2E tests for a specific application from the repository root:

```bash
yarn e2e --filter=dicty-frontpage
yarn e2e --filter=stock-center
yarn e2e --filter=genomepage
yarn e2e --filter=publication
```
