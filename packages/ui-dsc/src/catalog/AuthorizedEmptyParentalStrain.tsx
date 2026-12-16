import { useState } from "react"
import Dialog from "@mui/material/Dialog"
import { CreatableStrainText } from "./CreatableStrainText"
import { ParentalStrainForm } from "./ParentalStrainForm"

type AuthorizedEmptyParentalStrainProperties = {
  /** Strain ID */
  id: string
}

/**
 * Renders a Create button for an empty Parental Strain row that opens the
 * Parental Strain Search Dialog (`ParentalStrainForm`).
 *
 * @param properties - Strain ID.
 * @returns The rendered AuthorizedEmptyParentalStrain component.
 */
const AuthorizedEmptyParentalStrain = ({
  id,
}: AuthorizedEmptyParentalStrainProperties) => {
  const [isOpen, setIsOpen] = useState(false)

  const handleClose = () => {
    setIsOpen(false)
  }

  return (
    <>
      <CreatableStrainText setIsCreating={setIsOpen} />
      <Dialog open={isOpen} onClose={handleClose} fullWidth maxWidth="sm">
        <ParentalStrainForm id={id} setOpen={setIsOpen} />
      </Dialog>
    </>
  )
}

export {
  AuthorizedEmptyParentalStrain,
  type AuthorizedEmptyParentalStrainProperties,
}
