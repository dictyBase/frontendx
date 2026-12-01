import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { match as Bmatch } from "fp-ts/boolean"
import { pipe } from "fp-ts/function"
import { MatchFieldIcon } from "./MatchFieldIcon"
import {
  matchFieldLabel,
  isExcludedMatchField,
  type CatalogListItemMatch,
} from "./catalogListItemData"
import { formatFormattedString } from "../utils/formatFormattedString"

const TEXT_SECONDARY_COLOR = "#4a5568"

type CatalogListItemMatchFooterProperties = {
  /** The search match this footer describes. */
  match: CatalogListItemMatch
}

/**
 * Renders the matched search field, its matched value (quoted, unless the
 * field is excluded from display), and the relevance score. Shown below the
 * body of a {@link CatalogListItem} when it was produced from a search
 * result.
 *
 * @param match - The field, matched value, and score to render.
 */
const CatalogListItemMatchFooter = ({
  match,
}: CatalogListItemMatchFooterProperties) => {
  const { field, displayText } = match

  return (
    <Box
      sx={{
        borderTop: 1,
        borderColor: "#e2e8f0",
        px: "8px",
        pt: "5px",
        pb: "6px",
      }}>
      <Stack direction="row" alignItems="center" gap="4px" flexWrap="wrap">
        <MatchFieldIcon
          field={field}
          sx={{ fontSize: "1rem", color: TEXT_SECONDARY_COLOR }}
        />
        <Typography
          component="span"
          sx={{
            fontWeight: 700,
            fontSize: "0.8rem",
            color: TEXT_SECONDARY_COLOR,
            lineHeight: 1.6,
          }}>
          Matches {matchFieldLabel(field)}
        </Typography>
        {pipe(
          isExcludedMatchField(field),
          Bmatch(
            () => (
              <Typography
                component="span"
                sx={{
                  fontStyle: "italic",
                  color: TEXT_SECONDARY_COLOR,
                  fontSize: "0.8rem",
                  lineHeight: 1.6,
                }}>
                “{formatFormattedString(displayText)}”
              </Typography>
            ),
            () => <></>,
          ),
        )}
      </Stack>
    </Box>
  )
}

export { CatalogListItemMatchFooter }
export type { CatalogListItemMatchFooterProperties }
