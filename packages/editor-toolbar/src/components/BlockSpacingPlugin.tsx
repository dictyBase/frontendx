import { useEffect } from "react"
import {
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_LOW,
  INSERT_PARAGRAPH_COMMAND,
  ParagraphNode,
  type BaseSelection,
  type EditorState,
  type ElementNode,
  type Klass,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type NodeMutation,
  type RangeSelection,
} from "lexical"
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext"
import { HeadingNode, QuoteNode } from "@lexical/rich-text"
import { ListItemNode } from "@lexical/list"
import { constant, flow, pipe } from "fp-ts/function"
import {
  apS as IdapS,
  bindTo as IdbindTo,
  let as Idlet,
  map as Idmap,
} from "fp-ts/Identity"
import {
  Do as RADo,
  apS as RAapS,
  append as RAappend,
  bind as RAbind,
  bindTo as RAbindTo,
  filter as RAfilter,
  filterMap as RAfilterMap,
  flap as RAflap,
  fromOption as RAfromOption,
  map as RAmap,
  of as RAof,
} from "fp-ts/ReadonlyArray"
import { filter as RMfilter, keys as RMkeys } from "fp-ts/ReadonlyMap"
import {
  type Option,
  apS as OapS,
  bind as Obind,
  bindTo as ObindTo,
  fromNullable as OfromNullable,
  fromPredicate as OfromPredicate,
  map as Omap,
  match as Omatch,
  some as Osome,
} from "fp-ts/Option"
import {
  type IO,
  as as IOas,
  asUnit as IOasUnit,
  bind as IObind,
  flatMap as IOflatMap,
  map as IOmap,
  of as IOof,
  tap as IOtap,
  traverseArray as IOtraverseArray,
} from "fp-ts/IO"
import type { Predicate } from "fp-ts/Predicate"
import { Ord as StringOrd } from "fp-ts/string"
import {
  foldEffects,
  notEqualString,
  runIO,
  type Effect,
  type Handler,
} from "@dictybase/fp-ts-loom"
import {
  type BlockSpacing,
  $applyBlockSpacing,
  $getBlockSpacing,
  $getSpacingBlock,
  $isNewNode,
  $isSpacingBlock,
  applySpacingToElement,
  hasSpacing,
} from "../utils/blockSpacing"

type SpacingNodeClass = Klass<LexicalNode>
type SpacingNodeClasses = readonly SpacingNodeClass[]
type SpacingMutations = ReadonlyMap<NodeKey, NodeMutation>
type MutationInput = Readonly<{
  mutations: SpacingMutations
  editor: LexicalEditor
}>
type SpacingTarget = Readonly<{ element: HTMLElement; spacing: BlockSpacing }>
type SpacingTargets = readonly SpacingTarget[]
type TargetKeyInput = Readonly<{
  key: NodeKey
  editor: LexicalEditor
}>
type TargetWithElement = TargetKeyInput & Readonly<{ element: HTMLElement }>

type SiblingAccessor = (node: ElementNode) => LexicalNode | null
type SiblingBlocks = readonly ElementNode[]
type CarrySeed = Readonly<{
  previousState: EditorState
  block: ElementNode
}>
type CarryWithSpacing = CarrySeed & Readonly<{ spacing: BlockSpacing }>
type CarriedSpacings = readonly BlockSpacing[]
type SpacingCarry = Readonly<{ target: ElementNode; spacing: BlockSpacing }>
type SpacingCarries = readonly SpacingCarry[]
type SelectionRecord = Readonly<{ selection: RangeSelection }>
type SelectionLookup = (
  selection: BaseSelection | null,
) => Option<SelectionRecord>
type SplitInput = Readonly<{
  selection: RangeSelection
  editor: LexicalEditor
}>
type SplitWithState = SplitInput & Readonly<{ previousState: EditorState }>
type SplitWithSource = SplitWithState &
  Readonly<{ source: Option<ElementNode> }>
type SplitWithCarries = SplitWithSource & Readonly<{ carries: SpacingCarries }>

