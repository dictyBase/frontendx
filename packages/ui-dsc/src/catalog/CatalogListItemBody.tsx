import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { formatFormattedString } from "../utils/formatFormattedString"

type CatalogListItemBodyProperties = {
  /** Stock summary/description. */
  summary: string
}

/**
 * Renders the body of a {@link CatalogListItem}: its formatted summary.
 *
 * @param summary - The stock summary/description.
 */
const CatalogListItemBody = ({ summary }: CatalogListItemBodyProperties) => (
  <Box sx={{ py: "12px", px: "20px" }}>
    <Typography
      variant="body1"
      sx={{
        fontSize: "14px",
        color: "#4a5568",
        lineHeight: 1.6,
        my: "7px",
        mb: "3px",
      }}>
      {formatFormattedString(summary)}
    </Typography>
  </Box>
)

export { CatalogListItemBody }
export type { CatalogListItemBodyProperties }
