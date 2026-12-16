import { useState } from "react"
import Dialog from "@mui/material/Dialog"
import { CreatableStrainText } from "./CreatableStrainText"
import { CreatingPublicationForm } from "./CreatingPublicationForm"

type AuthorizedEmptyPublicationListProperties = {
  /** Strain ID */
  id: string
}

/**
 * Renders a single Create button for an empty Reference(s) row that opens the
 * Reference Editor Dialog (`CreatingPublicationForm`).
 *
 * @param properties - Strain ID.
 * @returns The rendered AuthorizedEmptyPublicationList component.
 */
const AuthorizedEmptyPublicationList = ({
  id,
}: AuthorizedEmptyPublicationListProperties) => {
  const [isOpen, setIsOpen] = useState(false)

  const handleClose = () => {
    setIsOpen(false)
  }

  return (
    <>
      <CreatableStrainText setIsCreating={setIsOpen} />
      <Dialog open={isOpen} onClose={handleClose} fullWidth maxWidth="sm">
        <CreatingPublicationForm
          id={id}
          publications={[]}
          setOpen={setIsOpen}
        />
      </Dialog>
    </>
  )
}

export {
  AuthorizedEmptyPublicationList,
  type AuthorizedEmptyPublicationListProperties,
}
