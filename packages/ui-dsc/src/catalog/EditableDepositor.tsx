import { useState } from "react"
import Stack from "@mui/material/Stack"
import Button from "@mui/material/Button"
import Dialog from "@mui/material/Dialog"
import { DepositorForm } from "./DepositorForm"

type EditableDepositorProperties = {
  /** Strain ID */
  id: string
  /** Formatted depositor full name */
  depositorName: string
}

/**
 * Renders the current depositor name along with a single Edit button
 * that opens the Depositor Search Dialog (`DepositorForm`).
 *
 * @param properties - Strain ID and current depositor display name.
 * @returns The rendered EditableDepositor component.
 */
const EditableDepositor = ({
  id,
  depositorName,
}: EditableDepositorProperties) => {
  const [isOpen, setIsOpen] = useState(false)

  const handleOpen = () => {
    setIsOpen(true)
  }

  const handleClose = () => {
    setIsOpen(false)
  }

  return (
    <>
      <Stack
        direction="row"
        spacing={1}
        justifyContent="space-between"
        alignContent="center">
        <Stack justifyContent="center" alignItems="center">
          {depositorName}
        </Stack>
        <Button
          variant="contained"
          color="primary"
          disabled
          onClick={handleOpen}>
          Edit
        </Button>
      </Stack>
      <Dialog open={isOpen} onClose={handleClose} fullWidth maxWidth="sm">
        <DepositorForm id={id} setOpen={setIsOpen} />
      </Dialog>
    </>
  )
}

export { EditableDepositor, type EditableDepositorProperties }
