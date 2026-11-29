import { type MouseEvent, type ReactElement, type ReactNode } from "react"
import {
  Box,
  Button,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  MenuList,
  Popover,
  type PopoverOrigin,
  Stack,
  type SxProps,
  type Theme,
  Typography,
} from "@mui/material"
import { Check, FormatLineSpacing } from "@mui/icons-material"
import { constant, flow, pipe } from "fp-ts/function"
import { apS as IdapS, let as Idlet } from "fp-ts/Identity"
import {
  isSome as OisSome,
  toNullable as OtoNullable,
  type Option,
} from "fp-ts/Option"
import type { Predicate } from "fp-ts/Predicate"
import {
  apS as RAapS,
  bindTo as RAbindTo,
  map as RAmap,
  of as RAof,
} from "fp-ts/ReadonlyArray"
import { id as Lid, prop as Lprop } from "monocle-ts/Lens"
import {
  contramapHandler,
  contramapView,
  foldViews,
  whenNode,
  wrapView,
  wrapViewWith,
  type ContextualWrapper,
  type Handler,
  type View,
} from "@dictybase/fp-ts-loom"
import {
  menuAnchorLens,
  menuCurrentLens,
  useLineSpacing,
} from "../hooks/useLineSpacing"
import { useToolbarItemStyles } from "../hooks/useToolbarItemStyles"
import { type BlockSpacing, type SpacingChange } from "../utils/blockSpacing"
import { Aura } from "./Aura"
import {
  isCurrentValue,
  REMOVE_PARAGRAPH_SPACE,
  RESET_SPACING,
  SECTIONS,
  toOptionChange,
  type SpacingOption,
  type SpacingSection,
} from "./helpers/lineSpacingHelpers"

// ---------------------------------------------------------------------------
// Layout constants and origin optics
// ---------------------------------------------------------------------------

const TITLE = "Line & paragraph spacing"
const FOOTER_SPACING = 1.5

const verticalOriginLens = pipe(Lid<PopoverOrigin>(), Lprop("vertical"))

const ANCHOR_ORIGIN: PopoverOrigin = { vertical: "bottom", horizontal: "left" }
const TRANSFORM_ORIGIN: PopoverOrigin = pipe(
  ANCHOR_ORIGIN,
  verticalOriginLens.set("top"),
)

const popoverStyles: SxProps<Theme> = { py: 1, width: "min(440px, 95vw)" }

const columnsStyles: SxProps<Theme> = {
  display: "grid",
  gridTemplateColumns: "repeat(3, 1fr)",
}

const headingStyles: SxProps<Theme> = {
  display: "block",
  px: 2,
  color: "text.secondary",
  lineHeight: 2,
}

const actionsStyles: SxProps<Theme> = {
  px: FOOTER_SPACING,
  pt: FOOTER_SPACING,
}

const tipStyles: SxProps<Theme> = { display: "block", px: 2, pt: 1 }

// ---------------------------------------------------------------------------
// Leaf pieces: each one renders one thing
// ---------------------------------------------------------------------------

type SpacingTriggerProperties = Readonly<{
  isOpen: boolean
  onOpen: Handler<MouseEvent<HTMLElement>>
}>

/** The button that opens the popover. */
const SpacingTrigger = ({
  isOpen,
  onOpen,
}: SpacingTriggerProperties): ReactElement => {
  const styles = useToolbarItemStyles()
  return (
    <IconButton
      sx={styles.root}
      title={TITLE}
      aria-label={TITLE}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      onClick={onOpen}
      size="large">
      <FormatLineSpacing fontSize="small" />
    </IconButton>
  )
}

type SpacingOptionItemProperties = Readonly<{
  label: string
  isSelected: boolean
  onSelect: Handler<unknown>
}>

const renderCheck = (): ReactNode => <Check fontSize="small" />

/** One radio item. A check mark shows the selected value. */
const SpacingOptionItem = ({
  label,
  isSelected,
  onSelect,
}: SpacingOptionItemProperties): ReactElement => (
  <MenuItem
    selected={isSelected}
    aria-checked={isSelected}
    role="menuitemradio"
    onClick={onSelect}>
    <ListItemIcon>{pipe(renderCheck, whenNode(isSelected))}</ListItemIcon>
    <ListItemText>{label}</ListItemText>
  </MenuItem>
)

/**
 * Everything the panel body needs. Every panel view reads this one record, so
 * the views compose with `foldViews`.
 */
type SpacingPanelProperties = Readonly<{
  current: BlockSpacing
  onApply: Handler<readonly SpacingChange[]>
}>

/** The panel properties plus the section that one column shows. */
type SpacingSectionColumnProperties = SpacingPanelProperties &
  Readonly<{ section: SpacingSection }>

type ColumnWithSelection = SpacingSectionColumnProperties &
  Readonly<{ isSelected: Predicate<Option<number>> }>

type OptionEntry = Readonly<{
  option: SpacingOption
  column: ColumnWithSelection
}>

