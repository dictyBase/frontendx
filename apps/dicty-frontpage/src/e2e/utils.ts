import type { Page } from "@playwright/test"
import { MOCK_PAPERS_XML } from "../mocks/mockPapersXml"

const waitForImageLoad = () =>
  [...document.querySelectorAll("img")].every(
    (img) => img.complete && img.naturalHeight !== 0,
  )

const mockPubMedFetch = async (page: Page) => {
  await page.route(
    "**/pubmed.ncbi.nlm.nih.gov/rss/search/**",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/rss+xml",
        body: MOCK_PAPERS_XML,
      })
    },
  )
}

export { waitForImageLoad, mockPubMedFetch }
