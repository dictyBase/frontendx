import Grid from "@mui/material/Grid"
import List from "@mui/material/List"
import ListItem from "@mui/material/ListItem"
import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"

type StrainPhenotypeListHeaderProperties = {
  /** Whether to reserve an Actions column for editable rows */
  editable?: boolean
}

/**
 * PhenotypeListHeader contains the list of headers at the
 * top of the phenotype display.
 *
 * @param properties - Optional flag indicating editable mode with an Actions column.
 * @returns The rendered StrainPhenotypeListHeader component.
 */
const StrainPhenotypeListHeader = ({
  editable = false,
}: StrainPhenotypeListHeaderProperties) => {
  const referenceColumns = pipe(
    editable,
    Bmatch(
      () => 3,
      () => 2,
    ),
  )

  const phenotypeColumns = pipe(
    editable,
    Bmatch(
      () => 3,
      () => 2,
    ),
  )

  return (
    <List sx={{ padding: 0 }}>
      <ListItem
        sx={{
          borderBottom: "1px solid #888",
          backgroundColor: "#f4f6f8",
          color: "#525f7f",
          fontWeight: 600,
        }}>
        <Grid container spacing={0} alignItems="center">
          <Grid item xs={phenotypeColumns}>
            Phenotype
          </Grid>
          <Grid item xs={3}>
            Notes
          </Grid>
          <Grid item xs={3}>
            Assay & Environment
          </Grid>
          <Grid item xs={referenceColumns}>
            Reference(s)
          </Grid>
          {pipe(
            editable,
            Bmatch(
              () => <></>,
              () => (
                <Grid item xs={2} sx={{ textAlign: "right" }}>
                  Actions
                </Grid>
              ),
            ),
          )}
        </Grid>
      </ListItem>
    </List>
  )
}

export { StrainPhenotypeListHeader, type StrainPhenotypeListHeaderProperties }
