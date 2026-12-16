import { test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MockedProvider, type MockedResponse } from "@apollo/client/testing"
import { MemoryRouter } from "react-router-dom"
import { RecentStockSearchesDocument } from "dicty-graphql-schema"
import { RecentStockSearches } from "../features/NewHome/RecentStockSearches"
import { RECENT_SEARCHES_FETCH_LIMIT } from "../hooks/useRecentStockSearches"

const recentSearchesMock: MockedResponse = {
  request: {
    query: RecentStockSearchesDocument,
    variables: { limit: RECENT_SEARCHES_FETCH_LIMIT },
  },
  result: {
    data: {
      recentStockSearches: [
        { query: "axeA", searchedAt: "2026-11-20T10:00:00Z" },
        { query: "pAXE1", searchedAt: "2026-11-20T09:00:00Z" },
        { query: "sadA", searchedAt: "2026-11-20T08:00:00Z" },
      ],
    },
  },
}

const emptyRecentSearchesMock: MockedResponse = {
  request: {
    query: RecentStockSearchesDocument,
    variables: { limit: RECENT_SEARCHES_FETCH_LIMIT },
  },
  result: {
    data: {
      recentStockSearches: [],
    },
  },
}

const errorRecentSearchesMock: MockedResponse = {
  request: {
    query: RecentStockSearchesDocument,
    variables: { limit: RECENT_SEARCHES_FETCH_LIMIT },
  },
  error: new Error("Failed to fetch recent searches"),
}

const renderRecentStockSearches = (
  mocks: Array<MockedResponse> = [recentSearchesMock],
) =>
  render(
    <MockedProvider mocks={mocks} addTypename={false}>
      <MemoryRouter>
        <RecentStockSearches />
      </MemoryRouter>
    </MockedProvider>,
  )

test("renders recent search pills from RecentStockSearches query", async () => {
  renderRecentStockSearches()

  expect(await screen.findByText(/recent searches:/i)).toBeInTheDocument()
  expect(screen.getByRole("link", { name: "axeA" })).toBeInTheDocument()
  expect(screen.getByRole("link", { name: "pAXE1" })).toBeInTheDocument()
  expect(screen.getByRole("link", { name: "sadA" })).toBeInTheDocument()
})

test("links each recent search pill to the catalog search page with query parameter", async () => {
  renderRecentStockSearches()

  const firstPill = await screen.findByRole("link", { name: "axeA" })
  const secondPill = screen.getByRole("link", { name: "pAXE1" })
  const thirdPill = screen.getByRole("link", { name: "sadA" })

  expect(firstPill).toHaveAttribute("href", "/catalog?q=axeA")
  expect(secondPill).toHaveAttribute("href", "/catalog?q=pAXE1")
  expect(thirdPill).toHaveAttribute("href", "/catalog?q=sadA")
})

test("renders nothing when recentStockSearches returns an empty list", () => {
  renderRecentStockSearches([emptyRecentSearchesMock])

  expect(screen.queryByText(/recent searches:/i)).not.toBeInTheDocument()
})

test("renders nothing when RecentStockSearches query fails", () => {
  renderRecentStockSearches([errorRecentSearchesMock])

  expect(screen.queryByText(/recent searches:/i)).not.toBeInTheDocument()
})
