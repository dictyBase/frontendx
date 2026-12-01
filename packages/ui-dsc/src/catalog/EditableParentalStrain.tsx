import { useState } from "react"
import { Link } from "react-router-dom"
import { pipe } from "fp-ts/function"
import { isEmpty as SisEmpty } from "fp-ts/string"
import { match as Bmatch } from "fp-ts/boolean"
import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import Button from "@mui/material/Button"
import Dialog from "@mui/material/Dialog"
import { ParentalStrainForm, ParentStrainSummary } from "./ParentalStrainForm"

type EditableParentalStrainProperties = {
  /** Strain ID */
  id: string
  /** Current parental strain data */
  parent: ParentStrainSummary
}

/**
 * Renders the current parental strain link along with a single Edit button
 * that opens the Parental Strain Search Dialog (`ParentalStrainForm`).
 *
 * @param properties - Strain ID and current parent strain summary.
 * @returns The rendered EditableParentalStrain component.
 */
const EditableParentalStrain = ({
  id,
  parent,
}: EditableParentalStrainProperties) => {
  const [isOpen, setIsOpen] = useState(false)

  const handleOpen = () => {
    setIsOpen(true)
  }

  const handleClose = () => {
    setIsOpen(false)
  }

  const displayLabel = pipe(
    parent.label,
    SisEmpty,
    Bmatch(
      () => parent.label,
      () => parent.id,
    ),
  )

  const displayElement = pipe(
    parent.id,
    SisEmpty,
    Bmatch(
      () => <Link to={`/strains/${parent.id}`}>{displayLabel}</Link>,
      () => <>{displayLabel}</>,
    ),
  )

  return (
    <>
      <Stack
        direction="row"
        spacing={1}
        justifyContent="space-between"
        alignContent="center">
        <Stack justifyContent="center" alignItems="center">
          {displayElement}
        </Stack>
        <Button variant="contained" color="primary" onClick={handleOpen}>
          Edit
        </Button>
      </Stack>
      <Dialog open={isOpen} onClose={handleClose} fullWidth maxWidth="sm">
        <ParentalStrainForm
          id={id}
          currentParent={parent}
          setOpen={setIsOpen}
        />
      </Dialog>
    </>
  )
}

export { EditableParentalStrain, type EditableParentalStrainProperties }
