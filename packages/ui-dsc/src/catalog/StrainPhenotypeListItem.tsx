import { Link } from "react-router-dom"
import { pipe } from "fp-ts/function"
import { fromNullable as OfromNullable, match as Omatch } from "fp-ts/Option"
import Button from "@mui/material/Button"
import Grid from "@mui/material/Grid"
import Typography from "@mui/material/Typography"
import ListItem from "@mui/material/ListItem"
import type { Phenotype } from "dicty-graphql-schema"
import { PublicationDisplay } from "./PublicationDisplay"
import { encodePhenotypeParameter } from "../utils/encodePhenotypeParameter"

const itemStyle = {
  paddingRight: "4px",
}

type StrainPhenotypeListItemProperties = {
  /** Phenotype data object */
  data: Phenotype
  /** Optional callback triggered when the Edit action is clicked */
  onEdit?: (phenotype: Phenotype) => void
}

/**
 * PhenotypeListItem handles the display of an individual
 * row of phenotype data, optionally rendering an Edit button when `onEdit` is provided.
 *
 * @param properties - Phenotype record and optional edit handler.
 * @returns The rendered StrainPhenotypeListItem component.
 */
const StrainPhenotypeListItem = ({
  data,
  onEdit,
}: StrainPhenotypeListItemProperties) => {
  const onEditOption = OfromNullable(onEdit)
  const referenceColumns = pipe(
    onEditOption,
    Omatch(
      () => 3,
      () => 2,
    ),
  )

  return (
    <ListItem
      sx={{
        borderBottom: "1px solid rgba(224, 224, 224, 1)",
        paddingLeft: "8px",
        paddingRight: "8px",
        "&:nth-of-type(odd)": {
          backgroundColor: "#F4F6F8",
        },
      }}>
      <Grid container spacing={0} alignItems="center">
        <Grid item xs={3} sx={itemStyle}>
          <Typography variant="body2">
            <Link
              to={`/catalog?entity=strain&q=${encodePhenotypeParameter(
                data.phenotype,
              )}`}>
              {data.phenotype}
            </Link>
          </Typography>
        </Grid>
        <Grid item xs={3} sx={itemStyle}>
          <Typography variant="body2">{data.note}</Typography>
        </Grid>
        <Grid item xs={3} sx={itemStyle}>
          <Typography variant="body2">
            {data.assay && (
              <span>
                <strong>Assay: </strong>
                {data.assay}
                <br />
              </span>
            )}
            {data.environment && (
              <span>
                <strong>Environment: </strong>
                {data.environment}
              </span>
            )}
          </Typography>
        </Grid>
        <Grid item xs={referenceColumns} sx={itemStyle}>
          <Typography component="span" variant="body2">
            {data.publication && (
              <PublicationDisplay publication={data.publication} />
            )}
          </Typography>
        </Grid>
        {pipe(
          onEditOption,
          Omatch(
            () => <></>,
            (handleEdit) => (
              <Grid item xs={1} sx={{ textAlign: "right" }}>
                <Button
                  size="small"
                  variant="contained"
                  color="primary"
                  aria-label={`Edit ${data.phenotype}`}
                  onClick={() => handleEdit(data)}>
                  Edit
                </Button>
              </Grid>
            ),
          ),
        )}
      </Grid>
    </ListItem>
  )
}

export { StrainPhenotypeListItem, type StrainPhenotypeListItemProperties }
