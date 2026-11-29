import {
  useState,
  type Dispatch,
  type MouseEvent,
  type SetStateAction,
} from "react"
import { $getSelection, type ElementNode, type LexicalEditor } from "lexical"
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext"
import type { Endomorphism } from "fp-ts/Endomorphism"
import { constant, flow, pipe } from "fp-ts/function"
import {
  apS as IOapS,
  asUnit as IOasUnit,
  bindTo as IObindTo,
  flatMap as IOflatMap,
  map as IOmap,
  of as IOof,
  traverseArray as IOtraverseArray,
  type IO,
} from "fp-ts/IO"
import {
  type Option,
  none as Onone,
  some as Osome,
  map as Omap,
  getOrElse as OgetOrElse,
} from "fp-ts/Option"
import { head as RAhead } from "fp-ts/ReadonlyArray"
import { id as Lid, prop as Lprop } from "monocle-ts/Lens"
import {
  contramapHandler,
  foldEndomorphisms,
  foldHandlers,
  runIO,
  type Handler,
} from "@dictybase/fp-ts-loom"
import {
  $applySpacingChanges,
  $getBlockSpacing,
  $getSelectedSpacingBlocks,
  EMPTY_SPACING,
  type BlockSpacing,
  type SpacingChange,
} from "../utils/blockSpacing"

/**
 * The spacing menu state. `anchor` is `Some` while the popover is open.
 * `current` is the spacing of the first selected block when the menu opened.
 * It stays after close so the popover keeps its content during the exit
 * transition.
 */
type SpacingMenu = Readonly<{
  anchor: Option<HTMLElement>
  current: BlockSpacing
}>

type LineSpacing = Readonly<{
  menu: SpacingMenu
  open: Handler<MouseEvent<HTMLElement>>
  close: Handler<unknown>
  apply: Handler<readonly SpacingChange[]>
}>

const CLOSED_MENU: SpacingMenu = { anchor: Onone, current: EMPTY_SPACING }

const menuAnchorLens = pipe(Lid<SpacingMenu>(), Lprop("anchor"))
const menuCurrentLens = pipe(Lid<SpacingMenu>(), Lprop("current"))

const closeMenu: Endomorphism<SpacingMenu> = menuAnchorLens.set(Onone)

/** The values that open the menu: where it anchors and what it shows. */
type OpenStage = Readonly<{
  anchor: HTMLElement
  current: BlockSpacing
}>

const openMenuAt = ({
  anchor,
  current,
}: OpenStage): Endomorphism<SpacingMenu> =>
  foldEndomorphisms([
    menuAnchorLens.set(Osome(anchor)),
    menuCurrentLens.set(current),
  ])

const toAnchor = (event: MouseEvent<HTMLElement>): HTMLElement =>
  event.currentTarget

/** The selected spacing blocks. Run it inside an editor read or update. */
const $selectedBlocks: IO<readonly ElementNode[]> = flow(
  $getSelection,
  $getSelectedSpacingBlocks,
)

/** Spacing of the first selected block, or no spacing when nothing is selected. */
const $readSelectionSpacing: IO<BlockSpacing> = flow(
  $selectedBlocks,
  RAhead,
  Omap($getBlockSpacing),
  OgetOrElse(constant(EMPTY_SPACING)),
)

/** Lazy read of the selection spacing from the current editor state. */
const readSelectionSpacingIn = (editor: LexicalEditor): IO<BlockSpacing> => {
  const readSpacing: IO<BlockSpacing> = () =>
    editor.getEditorState().read($readSelectionSpacing)
  return readSpacing
}

type SetMenu = Dispatch<SetStateAction<SpacingMenu>>
type MenuUpdateIO = (update: Endomorphism<SpacingMenu>) => IO<void>

/** Lifts a menu update into a lazy `IO` that gives it to React state. */
const setMenuIO = (setMenu: SetMenu): MenuUpdateIO => {
  const toUpdateIO: MenuUpdateIO = (update) => {
    const applyUpdate: IO<void> = () => {
      setMenu(update)
    }
    return applyUpdate
  }
  return toUpdateIO
}

type ApplyToBlock = (block: ElementNode) => IO<void>

const toApplyIO = (changes: readonly SpacingChange[]): ApplyToBlock => {
  const applyToBlock: ApplyToBlock = (block) => {
    const applyChanges: IO<void> = () =>
      pipe(block, $applySpacingChanges(changes))
    return applyChanges
  }
  return applyToBlock
}

/** Writes `changes` to every selected block. Run it inside `editor.update`. */
const $applyToSelection = (changes: readonly SpacingChange[]): void =>
  pipe(
    $selectedBlocks,
    IOflatMap(IOtraverseArray(toApplyIO(changes))),
    IOasUnit,
    runIO,
  )

/**
 * Owns the spacing menu: open reads the selection spacing, apply writes
 * changes to the selected blocks and then closes the menu.
 */
const useLineSpacing = (): LineSpacing => {
  const [editor] = useLexicalComposerContext()
  const [menu, setMenu] = useState<SpacingMenu>(CLOSED_MENU)

  const openAt: Handler<HTMLElement> = (anchor) =>
    pipe(
      anchor,
      IOof,
      IObindTo("anchor"),
      IOapS("current", readSelectionSpacingIn(editor)),
      IOmap(openMenuAt),
      IOflatMap(setMenuIO(setMenu)),
      runIO,
    )

  const close: Handler<unknown> = () => {
    setMenu(closeMenu)
  }

  const writeChanges: Handler<readonly SpacingChange[]> = (changes) => {
    editor.update(() => $applyToSelection(changes))
  }

  return {
    menu,
    open: pipe(openAt, contramapHandler(toAnchor)),
    close,
    apply: foldHandlers([writeChanges, close]),
  }
}

export { menuAnchorLens, menuCurrentLens, useLineSpacing, type SpacingMenu }
