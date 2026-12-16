import { useState } from "react"
import { pipe } from "fp-ts/function"
import { map as Amap } from "fp-ts/Array"
import Stack from "@mui/material/Stack"
import Button from "@mui/material/Button"
import Dialog from "@mui/material/Dialog"
import { PublicationDisplay } from "./PublicationDisplay"
import {
  CreatingPublicationForm,
  PublicationItem,
} from "./CreatingPublicationForm"

type EditablePublicationListProperties = {
  /** Strain ID */
  id: string
  /** List of publication references associated with the strain */
  publications: Array<PublicationItem>
}

/**
 * Renders the strain's reference publications along with a single Edit button
 * that opens the Reference Editor Dialog (`CreatingPublicationForm`).
 *
 * @param properties - Strain ID and publications array.
 * @returns The rendered EditablePublicationList component.
 */
const EditablePublicationList = ({
  id,
  publications,
}: EditablePublicationListProperties) => {
  const [isOpen, setIsOpen] = useState(false)

  const handleOpen = () => {
    setIsOpen(true)
  }

  const handleClose = () => {
    setIsOpen(false)
  }

  return (
    <>
      <Stack direction="column" spacing={1}>
        {pipe(
          publications,
          Amap((publication) => (
            <PublicationDisplay
              key={publication.id}
              publication={publication}
            />
          )),
        )}
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button variant="contained" color="primary" onClick={handleOpen}>
            Edit
          </Button>
        </Stack>
      </Stack>
      <Dialog open={isOpen} onClose={handleClose} fullWidth maxWidth="sm">
        <CreatingPublicationForm
          id={id}
          publications={publications}
          setOpen={setIsOpen}
        />
      </Dialog>
    </>
  )
}

export { EditablePublicationList, type EditablePublicationListProperties }
