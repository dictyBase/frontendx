import { Link } from "react-router-dom"
import { pipe } from "fp-ts/function"
import { fromNullable as OfromNullable, match as Omatch } from "fp-ts/Option"
import Grid from "@mui/material/Grid"
import IconButton from "@mui/material/IconButton"
import Tooltip from "@mui/material/Tooltip"
import Typography from "@mui/material/Typography"
import ListItem from "@mui/material/ListItem"
import CancelIcon from "@mui/icons-material/Cancel"
import type { Phenotype } from "dicty-graphql-schema"
import { PublicationDisplay } from "./PublicationDisplay"
import { encodePhenotypeParameter } from "../utils/encodePhenotypeParameter"

const itemStyle = {
  paddingRight: "4px",
}

type Properties = {
  /** Phenotype data object */
  data: Phenotype
  /** Optional handler invoked when the delete button is clicked */
  onDelete?: (phenotype: Phenotype) => void
}

/**
 * PhenotypeListItem handles the display of an individual
 * row of phenotype data, optionally rendering a delete action button.
 *
 * @param properties - Phenotype data and optional delete callback.
 * @returns The rendered StrainPhenotypeListItem component.
 */
const StrainPhenotypeListItem = ({ data, onDelete }: Properties) => (
  <ListItem
    sx={{
      position: "relative",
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
      <Grid
        item
        xs={3}
        sx={{
          paddingRight: pipe(
            onDelete,
            OfromNullable,
            Omatch(
              () => "4px",
              () => "32px",
            ),
          ),
        }}>
        <Typography component="span" variant="body2">
          {data.publication && (
            <PublicationDisplay publication={data.publication} />
          )}
        </Typography>
      </Grid>
    </Grid>
    {pipe(
      onDelete,
      OfromNullable,
      Omatch(
        () => <></>,
        (handleDelete) => (
          <Tooltip title="Delete phenotype">
            <IconButton
              color="error"
              size="small"
              aria-label={`Delete phenotype ${data.phenotype}`}
              onClick={() => handleDelete(data)}
              sx={{ position: "absolute", top: 4, right: 4 }}>
              <CancelIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ),
      ),
    )}
  </ListItem>
)

export { StrainPhenotypeListItem }
