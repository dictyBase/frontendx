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
import { bindTo as IdbindTo, let as Idlet, map as Idmap } from "fp-ts/Identity"
import {
  Do as RADo,
  apS as RAapS,
  append as RAappend,
  bind as RAbind,
  filter as RAfilter,
  filterMap as RAfilterMap,
  flap as RAflap,
  fromOption as RAfromOption,
  map as RAmap,
} from "fp-ts/ReadonlyArray"
import { filter as RMfilter, keys as RMkeys } from "fp-ts/ReadonlyMap"
import {
  type Option,
  Do as ODo,
  apS as OapS,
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
type SpacingTarget = Readonly<{ element: HTMLElement; spacing: BlockSpacing }>
type SpacingTargets = readonly SpacingTarget[]
type SpacingTargetLookup = (key: NodeKey) => Option<SpacingTarget>

type SiblingAccessor = (node: ElementNode) => LexicalNode | null
type SiblingBlocks = readonly ElementNode[]
type SiblingQuery = Readonly<{
  previousState: EditorState
  block: ElementNode
}>
type CarriedSpacings = readonly BlockSpacing[]
type SpacingCarry = Readonly<{ target: ElementNode; spacing: BlockSpacing }>
type SpacingCarries = readonly SpacingCarry[]
type CarryQuery = Readonly<{
  previousState: EditorState
  source: Option<ElementNode>
}>
type SelectionRecord = Readonly<{ selection: RangeSelection }>
type SelectionLookup = (
  selection: BaseSelection | null,
) => Option<SelectionRecord>
type SplitInput = Readonly<{
  editor: LexicalEditor
  selection: RangeSelection
}>

type Effects = readonly Effect[]
type EditorEffect = (editor: LexicalEditor) => Effect
type EditorRecord = Readonly<{ editor: LexicalEditor }>
type RegisteredNodesRecord = Readonly<{
  editor: LexicalEditor
  nodeClasses: SpacingNodeClasses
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

const $getSpacingByKey = (key: NodeKey): Option<BlockSpacing> =>
  pipe($getNodeByKey(key), OfromNullable, Omap($getBlockSpacing))

const $getSpacingTarget = (editor: LexicalEditor): SpacingTargetLookup => {
  const $getTarget: SpacingTargetLookup = (key) =>
    pipe(
      ODo,
      OapS("element", OfromNullable(editor.getElementByKey(key))),
      OapS("spacing", $getSpacingByKey(key)),
    )
  return $getTarget
}

const $collectSpacingTargets = (
  editor: LexicalEditor,
  mutations: SpacingMutations,
): SpacingTargets =>
  pipe(
    mutations,
    RMfilter(isLiveMutation),
    RMkeys(StringOrd),
    RAfilterMap($getSpacingTarget(editor)),
  )

const toRenderIO = ({ element, spacing }: SpacingTarget): IO<void> =>
  applySpacingToElement(element, spacing)

/** Renders the spacing of all blocks that have changed. */
const renderSpacing = (editor: LexicalEditor): Handler<SpacingMutations> => {
  const render: Handler<SpacingMutations> = (mutations) =>
    pipe(
      editor
        .getEditorState()
        .read(() => $collectSpacingTargets(editor, mutations)),
      IOtraverseArray(toRenderIO),
      IOasUnit,
    )()
  return render
}

const ADJACENT_SIBLINGS: readonly SiblingAccessor[] = [
  (node) => node.getPreviousSibling(),
  (node) => node.getNextSibling(),
]

const $getNewSiblingBlocks = ({
  previousState,
  block,
}: SiblingQuery): SiblingBlocks =>
  pipe(
    ADJACENT_SIBLINGS,
    RAflap(block.getLatest()),
    RAfilter($isSpacingBlock),
    RAfilter($isNewNode(previousState)),
  )

const $getCarriedSpacing = (source: ElementNode): CarriedSpacings =>
  pipe(source, $getBlockSpacing, OfromPredicate(hasSpacing), RAfromOption)

const $collectSpacingCarries = ({
  previousState,
  source,
}: CarryQuery): IO<SpacingCarries> => {
  const $collect: IO<SpacingCarries> = () =>
    pipe(
      RADo,
      RAapS("block", RAfromOption(source)),
      RAbind("spacing", ({ block }) => $getCarriedSpacing(block)),
      RAbind("target", ({ block }) =>
        $getNewSiblingBlocks({ previousState, block }),
      ),
    )
  return $collect
}

const readEditorState = (editor: LexicalEditor): IO<EditorState> => {
  const readState: IO<EditorState> = () => editor.getEditorState()
  return readState
}

const $resolveSpacingSource = (
  selection: RangeSelection,
): IO<Option<ElementNode>> => {
  const $resolve: IO<Option<ElementNode>> = () =>
    pipe(selection.anchor.getNode(), $getSpacingBlock)
  return $resolve
}

const $insertParagraph = (selection: RangeSelection): IO<void> => {
  const $insert: IO<void> = () => selection.insertParagraph()
  return $insert
}

const toCarryIO = ({ target, spacing }: SpacingCarry): IO<void> =>
  $applyBlockSpacing(target, spacing)

const $applySpacingCarries = (carries: SpacingCarries): IO<void> =>
  pipe(carries, IOtraverseArray(toCarryIO), IOasUnit)

/** The source and previous state are captured before the split moves the selection. */
const $splitKeepingSpacing = (input: SplitInput): IO<void> =>
  pipe(
    IOof(input),
    IObind("previousState", ({ editor }) => readEditorState(editor)),
    IObind("source", ({ selection }) => $resolveSpacingSource(selection)),
    IOtap(({ selection }) => $insertParagraph(selection)),
    IObind("carries", $collectSpacingCarries),
    IOflatMap(({ carries }) => $applySpacingCarries(carries)),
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
    IOflatMap(
      Omatch(constant(IOof(false)), flow($splitKeepingSpacing, IOas(true))),
    ),
  )

const toParagraphCommandEffect: EditorEffect = (editor) => {
  const register: Effect = () =>
    editor.registerCommand(
      INSERT_PARAGRAPH_COMMAND,
      () => $insertParagraphKeepingSpacing(editor)(),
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

/** One lazy mutation-listener registration per node class. */
const toRendererEffects = ({
  editor,
  nodeClasses,
}: RegisteredNodesRecord): Effects => {
  const toRendererEffect = (klass: SpacingNodeClass): Effect => {
    const register: Effect = () =>
      editor.registerMutationListener(klass, renderSpacing(editor), {
        skipInitialization: false,
      })
    return register
  }
  return pipe(nodeClasses, RAmap(toRendererEffect))
}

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
  Idlet("commandEffect", ({ editor }) => toParagraphCommandEffect(editor)),
  Idmap(toRegistrationEffect),
)

/**
 * Renders the per-block line and paragraph spacing stored in node state and
 * keeps it when new paragraphs are created. Required in both editable and
 * read-only editors.
 */
const BlockSpacingPlugin = (): undefined => {
  const [editor] = useLexicalComposerContext()
  useEffect(() => blockSpacingEffect(editor)(), [editor])
  return undefined
}

export { BlockSpacingPlugin }
