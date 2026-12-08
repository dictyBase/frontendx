import { useEffect, useState } from "react"
import { Ord as sOrd } from "fp-ts/string"
import { pipe } from "fp-ts/function"
import { contramap, Ord } from "fp-ts/lib/Ord"
import { sort, map, match as Amatch } from "fp-ts/Array"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"
import { Grid, Paper, Stack, Typography, Button, Dialog } from "@mui/material"
import ControlPointIcon from "@mui/icons-material/ControlPoint"
import { Phenotype } from "dicty-graphql-schema"
import { StrainPhenotypeListHeader } from "./StrainPhenotypeListHeader"
import { StrainPhenotypeListItem } from "./StrainPhenotypeListItem"
import { AddPhenotypeForm } from "./AddPhenotypeForm"
import {
  OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

type EditableStrainPhenotypeListProperties = {
  /** Strain ID */
  strainId: string
  /** List of phenotypes associated with the strain */
  phenotypes: Array<Phenotype>
}

const byPhenotype: Ord<Phenotype> = pipe(
  sOrd,
  contramap((phenotype) => phenotype.phenotype),
)

/**
 * EditableStrainPhenotypeList displays the list of phenotypes for a strain
 * in the editable view, or a prominent empty-state call-to-action to add a
 * phenotype when the strain currently has none.
 *
 * @param properties - Strain ID and phenotypes array.
 * @returns The rendered EditableStrainPhenotypeList component.
 */
const EditableStrainPhenotypeList = ({
  strainId,
  phenotypes,
}: EditableStrainPhenotypeListProperties) => {
  const [isOpen, setIsOpen] = useState(false)

  useEffect(
    () =>
      pipe(
        fromMount(() => {
          preloadOntologyOptions(getOntologyJsonUrl(OntologyFile.PHENOTYPES))
          preloadOntologyOptions(getOntologyJsonUrl(OntologyFile.ENVIRONMENT))
          preloadOntologyOptions(getOntologyJsonUrl(OntologyFile.ASSAY))
        }),
        runIO,
      ),
    [],
  )

  const handleClick = () => {
    setIsOpen(true)
  }
  const handleClose = () => {
    setIsOpen(false)
  }
  return (
    <Paper sx={{ width: "100%" }}>
      {pipe(
        phenotypes,
        Amatch(
          () => (
            <Stack
              direction="column"
              alignItems="center"
              justifyContent="center"
              spacing={2}
              sx={{ py: 6, px: 3 }}>
              <Typography variant="h3" color="textSecondary">
                No phenotypes have been added to this strain yet.
              </Typography>
              <Button
                color="primary"
                variant="contained"
                size="large"
                startIcon={<ControlPointIcon />}
                onClick={handleClick}>
                Add Phenotype
              </Button>
            </Stack>
          ),
          (nonEmptyPhenotypes) => (
            <>
              <StrainPhenotypeListHeader />
              {pipe(
                nonEmptyPhenotypes,
                sort(byPhenotype),
                map((phenotype) => (
                  <StrainPhenotypeListItem
                    key={phenotype.phenotype}
                    data={phenotype}
                  />
                )),
              )}
              <Grid container sx={{ padding: "0.25rem" }}>
                <Grid item>
                  <Button
                    color="primary"
                    variant="contained"
                    startIcon={<ControlPointIcon />}
                    onClick={handleClick}>
                    Add Phenotype
                  </Button>
                </Grid>
              </Grid>
            </>
          ),
        ),
      )}
      <Dialog open={isOpen} onClose={handleClose}>
        <AddPhenotypeForm setOpen={setIsOpen} strainId={strainId} />
      </Dialog>
    </Paper>
  )
}

export {
  EditableStrainPhenotypeList,
  type EditableStrainPhenotypeListProperties,
}
