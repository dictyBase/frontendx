import { test, expect } from "vitest"
import {
  buildMockPageContent,
  defaultMockNews,
  mockOrganisms,
} from "../mocks/handlers"
import { mockContentA } from "../mocks/mockContent"

const TEST_SLUG = "frontpage-techniques"

test("buildMockPageContent builds a valid Content object for a given slug", () => {
  const content = buildMockPageContent(TEST_SLUG)

  expect(content).toMatchObject({
    __typename: "Content",
    id: TEST_SLUG,
    name: TEST_SLUG,
    slug: TEST_SLUG,
    content: mockContentA,
  })
  expect(content.created_by.email).toBeTruthy()
  expect(content.updated_by.email).toBeTruthy()
})

test("defaultMockNews provides non-empty fallback news items with news-prefixed slugs", () => {
  expect(defaultMockNews.length).toBeGreaterThan(0)
  expect(defaultMockNews[0]).toMatchObject({
    __typename: "Content",
    slug: "news-1",
  })
})

test("mockOrganisms provides Dictyostelium discoideum downloads data", () => {
  expect(mockOrganisms).toHaveLength(1)
  expect(mockOrganisms[0]).toMatchObject({
    __typename: "Organism",
    taxon_id: "44689",
    scientific_name: "Dictyostelium discoideum",
  })
  expect(mockOrganisms[0].downloads.length).toBeGreaterThan(0)
})
