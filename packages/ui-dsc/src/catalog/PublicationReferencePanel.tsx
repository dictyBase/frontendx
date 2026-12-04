import { Grid } from "@mui/material"
import { PhenotypeReferenceField } from "./PhenotypeReferenceField"
import { PhenotypeReferenceDetails } from "./PhenotypeReferenceDetails"

/**
 * PublicationReferencePanel renders the publication ID input field and live
 * publication search details preview.
 *
 * @returns The rendered PublicationReferencePanel component.
 */
const PublicationReferencePanel = () => (
  <Grid container direction="column" spacing={2}>
    <Grid item>
      <PhenotypeReferenceField />
    </Grid>
    <Grid item>
      <PhenotypeReferenceDetails />
    </Grid>
  </Grid>
)

export { PublicationReferencePanel }
