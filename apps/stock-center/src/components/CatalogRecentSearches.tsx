import { Box, ButtonBase, Typography } from "@mui/material"
import { match, P } from "ts-pattern"
import { pipe } from "fp-ts/function"
import { map as Amap } from "fp-ts/Array"
import { match as Bmatch } from "fp-ts/boolean"
import { useRecentStockSearchesQuery } from "dicty-graphql-schema"

const CATALOG_RECENT_SEARCHES_LIMIT = 5
const SEARCH_FETCH_POLICY = "cache-and-network" as const

const PILL_BORDER_RADIUS = "9999px"
const PILL_PADDING = "6px 14px"
const PILL_FONT_SIZE = "14px"
const GAP_MEDIUM = "10px"
const FLEX_WRAP = "wrap"
const ALIGN_CENTER = "center"
const FONT_WEIGHT_MEDIUM = 500
const FONT_WEIGHT_SEMIBOLD = 600
const LINE_HEIGHT_DEFAULT = 1.4

const PRIMARY_BLUE = "#3182ce"
const SELECTED_BG = "#ebf8ff"
const SELECTED_TEXT = "#1a56db"

const UNSELECTED_BG = "#ffffff"
const UNSELECTED_HOVER_BG = "#f7fafc"
const UNSELECTED_BORDER = "#cbd5e0"
const UNSELECTED_TEXT = "#2d3748"

type RecentSearchPillStyle = {
  backgroundColor: string
  borderColor: string
  hoverBackgroundColor: string
  labelColor: string
  labelFontWeight: number
}

const UNSELECTED_PILL_STYLE: RecentSearchPillStyle = {
  backgroundColor: UNSELECTED_BG,
  borderColor: UNSELECTED_BORDER,
  hoverBackgroundColor: UNSELECTED_HOVER_BG,
  labelColor: UNSELECTED_TEXT,
  labelFontWeight: FONT_WEIGHT_MEDIUM,
}

const SELECTED_PILL_STYLE: RecentSearchPillStyle = {
  backgroundColor: SELECTED_BG,
  borderColor: PRIMARY_BLUE,
  hoverBackgroundColor: SELECTED_BG,
  labelColor: SELECTED_TEXT,
  labelFontWeight: FONT_WEIGHT_SEMIBOLD,
}

type CatalogRecentSearchesProperties = {
  /** Currently active search term in the catalog, used to highlight a matching recent search pill. */
  activeQuery?: string
  /** Callback invoked with the selected query string when a recent search pill is clicked. */
  onSelectSearch: (query: string) => void
}

/**
 * Resolves the visual style tokens for a recent search pill based on whether
 * its query matches the currently active catalog search term.
 *
 * @param isSelected - Whether the pill's query matches the active search term.
 * @returns The `RecentSearchPillStyle` for the pill.
 */
const getRecentSearchPillStyle = (isSelected: boolean): RecentSearchPillStyle =>
  pipe(
    isSelected,
    Bmatch(
      () => UNSELECTED_PILL_STYLE,
      () => SELECTED_PILL_STYLE,
    ),
  )

/**
 * Displays up to the 5 most recent stock searches from `RecentStockSearches`
 * as clickable pills below the catalog search input, styled to match the
 * catalog filter pills.
 *
 * @param properties - Active query string and selection callback.
 * @returns A row of recent search pills, or an empty fragment when no recent searches exist.
 */
const CatalogRecentSearches = ({
  activeQuery = "",
  onSelectSearch,
}: CatalogRecentSearchesProperties) => {
  const result = useRecentStockSearchesQuery({
    variables: { limit: CATALOG_RECENT_SEARCHES_LIMIT },
    fetchPolicy: SEARCH_FETCH_POLICY,
  })

  return match(result)
    .with(
      {
        data: {
          recentStockSearches: P.select(
            P.when((searches) => searches.length > 0),
          ),
        },
      },
      (searches) => (
        <Box
          sx={{
            display: "flex",
            alignItems: ALIGN_CENTER,
            flexWrap: FLEX_WRAP,
            gap: GAP_MEDIUM,
            mb: "16px",
          }}>
          <Typography
            component="span"
            sx={{
              fontSize: PILL_FONT_SIZE,
              fontWeight: FONT_WEIGHT_MEDIUM,
              color: "#718096",
              lineHeight: LINE_HEIGHT_DEFAULT,
            }}>
            Recent searches:
          </Typography>
          <Box
            sx={{
              display: "flex",
              alignItems: ALIGN_CENTER,
              flexWrap: FLEX_WRAP,
              gap: GAP_MEDIUM,
            }}>
            {pipe(
              searches,
              Amap(({ query }) => {
                const pillStyle = getRecentSearchPillStyle(
                  activeQuery === query,
                )
                return (
                  <ButtonBase
                    key={query}
                    onClick={() => onSelectSearch(query)}
                    sx={{
                      margin: 0,
                      padding: PILL_PADDING,
                      borderRadius: PILL_BORDER_RADIUS,
                      border: "1.5px solid",
                      backgroundColor: pillStyle.backgroundColor,
                      borderColor: pillStyle.borderColor,
                      transition: "all 0.2s",
                      cursor: "pointer",
                      "&:hover": {
                        backgroundColor: pillStyle.hoverBackgroundColor,
                      },
                    }}>
                    <Typography
                      component="span"
                      sx={{
                        fontSize: PILL_FONT_SIZE,
                        color: pillStyle.labelColor,
                        fontWeight: pillStyle.labelFontWeight,
                        lineHeight: LINE_HEIGHT_DEFAULT,
                      }}>
                      {query}
                    </Typography>
                  </ButtonBase>
                )
              }),
            )}
          </Box>
        </Box>
      ),
    )
    .otherwise(() => <></>)
}

export { CatalogRecentSearches, CATALOG_RECENT_SEARCHES_LIMIT }
export type { CatalogRecentSearchesProperties }
