import type { ReactNode } from "react"
import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import { CatalogEntityLabel } from "./CatalogEntityLabel"
import { AvailabilityIndicator } from "./AvailabilityIndicator"
import type { CatalogEntityType } from "./catalogListItemData"

type CatalogListItemHeaderProperties = {
  /** Whether the item is a strain or a plasmid. */
  entity: CatalogEntityType
  /** Primary display title: the strain label or the plasmid name. */
  title: string
  /** Stock id, e.g. `"DBP0000785"`. */
  id: string
  /** Whether the item is currently in stock. */
  inStock: boolean
  /** The action rendered on the right, e.g. an add-to-cart button. */
  action: ReactNode
}

/**
 * Renders the header of a {@link CatalogListItem}: the entity label on the
 * left, and the availability indicator plus the action slot on the right.
 * Tinted with the entity's accent colour.
 *
 * @param entity - Whether the item is a strain or a plasmid.
 * @param id - The stock id to display next to the entity name.
 * @param inStock - Whether the item is currently in stock.
 * @param action - The action rendered on the right, e.g. an add-to-cart button.
 */
const CatalogListItemHeader = ({
  entity,
  title,
  id,
  inStock,
  action,
}: CatalogListItemHeaderProperties) => (
  <Box
    sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "8px",
      px: "16px",
      backgroundColor: "#f5f7fa",
      borderBottom: 1,
      borderColor: "#e5e9f0",
      borderTopLeftRadius: "inherit",
      borderTopRightRadius: "inherit",
    }}>
    <CatalogEntityLabel title={title} entity={entity} id={id} />
    <Stack direction="row" alignItems="center" gap="5px">
      <AvailabilityIndicator inStock={inStock} />
      {action}
    </Stack>
  </Box>
)

export { CatalogListItemHeader }
export type { CatalogListItemHeaderProperties }
