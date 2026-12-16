import {
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
} from "obscenity"
import { filter as Afilter } from "fp-ts/Array"
import type { RecentStockSearch } from "dicty-graphql-schema"

const explicitContentMatcher = new RegExpMatcher({
  ...englishDataset.build(),
  ...englishRecommendedTransformers,
})

/**
 * Checks whether a search query contains explicit or profane language.
 *
 * @param query - The search query string to evaluate.
 * @returns `true` if the query matches an explicit term, `false` otherwise.
 */
const isExplicitQuery = (query: string): boolean =>
  explicitContentMatcher.hasMatch(query)

/**
 * Filters out recent stock search entries whose query contains explicit language.
 *
 * @param searches - The list of recent stock search records.
 * @returns A new array excluding entries with explicit queries.
 */
const filterExplicitSearches = (
  searches: Array<RecentStockSearch>,
): Array<RecentStockSearch> =>
  Afilter(({ query }: RecentStockSearch) => !isExplicitQuery(query))(searches)

export { isExplicitQuery, filterExplicitSearches }