type Effects = readonly Effect[]
type EditorEffect = (editor: LexicalEditor) => Effect
type EditorRecord = Readonly<{ editor: LexicalEditor }>
type RegisteredNodesRecord = Readonly<{
  editor: LexicalEditor
  nodeClasses: SpacingNodeClasses
}>
type NodeClassRegistration = Readonly<{
  klass: SpacingNodeClass
  editor: LexicalEditor
}>
type RendererEffectsRecord = Readonly<{
  editor: LexicalEditor
  nodeClasses: SpacingNodeClasses
  rendererEffects: Effects
}>
type RegistrationEffects = Readonly<{
  rendererEffects: Effects
  commandEffect: Effect
}>

const SPACING_NODE_CLASSES: SpacingNodeClasses = [
  ParagraphNode,
  HeadingNode,
  QuoteNode,
  ListItemNode,
]

const isLiveMutation: Predicate<NodeMutation> = notEqualString("destroyed")

const getElementByKey = ({
  editor,
  key,
}: TargetKeyInput): Option<HTMLElement> =>
  pipe(editor.getElementByKey(key), OfromNullable)

const $getTargetSpacing = ({ key }: TargetWithElement): Option<BlockSpacing> =>
  pipe(key, $getNodeByKey, OfromNullable, Omap($getBlockSpacing))

const $getSpacingTarget = (input: TargetKeyInput): Option<SpacingTarget> =>
  pipe(
    input,
    Osome,
    Obind("element", getElementByKey),
    Obind("spacing", $getTargetSpacing),
  )

const $collectSpacingTargets = ({
  editor,
  mutations,
}: MutationInput): SpacingTargets =>
  pipe(
    mutations,
    RMfilter(isLiveMutation),
    RMkeys(StringOrd),
    RAbindTo("key"),
    RAapS("editor", RAof(editor)),
    RAfilterMap($getSpacingTarget),
  )

const readSpacingTargets = (input: MutationInput): IO<SpacingTargets> => {
  const read: IO<SpacingTargets> = () =>
    input.editor.getEditorState().read(() => $collectSpacingTargets(input))
  return read
}

const toRenderIO = ({ element, spacing }: SpacingTarget): IO<void> =>
  applySpacingToElement(element, spacing)

/** Renders the spacing of all blocks that have changed. */
const renderSpacing = (editor: LexicalEditor): Handler<SpacingMutations> => {
  const render: Handler<SpacingMutations> = (mutations) =>
    pipe(
      mutations,
      IdbindTo("mutations"),
      IdapS("editor", editor),
      readSpacingTargets,
      IOflatMap(IOtraverseArray(toRenderIO)),
      IOasUnit,
      runIO,
    )
  return render
}

const ADJACENT_SIBLINGS: readonly SiblingAccessor[] = [
  (node) => node.getPreviousSibling(),
  (node) => node.getNextSibling(),
]

const $getNewSiblingBlocks = ({
  previousState,
  block,
}: CarryWithSpacing): SiblingBlocks =>
  pipe(
    ADJACENT_SIBLINGS,
    RAflap(block.getLatest()),
    RAfilter($isSpacingBlock),
    RAfilter($isNewNode(previousState)),
  )

const $getCarriedSpacing = ({ block }: CarrySeed): CarriedSpacings =>
  pipe(block, $getBlockSpacing, OfromPredicate(hasSpacing), RAfromOption)

const $collectSpacingCarries = ({
  previousState,
  source,
}: SplitWithSource): IO<SpacingCarries> => {
  const $collect: IO<SpacingCarries> = () =>
    pipe(
      RADo,
      RAapS("previousState", RAof(previousState)),
      RAapS("block", RAfromOption(source)),
      RAbind("spacing", $getCarriedSpacing),
      RAbind("target", $getNewSiblingBlocks),
    )
  return $collect
}

const readEditorState = ({ editor }: SplitInput): IO<EditorState> => {
  const readState: IO<EditorState> = () => editor.getEditorState()
  return readState
}

const $getAnchorNode = (selection: RangeSelection): LexicalNode =>
  selection.anchor.getNode()

