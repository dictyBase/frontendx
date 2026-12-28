import { Link } from "react-router-dom"
import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"
import {
  fromNullable as OfromNullable,
  isSome,
  match as Omatch,
} from "fp-ts/Option"
import Button from "@mui/material/Button"
import Grid from "@mui/material/Grid"
import Stack from "@mui/material/Stack"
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
  /** Optional callback triggered when the Delete action is clicked */
  onDelete?: (phenotype: Phenotype) => void
  /** Whether the Edit and Delete action buttons are disabled */
  disabled?: boolean
}

/**
 * PhenotypeListItem handles the display of an individual
 * row of phenotype data, optionally rendering Edit and Delete action buttons
 * in an Actions column when `onEdit` or `onDelete` callbacks are provided.
 *
 * @param properties - Phenotype record, optional edit/delete handlers, and disabled flag.
 * @returns The rendered StrainPhenotypeListItem component.
 */
const StrainPhenotypeListItem = ({
  data,
  onEdit,
  onDelete,
  disabled = false,
}: StrainPhenotypeListItemProperties) => {
  const onEditOption = OfromNullable(onEdit)
  const onDeleteOption = OfromNullable(onDelete)
  const hasActions = isSome(onEditOption) || isSome(onDeleteOption)

  const phenotypeColumns = pipe(
    hasActions,
    Bmatch(
      () => 3,
      () => 2,
    ),
  )

  const referenceColumns = pipe(
    hasActions,
    Bmatch(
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
        <Grid item xs={phenotypeColumns} sx={itemStyle}>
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
          hasActions,
          Bmatch(
            () => <></>,
            () => (
              <Grid item xs={2}>
                <Stack direction="row" spacing={1} justifyContent="flex-end">
                  {pipe(
                    onEditOption,
                    Omatch(
                      () => <></>,
                      (handleEdit) => (
                        <Button
                          size="small"
                          variant="contained"
                          color="primary"
                          aria-label={`Edit ${data.phenotype}`}
                          disabled={disabled}
                          onClick={() => handleEdit(data)}>
                          Edit
                        </Button>
                      ),
                    ),
                  )}
                  {pipe(
                    onDeleteOption,
                    Omatch(
                      () => <></>,
                      (handleDelete) => (
                        <Button
                          size="small"
                          variant="contained"
                          color="error"
                          aria-label={`Delete ${data.phenotype}`}
                          disabled={disabled}
                          onClick={() => handleDelete(data)}>
                          Delete
                        </Button>
                      ),
                    ),
                  )}
                </Stack>
              </Grid>
            ),
          ),
        )}
      </Grid>
    </ListItem>
  )
}

export { StrainPhenotypeListItem, type StrainPhenotypeListItemProperties }