const toOptionItem = ({
  option: { label, value },
  column: {
    section: { property },
    isSelected,
    onApply,
  },
}: OptionEntry): ReactElement => {
  const changes = toOptionChange(property, value)
  return (
    <SpacingOptionItem
      key={label}
      label={label}
      isSelected={isSelected(value)}
      onSelect={pipe(onApply, contramapHandler(constant(changes)))}
    />
  )
}

const deriveSelection = ({
  current,
  section: { property },
}: SpacingSectionColumnProperties): Predicate<Option<number>> =>
  isCurrentValue(current, property)

const toOptionItems = (column: ColumnWithSelection): readonly ReactElement[] =>
  pipe(
    column.section.options,
    RAbindTo("option"),
    RAapS("column", RAof(column)),
    RAmap(toOptionItem),
  )

const withMenuList: ContextualWrapper<SpacingSectionColumnProperties> = (
  { section: { heading } },
  items,
) => (
  <MenuList dense aria-label={heading} autoFocusItem={false}>
    {items}
  </MenuList>
)

const withSectionFrame: ContextualWrapper<SpacingSectionColumnProperties> = (
  { section: { heading } },
  body,
) => (
  <Box component="section" aria-label={heading}>
    {body}
  </Box>
)

/** Heading view for one spacing section column. */
const SpacingHeading: View<SpacingSectionColumnProperties> = ({
  section: { heading },
}: SpacingSectionColumnProperties) => (
  <Typography variant="overline" sx={headingStyles}>
    {heading}
  </Typography>
)

const OptionItemsView: View<SpacingSectionColumnProperties> = flow(
  Idlet("isSelected", deriveSelection),
  toOptionItems,
)

const SpacingOptions: View<SpacingSectionColumnProperties> = pipe(
  OptionItemsView,
  wrapViewWith(withMenuList),
)

/** One column: heading and radio list folded via `Monoid<View<P>>` inside a section frame. */
const SpacingSectionColumn: View<SpacingSectionColumnProperties> = pipe(
  [SpacingHeading, SpacingOptions],
  foldViews,
  wrapViewWith(withSectionFrame),
)

// ---------------------------------------------------------------------------
// Panel views: the popover body, top to bottom
// ---------------------------------------------------------------------------

const withColumnsGrid = (columns: ReactNode): ReactNode => (
  <Box sx={columnsStyles}>{columns}</Box>
)

/** Build a column view from a section and the panel properties. */
const toSectionView = (section: SpacingSection): View<SpacingPanelProperties> =>
  pipe(
    SpacingSectionColumn,
    contramapView(
      IdapS<"section", SpacingPanelProperties, SpacingSection>(
        "section",
        section,
      ),
    ),
  )

const SpacingColumns: View<SpacingPanelProperties> = pipe(
  SECTIONS,
  RAmap(toSectionView),
  foldViews,
  wrapView(withColumnsGrid),
)

const SectionDivider: View<SpacingPanelProperties> = () => <Divider />

/** The actions row: remove space and reset buttons. */
const SpacingActions: View<SpacingPanelProperties> = ({
  onApply,
}: SpacingPanelProperties) => {
  const removeSpace = pipe(
    onApply,
    contramapHandler(constant(REMOVE_PARAGRAPH_SPACE)),
  )
  const reset = pipe(onApply, contramapHandler(constant(RESET_SPACING)))
  return (
    <Stack
      direction="row"
      spacing={FOOTER_SPACING}
      alignItems="center"
      sx={actionsStyles}>
      <Aura>
        <Button size="small" color="inherit" onClick={removeSpace}>
          Remove space between paragraphs
        </Button>
      </Aura>
      <Button size="small" color="inherit" onClick={reset}>
        Reset
      </Button>
    </Stack>
  )
}

/** The tip at the bottom of the popover. */
const SpacingTip: View<SpacingPanelProperties> = () => (
  <Typography variant="caption" color="text.secondary" sx={tipStyles}>
    Tip: press Shift+Enter for a new line within the same paragraph.
  </Typography>
)

const withPanelFrame = (body: ReactNode): ReactNode => (
  <Box sx={popoverStyles}>{body}</Box>
)

/** The popover body: columns, divider, actions and tip in one frame. */
const SpacingPanel: View<SpacingPanelProperties> = pipe(
  [SpacingColumns, SectionDivider, SpacingActions, SpacingTip],
  foldViews,
  wrapView(withPanelFrame),
)

// ---------------------------------------------------------------------------
// The toolbar control: state from the hook, layout from the pieces
// ---------------------------------------------------------------------------

const LineSpacingButton = (): ReactElement => {
  const { menu, open, close, apply } = useLineSpacing()
  const anchor = menuAnchorLens.get(menu)
  const isOpen = OisSome(anchor)
  return (
    <>
      <SpacingTrigger isOpen={isOpen} onOpen={open} />
      <Popover
        open={isOpen}
        anchorEl={OtoNullable(anchor)}
        onClose={close}
        anchorOrigin={ANCHOR_ORIGIN}
        transformOrigin={TRANSFORM_ORIGIN}>
        <SpacingPanel current={menuCurrentLens.get(menu)} onApply={apply} />
      </Popover>
    </>
  )
}

export { LineSpacingButton }
