import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider, type MockedResponse } from "@apollo/client/testing"
import { RecentStockSearchesDocument } from "dicty-graphql-schema"
import { CatalogRecentSearches } from "../components/CatalogRecentSearches"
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
        { query: "gfp", searchedAt: "2026-11-20T07:00:00Z" },
        { query: "piaA", searchedAt: "2026-11-20T06:00:00Z" },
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

const renderCatalogRecentSearches = (
  mocks: Array<MockedResponse> = [recentSearchesMock],
  activeQuery = "",
  onSelectSearch = vi.fn(),
) =>
  render(
    <MockedProvider mocks={mocks} addTypename={false}>
      <CatalogRecentSearches
        activeQuery={activeQuery}
        onSelectSearch={onSelectSearch}
      />
    </MockedProvider>,
  )

test("renders up to 5 recent search pills from RecentStockSearches query", async () => {
  renderCatalogRecentSearches()

  expect(await screen.findByText(/recent searches:/i)).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "axeA" })).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "pAXE1" })).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "sadA" })).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "gfp" })).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "piaA" })).toBeInTheDocument()
})

test("calls onSelectSearch with the query when a recent search pill is clicked", async () => {
  const user = userEvent.setup()
  const onSelectSearch = vi.fn()
  renderCatalogRecentSearches([recentSearchesMock], "", onSelectSearch)

  const pill = await screen.findByRole("button", { name: "sadA" })
  await user.click(pill)

  expect(onSelectSearch).toHaveBeenCalledWith("sadA")
})

test("renders with activeQuery matching one of the recent search pills", async () => {
  renderCatalogRecentSearches([recentSearchesMock], "axeA")

  expect(
    await screen.findByRole("button", { name: "axeA" }),
  ).toBeInTheDocument()
})

test("renders nothing when recentStockSearches returns an empty list", () => {
  renderCatalogRecentSearches([emptyRecentSearchesMock])

  expect(screen.queryByText(/recent searches:/i)).not.toBeInTheDocument()
})

test("renders nothing when RecentStockSearches query fails", () => {
  renderCatalogRecentSearches([errorRecentSearchesMock])

  expect(screen.queryByText(/recent searches:/i)).not.toBeInTheDocument()
})
