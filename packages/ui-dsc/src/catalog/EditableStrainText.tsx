import { ReactNode, Dispatch, SetStateAction } from "react"
import { pipe } from "fp-ts/function"
import {
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
} from "fp-ts/Option"
import Stack from "@mui/material/Stack"
import Button from "@mui/material/Button"
import { formatFormattedString } from "../utils/formatFormattedString"

type EditableStrainTextProperties = {
  /** Text value of the strain field */
  text: string
  /** Optional custom ReactNode to display in read mode */
  displayValue?: ReactNode
  /** State setter to switch into editing mode */
  setIsEditing: Dispatch<SetStateAction<boolean>>
  /** Whether the Edit button is disabled */
  disabled?: boolean
}

/**
 * Displays a strain field's value along with an Edit button to enter inline editing mode.
 *
 * @param properties - Field text, optional display ReactNode, edit state setter, and disabled flag.
 * @returns The rendered EditableStrainText component.
 */
const EditableStrainText = ({
  text,
  displayValue,
  setIsEditing,
  disabled = false,
}: EditableStrainTextProperties) => {
  const handleClick = () => {
    setIsEditing(true)
  }

  const renderedContent = pipe(
    displayValue,
    OfromNullable,
    OgetOrElse((): ReactNode => formatFormattedString(text)),
  )

  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      spacing={1}>
      <div>{renderedContent}</div>
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <Button
          variant="contained"
          color="primary"
          disabled={disabled}
          onClick={handleClick}>
          Edit
        </Button>
      </Stack>
    </Stack>
  )
}

export { EditableStrainText, type EditableStrainTextProperties }
