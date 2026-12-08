import { Suspense } from "react"
import { CircularProgress, Grid, GridSize } from "@mui/material"
import { PhenotypeLeftPanel } from "./PhenotypeLeftPanel"
import { PublicationReferencePanel } from "./PublicationReferencePanel"

const gridItemSizingLeft: { [key: string]: GridSize } = {
  xs: 5,
  sm: 5,
  md: 5,
  lg: 5,
  xl: 5,
}

const gridItemSizingRight: { [key: string]: GridSize } = {
  xs: 7,
  sm: 7,
  md: 7,
  lg: 7,
  xl: 7,
}

/**
 * Renders the two-column content layout for the Add Phenotype dialog,
 * containing the ontology-backed phenotype/environment/assay fields on the left
 * and the publication reference lookup panel on the right.
 *
 * @returns The rendered AddPhenotypeFormContent component.
 */
const AddPhenotypeFormContent = () => (
  <Grid container direction="row" spacing={2} wrap="nowrap">
    <Grid {...gridItemSizingLeft} item>
      <Suspense fallback={<CircularProgress size={20} />}>
        <PhenotypeLeftPanel />
      </Suspense>
    </Grid>
    <Grid sx={{ width: "20rem" }} {...gridItemSizingRight} item>
      <PublicationReferencePanel />
    </Grid>
  </Grid>
)

export { AddPhenotypeFormContent }