const $resolveSpacingSource = ({
  selection,
}: SplitWithState): IO<Option<ElementNode>> => {
  const $resolve: IO<Option<ElementNode>> = () =>
    pipe(selection, $getAnchorNode, $getSpacingBlock)
  return $resolve
}

const $insertParagraph = ({ selection }: SplitWithSource): IO<void> => {
  const $insert: IO<void> = () => selection.insertParagraph()
  return $insert
}

const toCarryIO = ({ target, spacing }: SpacingCarry): IO<void> =>
  $applyBlockSpacing(target, spacing)

const $applySpacingCarries = ({ carries }: SplitWithCarries): IO<void> =>
  pipe(carries, IOtraverseArray(toCarryIO), IOasUnit)

/** The source and previous state are captured before the split moves the selection. */
const $splitKeepingSpacing = (input: SplitInput): IO<boolean> =>
  pipe(
    input,
    IOof,
    IObind("previousState", readEditorState),
    IObind("source", $resolveSpacingSource),
    IOtap($insertParagraph),
    IObind("carries", $collectSpacingCarries),
    IOflatMap($applySpacingCarries),
    IOas(true),
  )

const toSelectionRecord: SelectionLookup = flow(
  OfromPredicate($isRangeSelection),
  ObindTo("selection"),
)

const $readRangeSelection: IO<Option<SelectionRecord>> = pipe(
  $getSelection,
  IOmap(toSelectionRecord),
)

/**
 * Like a word processor, a paragraph created by pressing Enter continues the
 * spacing of the paragraph it was split from.
 */
const $insertParagraphKeepingSpacing = (editor: LexicalEditor): IO<boolean> =>
  pipe(
    $readRangeSelection,
    IOmap(OapS("editor", Osome(editor))),
    IOflatMap(Omatch(constant(IOof(false)), $splitKeepingSpacing)),
  )

const toParagraphCommandEffect = ({
  editor,
}: RendererEffectsRecord): Effect => {
  const register: Effect = () =>
    editor.registerCommand(
      INSERT_PARAGRAPH_COMMAND,
      $insertParagraphKeepingSpacing(editor),
      COMMAND_PRIORITY_LOW,
    )
  return register
}

/** Keeps the node classes that the editor has registered. */
const toRegisteredNodeClasses = ({
  editor,
}: EditorRecord): SpacingNodeClasses =>
  pipe(
    SPACING_NODE_CLASSES,
    RAfilter((klass) => editor.hasNodes([klass])),
  )

const toNodeRendererEffect = ({
  klass,
  editor,
}: NodeClassRegistration): Effect => {
  const register: Effect = () =>
    editor.registerMutationListener(klass, renderSpacing(editor), {
      skipInitialization: false,
    })
  return register
}

/** One lazy mutation-listener registration per node class. */
const toRendererEffects = ({
  editor,
  nodeClasses,
}: RegisteredNodesRecord): Effects =>
  pipe(
    nodeClasses,
    RAbindTo("klass"),
    RAapS("editor", RAof(editor)),
    RAmap(toNodeRendererEffect),
  )

/** Renderer effects, then the command effect, as one lazy effect. */
const toRegistrationEffect = ({
  rendererEffects,
  commandEffect,
}: RegistrationEffects): Effect =>
  pipe(rendererEffects, RAappend(commandEffect), foldEffects)

/** Every registration as one lazy effect; its cleanup unregisters all. */
const blockSpacingEffect: EditorEffect = flow(
  IdbindTo("editor"),
  Idlet("nodeClasses", toRegisteredNodeClasses),
  Idlet("rendererEffects", toRendererEffects),
  Idlet("commandEffect", toParagraphCommandEffect),
  Idmap(toRegistrationEffect),
)

/**
 * Renders the per-block line and paragraph spacing stored in node state and
 * keeps it when new paragraphs are created. Required in both editable and
 * read-only editors.
 */
const BlockSpacingPlugin = (): undefined => {
  const [editor] = useLexicalComposerContext()
  useEffect(() => pipe(editor, blockSpacingEffect, runIO), [editor])
  return undefined
}

export { BlockSpacingPlugin }
