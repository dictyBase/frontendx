import type { FC } from "react"
import { pipe, flow, flip } from "fp-ts/function"
import {
  replace as Sreplace,
  toLowerCase as StoLowerCase,
  Eq as SEq,
  isEmpty as SisEmpty,
} from "fp-ts/string"
import {
  fromPredicate as OfromPredicate,
  filter as Ofilter,
  map as Omap,
  getOrElse as OgetOrElse,
} from "fp-ts/Option"
import { map as Amap } from "fp-ts/Array"
import { elem as Setelem } from "fp-ts/Set"
import { not } from "fp-ts/Predicate"
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Box,
  Stack,
  Typography,
  Link as MuiLink,
} from "@mui/material"
import { Link, useLocation } from "react-router-dom"
import { match } from "ts-pattern"
import { StockEntityType } from "dicty-graphql-schema"
import type { StockSearchResult } from "dicty-graphql-schema"
import { capitalizeFirstCharacter } from "../utils/stringCapitalizations"
import type { CatalogItem } from "../types"
import { abbreviateStringToLength } from "../utils/abbreviateStringToLength"
import { formatFormattedString } from "../utils/formatFormattedString"
import {
  STRAIN_BADGE_COLOR,
  STRAIN_BADGE_BG,
  STRAIN_BADGE_BORDER,
  PLASMID_BADGE_COLOR,
  PLASMID_BADGE_BG,
  PLASMID_BADGE_BORDER,
  STRAINS_PATH,
  PLASMIDS_PATH,
} from "./constants"

const SUMMARY_MAX_LENGTH = 120

const TABLE_HEAD_ROW_SX = {
  transition: "all 0.15s",
  "&:hover": {
    backgroundColor: "#f7fafc",
  },
} as const

const TABLE_BODY_ROW_SX = {
  transition: "all 0.15s",
  "&.MuiTableRow-hover:hover": {
    backgroundColor: "#f7fafc",
  },
} as const

const TABLE_HEAD_CELL_SX = {
  backgroundColor: "#f5f7fa",
  padding: "16px 20px",
  fontSize: "13px",
  fontWeight: 500,
  color: "#4a5568",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  borderBottomColor: "#e2e8f0",
  borderBottomWidth: "2px",
} as const

const TABLE_BODY_CELL_SX = {
  padding: "20px",
  fontSize: "14px",
  color: "#4a5568",
  borderBottomColor: "#f1f3f5",
} as const

const normalizeMatchField = flow(
  Sreplace("_", " "),
  StoLowerCase,
  capitalizeFirstCharacter,
)

const excludedFieldValues = new Set(["SUMMARY", "PUBLIC_NOTE"])

// eslint-disable-next-line unicorn/prevent-abbreviations
type curriedElemReturn = (a: string) => (set: Set<string>) => boolean

const isExcluded = flip(Setelem(SEq) as curriedElemReturn)(excludedFieldValues)

const getMatchingFieldValue = (field: string, displayText: string) =>
  pipe(
    field,
    OfromPredicate(not(SisEmpty)),
    Ofilter(not(isExcluded)),
    Omap(() => `: ${displayText}`),
    OgetOrElse(() => ""),
  )

type EntityBadgeProperties = {
  /** Entity type of the stock result (strain or plasmid). */
  entity: StockEntityType
}

/**
 * Renders a small coloured pill indicating the stock entity type.
 *
 * @param entity - The `StockEntityType` value to display.
 */
const EntityBadge = ({ entity }: EntityBadgeProperties) => {
  const { color, bg, border, label } = match(entity)
    .with(StockEntityType.Strain, () => ({
      color: STRAIN_BADGE_COLOR,
      bg: STRAIN_BADGE_BG,
      border: STRAIN_BADGE_BORDER,
      label: "Strain",
    }))
    .with(StockEntityType.Plasmid, () => ({
      color: PLASMID_BADGE_COLOR,
      bg: PLASMID_BADGE_BG,
      border: PLASMID_BADGE_BORDER,
      label: "Plasmid",
    }))
    .otherwise(() => ({
      color: STRAIN_BADGE_COLOR,
      bg: STRAIN_BADGE_BG,
      border: STRAIN_BADGE_BORDER,
      label: "Stock",
    }))

  return (
    <Box
      component="span"
      sx={{
        display: "inline-block",
        flexShrink: 0,
        fontSize: "0.65rem",
        fontWeight: 700,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        px: "6px",
        py: "2px",
        borderRadius: "4px",
        color,
        backgroundColor: bg,
        border: `1px solid ${border}`,
        lineHeight: 1.4,
        whiteSpace: "nowrap",
      }}>
      {label}
    </Box>
  )
}

/**
 * Returns the URL path segment (`"strains"` or `"plasmids"`) for a given entity type.
 *
 * @param entity - The `StockEntityType` of the search result.
 * @returns The route path segment used to navigate to the item detail page.
 */
const toItemPath = (entity: StockEntityType): string =>
  match(entity)
    .with(StockEntityType.Strain, () => STRAINS_PATH)
    .with(StockEntityType.Plasmid, () => PLASMIDS_PATH)
    .with(StockEntityType.All, () => STRAINS_PATH)
    .exhaustive()

/**
 * Converts a `StockSearchResult` to a `CatalogItem` so it can be passed to
 * action components (e.g. `AddToCartButtonHandler`) that expect the standard
 * catalog item shape.
 *
 * Strain results use `strain_label` (falling back to `display_text`) as the
 * `label` field. Plasmid results use `display_text` as the `name` field.
 *
 * @param result - The search result to convert.
 * @returns A `CatalogItem` (`StrainItem` or `PlasmidItem`) with all required fields.
 */
