import { pipe } from "fp-ts/function"
import { takeLeft as AtakeLeft } from "fp-ts/Array"
import { match, P } from "ts-pattern"
import {
  useRecentStockSearchesQuery,
  type RecentStockSearch,
} from "dicty-graphql-schema"
import { filterExplicitSearches } from "../filterExplicitSearches"

const RECENT_SEARCHES_FETCH_LIMIT = 20
const RECENT_SEARCHES_FETCH_POLICY = "cache-and-network" as const

/**
 * Fetches recent stock searches using a shared over-fetch limit, removes
 * explicit queries, and caps the returned list to `displayLimit`.
 *
 * @param displayLimit - Maximum number of filtered recent searches to return.
 * @returns The filtered list of recent stock searches.
 */
const useRecentStockSearches = (
  displayLimit: number,
): Array<RecentStockSearch> => {
  const result = useRecentStockSearchesQuery({
    variables: { limit: RECENT_SEARCHES_FETCH_LIMIT },
    fetchPolicy: RECENT_SEARCHES_FETCH_POLICY,
  })

  return match(result)
    .with({ data: { recentStockSearches: P.select() } }, (searches) =>
      pipe(searches, filterExplicitSearches, AtakeLeft(displayLimit)),
    )
    .otherwise(() => [])
}

export { RECENT_SEARCHES_FETCH_LIMIT, useRecentStockSearches }
