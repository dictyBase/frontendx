import { Box, Chip, Stack, Typography } from "@mui/material"
import { Link as RouterLink } from "react-router-dom"
import { match, P } from "ts-pattern"
import { pipe } from "fp-ts/function"
import { map as Amap } from "fp-ts/Array"
import { useRecentStockSearchesQuery } from "dicty-graphql-schema"
import { SEARCH_FETCH_POLICY } from "./types"

const RECENT_SEARCHES_LIMIT = 3

/**
 * Displays up to the 3 most recent stock searches from `RecentStockSearches`
 * as clickable pills linking to the catalog search page (`/catalog?q=<query>`).
 *
 * @returns A row of recent search pills, or an empty fragment when no recent searches are available.
 */
const RecentStockSearches = () => {
  const result = useRecentStockSearchesQuery({
    variables: { limit: RECENT_SEARCHES_LIMIT },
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
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="center"
          flexWrap="wrap"
          gap={1}
          sx={{ mt: 1.5 }}>
          <Typography
            component="span"
            sx={{
              fontSize: "0.825rem",
              fontWeight: 500,
              color: "#718096",
            }}>
            Recent searches:
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {pipe(
              searches,
              Amap(({ query }) => (
                <Chip
                  key={query}
                  label={query}
                  component={RouterLink}
                  to={`/catalog?q=${encodeURIComponent(query)}`}
                  clickable
                  sx={{
                    backgroundColor: "#ffffff",
                    color: "#2b6cb0",
                    border: "1px solid #bee3f8",
                    fontWeight: 600,
                    fontSize: "0.8rem",
                    "&:hover": {
                      backgroundColor: "#ebf8ff",
                      borderColor: "#90cdf4",
                    },
                  }}
                />
              )),
            )}
          </Box>
        </Stack>
      ),
    )
    .otherwise(() => <></>)
}

export { RecentStockSearches, RECENT_SEARCHES_LIMIT }