const toStockCatalogItem = (result: StockSearchResult): CatalogItem =>
  match(result)
    .with({ entity: StockEntityType.Strain }, (r) => ({
      __typename: "Strain" as const,
      id: r.id,
      label: r.stock_label,
      summary: r.summary,
      in_stock: r.in_stock,
    }))
    .with({ entity: StockEntityType.Plasmid }, (r) => ({
      __typename: "Plasmid" as const,
      id: r.id,
      name: r.stock_label,
      summary: r.summary,
      in_stock: r.in_stock,
    }))
    .otherwise((r) => ({
      __typename: "Strain" as const,
      id: r.id,
      label: r.stock_label,
      summary: r.summary,
      in_stock: r.in_stock,
    }))

/**
 * Renders a single table row for a `StockSearchResult`.
 *
 * @param ActionComponent - Component rendered in the action cell; receives the
 *   result converted to a `CatalogItem`.
 * @param result - The search result to render.
 * @returns A `<TableRow>` element.
 */
const renderResultRow =
  (ActionComponent: FC<{ item: CatalogItem }>, fromPath: string) =>
  // eslint-disable-next-line react/function-component-definition
  (result: StockSearchResult) => {
    const { id, entity, summary, field, display_text, stock_label } = result
    const path = toItemPath(entity)
    const catalogItem = toStockCatalogItem(result)

    return (
      <TableRow key={`search-result-${id}`} hover sx={TABLE_BODY_ROW_SX}>
        <TableCell sx={TABLE_BODY_CELL_SX}>
          <Stack direction="row" gap="20px" alignItems="center">
            <Box>
              <EntityBadge entity={entity} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <MuiLink
                component={Link}
                to={`/${path}/${id}`}
                state={{ from: fromPath }}
                sx={{
                  display: "block",
                  color: "#004080",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: "15px",
                  lineHeight: 1.4,
                  wordBreak: "break-word",
                  "&:hover": {
                    textDecoration: "underline",
                    color: "#2c5282",
                  },
                }}>
                {formatFormattedString(stock_label)}
              </MuiLink>
              <Typography
                sx={{
                  fontSize: "0.75rem",
                  color: "#718096",
                  mt: "1px",
                  lineHeight: 1.6,
                }}>
                {id}
              </Typography>
            </Box>
          </Stack>
        </TableCell>
        <TableCell
          sx={{
            ...TABLE_BODY_CELL_SX,
            lineHeight: 1.6,
            wordBreak: "break-word",
          }}>
          <Typography
            variant="caption"
            sx={{
              fontSize: "12px",
              color: "#718096",
              fontWeight: 600,
            }}>{`${normalizeMatchField(field)}`}</Typography>
          {formatFormattedString(getMatchingFieldValue(field, display_text))}
        </TableCell>
        <TableCell sx={{ ...TABLE_BODY_CELL_SX, lineHeight: 1.6 }}>
          {pipe(
            summary,
            abbreviateStringToLength(SUMMARY_MAX_LENGTH),
            formatFormattedString,
          )}
        </TableCell>
        <TableCell sx={{ ...TABLE_BODY_CELL_SX, textAlign: "center" }}>
          <ActionComponent item={catalogItem} />
        </TableCell>
      </TableRow>
    )
  }

type SearchResultsTableProperties = {
  /** Array of stock search results to display in the table. */
  results: Array<StockSearchResult>
  /**
   * Component rendered in the action cell of each row.
   * Receives the result converted to a `CatalogItem`.
   * Typically `AddToCartButtonHandler`.
   */
  actionComponent: FC<{ item: CatalogItem }>
}

/**
 * Displays a scrollable table of stock search results returned by the
 * `searchStocks` query. Each row shows an entity-type badge, a link to the
 * item detail page, the stock ID, a truncated summary, and an action cell
 * rendered by the provided `actionComponent`.
 *
 * @param results - The `StockSearchResult` items to render.
 * @param actionComponent - Component for the action cell (e.g. add-to-cart button).
 */
const SearchResultsTable = ({
  results,
  actionComponent,
}: SearchResultsTableProperties) => {
  const { pathname, search } = useLocation()
  const fromPath = `${pathname}${search}`

  return (
    <TableContainer
      sx={{
        maxHeight: "700px",
        overflowY: "auto",
        backgroundColor: "white",
        borderRadius: "12px",
        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
      }}>
      <Table stickyHeader sx={{ tableLayout: "fixed" }}>
        <TableHead
          sx={{
            backgroundColor: "#e3f3ff",
            position: "sticky",
            top: 0,
            zIndex: 2,
          }}>
          <TableRow sx={TABLE_HEAD_ROW_SX}>
            <TableCell sx={TABLE_HEAD_CELL_SX}>Stock</TableCell>
            <TableCell sx={TABLE_HEAD_CELL_SX}>Matching Field</TableCell>
            <TableCell sx={{ ...TABLE_HEAD_CELL_SX, width: "40%" }}>
              Summary
            </TableCell>
            <TableCell
              sx={{ ...TABLE_HEAD_CELL_SX, width: "10%", textAlign: "center" }}
            />
          </TableRow>
        </TableHead>
        <TableBody>
          {pipe(results, Amap(renderResultRow(actionComponent, fromPath)))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export { SearchResultsTable, toStockCatalogItem }
export type { SearchResultsTableProperties }
