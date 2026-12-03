import { ChangeEvent } from "react"
import { Theme } from "@mui/material/styles"
import Box from "@mui/material/Box"
import Grid from "@mui/material/Grid"
import Tabs from "@mui/material/Tabs"
import Tab from "@mui/material/Tab"
import Typography from "@mui/material/Typography"
import Alert from "@mui/material/Alert"
import { match } from "ts-pattern"
import { StrainAvailableDisplay } from "stock-center/src/components/StrainAvailableDisplay"
import { StrainCartItem } from "../types"

const a11yProperties = (index: number) => ({
  id: `strain-details-tab-${index}`,
  "aria-controls": `strain-details-tabpanel-${index}`,
})

const tabSx = (theme: Theme) => ({
  "&:not(:first-of-type)": {
    marginLeft: "5px",
  },
  opacity: 0.7,
  borderBottomWidth: 0,
  color: theme.palette.primary.contrastText,
  "&.Mui-selected": {
    color: theme.palette.primary.contrastText,
    background: "#f4f6f8",
    boxShadow: theme.shadows[4],
    opacity: 1,
  },
})

type EditableStrainDetailsCardHeaderProperties = {
  /** Active tab index */
  value: number
  /** Callback invoked when switching tabs */
  handleChange: (event: ChangeEvent<{}>, value: number) => void
  /** Number of phenotypes associated with the strain */
  phenotypeLength: number
  /** Cart data for the strain */
  cartData: StrainCartItem
}

/**
 * EditableStrainDetailsCardHeader always displays both the "Strain Details"
 * and "Phenotypes" tabs on the editable strain details page, even when a
 * strain currently has 0 phenotypes.
 *
 * @param properties - Active tab value, change handler, phenotype count, and cart data.
 * @returns The rendered EditableStrainDetailsCardHeader component.
 */
const EditableStrainDetailsCardHeader = ({
  value,
  handleChange,
  phenotypeLength,
  cartData,
}: EditableStrainDetailsCardHeaderProperties) => (
  <Grid item xs={12}>
    <Grid container justifyContent="space-between" alignItems="center">
      <Grid item>
        <Tabs
          value={value}
          onChange={handleChange}
          sx={{ "& .MuiTabs-indicator": { display: "none" } }}
          aria-label="strain details tabs">
          <Tab
            sx={tabSx}
            label={<Typography variant="body1">Strain Details</Typography>}
            {...a11yProperties(0)}
          />
          <Tab
            sx={tabSx}
            label={
              <Typography variant="body1">
                Phenotypes
                <Box
                  component="span"
                  sx={{
                    background: "info.dark",
                    borderRadius: "0.8em",
                    color: "#ffffff",
                    display: "inline-block",
                    fontWeight: 700,
                    fontSize: "0.8rem",
                    marginLeft: "5px",
                    textAlign: "center",
                    width: "1.5em",
                  }}>
                  {phenotypeLength}
                </Box>
              </Typography>
            }
            {...a11yProperties(1)}
          />
        </Tabs>
      </Grid>
      <Grid item>
        {match(cartData.in_stock)
          .with(true, () => <StrainAvailableDisplay cartData={cartData} />)
          .with(false, () => (
            <Alert
              sx={{ "& .MuiAlert-message": { padding: "0px" } }}
              icon={false}
              severity="error">
              Currently unavailable at the DSC
            </Alert>
          ))
          .exhaustive()}
      </Grid>
    </Grid>
  </Grid>
)

export {
  EditableStrainDetailsCardHeader,
  type EditableStrainDetailsCardHeaderProperties,
}
