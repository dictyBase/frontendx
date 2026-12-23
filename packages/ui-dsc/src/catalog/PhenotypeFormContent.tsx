import { Suspense } from "react"
import { CircularProgress, Grid, GridSize } from "@mui/material"
import { PhenotypeLeftPanel } from "./PhenotypeLeftPanel"
import { PublicationReferencePanel } from "./PublicationReferencePanel"

const gridItemSizingLeft: { [key: string]: GridSize } = {
  xs: 6,
  sm: 6,
  md: 6,
  lg: 6,
  xl: 6,
}

const gridItemSizingRight: { [key: string]: GridSize } = {
  xs: 6,
  sm: 6,
  md: 6,
  lg: 6,
  xl: 6,
}

/**
 * Renders the two-column content layout for the Phenotype dialog,
 * containing the ontology-backed phenotype/environment/assay fields on the left
 * and the publication reference lookup panel on the right.
 *
 * @returns The rendered PhenotypeFormContent component.
 */
const PhenotypeFormContent = () => (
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

export { PhenotypeFormContent }
