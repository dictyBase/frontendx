import { useState } from "react"
import Dialog from "@mui/material/Dialog"
import { CreatableStrainText } from "./CreatableStrainText"
import { DepositorForm } from "./DepositorForm"

type AuthorizedEmptyDepositorProperties = {
  /** Strain ID */
  id: string
}

/**
 * Renders a Create button for an empty Depositor row that opens the
 * Depositor Search Dialog (`DepositorForm`).
 *
 * @param properties - Strain ID.
 * @returns The rendered AuthorizedEmptyDepositor component.
 */
const AuthorizedEmptyDepositor = ({
  id,
}: AuthorizedEmptyDepositorProperties) => {
  const [isOpen, setIsOpen] = useState(false)

  const handleClose = () => {
    setIsOpen(false)
  }

  return (
    <>
      <CreatableStrainText setIsCreating={setIsOpen} />
      <Dialog open={isOpen} onClose={handleClose} fullWidth maxWidth="sm">
        <DepositorForm id={id} setOpen={setIsOpen} />
      </Dialog>
    </>
  )
}

export { AuthorizedEmptyDepositor, type AuthorizedEmptyDepositorProperties }
