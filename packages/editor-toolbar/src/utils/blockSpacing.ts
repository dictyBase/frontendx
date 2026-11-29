import {
  $getState,
  $getNodeByKey,
  $isParagraphNode,
  $isRangeSelection,
  $setState,
  createState,
  type BaseSelection,
  type EditorState,
  type ElementNode,
  type LexicalNode,
  type RangeSelection,
  type StateConfig,
} from "lexical"
import { $findMatchingParent } from "@lexical/utils"
import { $isHeadingNode, $isQuoteNode } from "@lexical/rich-text"
import { $isListItemNode } from "@lexical/list"
import { constant, flow, pipe, tuple } from "fp-ts/function"
import {
  Do as IdDo,
  apS as IdapS,
  bindTo as IdbindTo,
  let as Idlet,
  map as Idmap,
} from "fp-ts/Identity"
import {
  asUnit as IOasUnit,
  traverseArray as IOtraverseArray,
  type IO,
} from "fp-ts/IO"
import { ap as Rap, map as Rmap } from "fp-ts/Reader"
import {
  type Option,
  filter as Ofilter,
  fromNullable as OfromNullable,
  fromPredicate as OfromPredicate,
  getOrElse as OgetOrElse,
  isNone as OisNone,
  isSome as OisSome,
  map as Omap,
  none as Onone,
  toUndefined as OtoUndefined,
} from "fp-ts/Option"
import {
  apS as RAapS,
  append as RAappend,
  bindTo as RAbindTo,
  filterMap as RAfilterMap,
  flatMap as RAflatMap,
  fromOption as RAfromOption,
  map as RAmap,
  of as RAof,
  prepend as RAprepend,
  some as RAsome,
  uniq as RAuniq,
} from "fp-ts/ReadonlyArray"
import { type ReadonlyNonEmptyArray } from "fp-ts/ReadonlyNonEmptyArray"
import {
  map as RRmap,
  mapWithIndex as RRmapWithIndex,
} from "fp-ts/ReadonlyRecord"
import { type Refinement, or as Ror } from "fp-ts/Refinement"
import { contramap as EqContramap } from "fp-ts/Eq"
import { Eq as StringEq } from "fp-ts/string"
import { isNumber, Ord as NumberOrd } from "fp-ts/number"
import { between } from "fp-ts/Ord"
import { type Predicate, and as Pand } from "fp-ts/Predicate"
import {
  component as Lcomponent,
  id as Lid,
  prop as Lprop,
  type Lens,
} from "monocle-ts/Lens"
import { buildFrom, runIO, type Handler } from "@dictybase/fp-ts-loom"

enum SpacingProperty {
  LINE_HEIGHT = "lineHeight",
  SPACE_BEFORE = "spaceBefore",
  SPACE_AFTER = "spaceAfter",
}

type BlockSpacing = Readonly<Record<SpacingProperty, Option<number>>>
type SpacingChange = readonly [SpacingProperty, Option<number>]
type SpacingChanges = readonly SpacingChange[]
type SpacingValueParser = (value: unknown) => Option<number>
type SpacingNodes = readonly LexicalNode[]
type SpacingBlocks = readonly ElementNode[]
type SpacingState = StateConfig<SpacingProperty, number | undefined>
type SpacingStates = Readonly<Record<SpacingProperty, SpacingState>>
type RawSpacingParser = (value: unknown) => number | undefined
type SpacingLimitEntry = readonly [SpacingProperty, number]
type StateSeedRecord = Readonly<{ entry: SpacingLimitEntry }>
type StateConfigRecord = Readonly<{
  entry: SpacingLimitEntry
  parse: RawSpacingParser
}>
type SpacingStateBuilder = (key: SpacingProperty, max: number) => SpacingState
type CssFormatter = (value: number) => string
type CssSpacing = Readonly<{
  cssProperty: string
  format: CssFormatter
}>
type CssSpacingTable = Readonly<Record<SpacingProperty, CssSpacing>>
type SpacingDeclaration = Readonly<{
  cssProperty: string
  value: Option<string>
}>
type SpacingDeclarations = readonly SpacingDeclaration[]
type OptionFormatter = (value: Option<number>) => Option<string>
type NodeStateInput = Readonly<{
  state: SpacingState
  node: LexicalNode
}>
type NodeLookup = (key: string) => LexicalNode | null
type SelectionSeed = Readonly<{ selection: RangeSelection }>
type SelectionWithAnchor = SelectionSeed & Readonly<{ anchor: LexicalNode }>
type SelectionWithEndpoints = SelectionWithAnchor &
  Readonly<{ focus: LexicalNode }>
type SelectionTouched = SelectionWithEndpoints &
  Readonly<{ nodes: SpacingNodes }>
type SpacingPropertyPair = Readonly<{
  spacing: BlockSpacing
  property: SpacingProperty
}>
type SetSpacingSeed = Readonly<{
  node: LexicalNode
  property: SpacingProperty
  value: Option<number>
}>
type SetSpacingWithState = SetSpacingSeed & Readonly<{ state: SpacingState }>
type SetSpacingInput = SetSpacingWithState &
  Readonly<{ rawValue: number | undefined }>
type ElementDeclaration = Readonly<{
  declaration: SpacingDeclaration
  element: HTMLElement
}>
type NodeChange = Readonly<{
  change: SpacingChange
  node: LexicalNode
}>

const MAX_LINE_HEIGHT = 5
const MAX_PARAGRAPH_SPACE = 200

const SPACING_PROPERTIES: ReadonlyNonEmptyArray<SpacingProperty> = [
  SpacingProperty.LINE_HEIGHT,
  SpacingProperty.SPACE_BEFORE,
  SpacingProperty.SPACE_AFTER,
]

// Optics: total record keys, tuple positions and declaration fields.

const spacingValueLens = (
  property: SpacingProperty,
): Lens<BlockSpacing, Option<number>> =>
  pipe(Lid<BlockSpacing>(), Lprop(property))

const spacingStateLens = (
  property: SpacingProperty,
): Lens<SpacingStates, SpacingState> =>
  pipe(Lid<SpacingStates>(), Lprop(property))

const cssSpacingLens = (
  property: SpacingProperty,
): Lens<CssSpacingTable, CssSpacing> =>
  pipe(Lid<CssSpacingTable>(), Lprop(property))

const entryKeyLens = pipe(Lid<StateSeedRecord>(), Lprop("entry"), Lcomponent(0))
const entryMaxLens = pipe(Lid<StateSeedRecord>(), Lprop("entry"), Lcomponent(1))

const changePropertyLens = pipe(Lid<SpacingChange>(), Lcomponent(0))
const changeValueLens = pipe(Lid<SpacingChange>(), Lcomponent(1))

const cssPropertyLens = pipe(Lid<CssSpacing>(), Lprop("cssProperty"))
const cssFormatLens = pipe(Lid<CssSpacing>(), Lprop("format"))

const declarationPropertyLens = pipe(
  Lid<SpacingDeclaration>(),
  Lprop("cssProperty"),
)
const declarationValueLens = pipe(Lid<SpacingDeclaration>(), Lprop("value"))

// Number.isFinite is required because Ord.between lets NaN through.
const isSpacingValueWithin = (max: number): Predicate<number> =>
  pipe(between(NumberOrd)(0, max), Pand<number>(Number.isFinite))

const parseSpacingValue = (max: number): SpacingValueParser =>
  flow(OfromPredicate(isNumber), Ofilter(isSpacingValueWithin(max)))

// The Do-record has `{ parse }`, which satisfies Lexical's StateValueConfig.
const toLexicalState = (config: StateConfigRecord): SpacingState =>
  createState(entryKeyLens.get(config), config)

/**
 * NodeState values are serialized under the node's "$" key in the editor
 * JSON. Unset values are not serialized, so existing content is unaffected.
 */
const createSpacingState: SpacingStateBuilder = flow(
  tuple,
  IdbindTo("entry"),
  Idlet("parse", flow(entryMaxLens.get, parseSpacingValue, Rmap(OtoUndefined))),
  Idmap(toLexicalState),
)

const SPACING_STATES: SpacingStates = pipe(
  IdDo,
  IdapS(SpacingProperty.LINE_HEIGHT, MAX_LINE_HEIGHT),
  IdapS(SpacingProperty.SPACE_BEFORE, MAX_PARAGRAPH_SPACE),
  IdapS(SpacingProperty.SPACE_AFTER, MAX_PARAGRAPH_SPACE),
  RRmapWithIndex(createSpacingState),
)

const EMPTY_SPACING: BlockSpacing = pipe(SPACING_STATES, RRmap(constant(Onone)))

const $isSpacingBlock: Refinement<LexicalNode | null | undefined, ElementNode> =
  pipe(
    $isParagraphNode,
    Ror($isHeadingNode),
    Ror($isQuoteNode),
    Ror($isListItemNode),
  )

const $findSpacingBlock = (node: LexicalNode): ElementNode | null =>
  $findMatchingParent(node, $isSpacingBlock)

/** Nearest spacing-capable block, starting from (and including) the node. */
const $getSpacingBlock: (node: LexicalNode) => Option<ElementNode> = flow(
  $findSpacingBlock,
  OfromNullable,
)

const toNodeKey = (node: LexicalNode): string => node.getKey()

const KEY_EQ = pipe(StringEq, EqContramap<string, ElementNode>(toNodeKey))

const $getSelectionAnchor = ({ selection }: SelectionSeed): LexicalNode =>
  selection.anchor.getNode()

const $getSelectionFocus = ({ selection }: SelectionWithAnchor): LexicalNode =>
  selection.focus.getNode()

const $getSelectionNodes = ({
  selection,
}: SelectionWithEndpoints): SpacingNodes => selection.getNodes()

const concatTouchedNodes = ({
  anchor,
  focus,
  nodes,
}: SelectionTouched): SpacingNodes =>
  pipe(nodes, RAprepend(anchor), RAappend(focus))

/** Anchor, every selected node, then focus. */
const $getTouchedNodes = (selection: RangeSelection): SpacingNodes =>
  pipe(
    selection,
    IdbindTo("selection"),
    Idlet("anchor", $getSelectionAnchor),
    Idlet("focus", $getSelectionFocus),
    Idlet("nodes", $getSelectionNodes),
    Idmap(concatTouchedNodes),
  )

/**
 * Returns every distinct spacing-capable block touched by the selection,
 * in document order.
 */
const $getSelectedSpacingBlocks = (
  selection: BaseSelection | null,
): SpacingBlocks =>
  pipe(
    selection,
    OfromPredicate($isRangeSelection),
    RAfromOption,
    RAflatMap($getTouchedNodes),
    RAfilterMap($getSpacingBlock),
    RAuniq(KEY_EQ),
  )

const $readNodeState = ({ node, state }: NodeStateInput): Option<number> =>
  pipe($getState(node, state), OfromNullable)

const $getBlockSpacing = (node: LexicalNode): BlockSpacing =>
  pipe(
    SPACING_STATES,
    RRmap(IdbindTo("state")),
    RRmap(IdapS("node", node)),
    RRmap($readNodeState),
  )

const toSpacingChange = ({
  spacing,
  property,
}: SpacingPropertyPair): SpacingChange =>
  tuple(property, spacingValueLens(property).get(spacing))

const toSpacingChanges = (spacing: BlockSpacing): SpacingChanges =>
  pipe(
    spacing,
    RAof,
    RAbindTo("spacing"),
    RAapS("property", SPACING_PROPERTIES),
    RAmap(toSpacingChange),
  )

const getSpacingState = ({ property }: SetSpacingSeed): SpacingState =>
  spacingStateLens(property).get(SPACING_STATES)

const getRawSpacingValue = ({
  value,
}: SetSpacingWithState): number | undefined => OtoUndefined(value)

const $writeSpacingState = ({
  node,
  state,
  rawValue,
}: SetSpacingInput): LexicalNode => $setState(node, state, rawValue)

const $setBlockSpacing = (
  node: LexicalNode,
  property: SpacingProperty,
  value: Option<number>,
): LexicalNode =>
  pipe(
    IdDo,
    IdapS("node", node),
    IdapS("property", property),
    IdapS("value", value),
    Idlet("state", getSpacingState),
    Idlet("rawValue", getRawSpacingValue),
    Idmap($writeSpacingState),
  )

const $setChangeIO = ({ change, node }: NodeChange): IO<void> => {
  const writeChange: IO<void> = () => {
    $setBlockSpacing(
      node,
      changePropertyLens.get(change),
      changeValueLens.get(change),
    )
  }
  return writeChange
}

/** Writes every change to the node. Run it inside `editor.update`. */
const $applySpacingChanges = (
  changes: SpacingChanges,
): Handler<LexicalNode> => {
  const applyToNode: Handler<LexicalNode> = (node) =>
    pipe(
      changes,
      RAbindTo("change"),
      RAapS("node", RAof(node)),
      IOtraverseArray($setChangeIO),
      IOasUnit,
      runIO,
    )
  return applyToNode
}

/** Lazy write of a full block spacing to the node. */
const $applyBlockSpacing = (
  node: LexicalNode,
  spacing: BlockSpacing,
): IO<void> =>
  pipe(
    spacing,
    toSpacingChanges,
    RAbindTo("change"),
    RAapS("node", RAof(node)),
    IOtraverseArray($setChangeIO),
    IOasUnit,
  )

const isPresentChange: Predicate<SpacingChange> = flow(
  changeValueLens.get,
  OisSome,
)

const hasSpacing: Predicate<BlockSpacing> = flow(
  toSpacingChanges,
  RAsome(isPresentChange),
)

const $getPreviousNode = (previousState: EditorState): NodeLookup => {
  const $lookup: NodeLookup = (key) => $getNodeByKey(key, previousState)
  return $lookup
}

/**
 * Whether the node did not exist in the given (previously committed) editor
 * state, i.e. it was created during the current update.
 */
const $isNewNode = (previousState: EditorState): Predicate<LexicalNode> =>
  flow(toNodeKey, $getPreviousNode(previousState), OfromNullable, OisNone)

const toPx: CssFormatter = (value) => `${value}px`
const toLineHeight: CssFormatter = (value) => `${value}`

const CSS_BY_SPACING_PROPERTY: CssSpacingTable = {
  [SpacingProperty.LINE_HEIGHT]: {
    cssProperty: "line-height",
    format: toLineHeight,
  },
  [SpacingProperty.SPACE_BEFORE]: { cssProperty: "margin-top", format: toPx },
  [SpacingProperty.SPACE_AFTER]: { cssProperty: "margin-bottom", format: toPx },
}

const getCssSpacing = (property: SpacingProperty): CssSpacing =>
  cssSpacingLens(property).get(CSS_BY_SPACING_PROPERTY)

const toCssSpacing: (change: SpacingChange) => CssSpacing = flow(
  changePropertyLens.get,
  getCssSpacing,
)

const toCssPropertyName: (change: SpacingChange) => string = flow(
  toCssSpacing,
  cssPropertyLens.get,
)

const toOptionFormatter: (change: SpacingChange) => OptionFormatter = flow(
  toCssSpacing,
  cssFormatLens.get,
  Omap,
)

const toFormattedValue: (change: SpacingChange) => Option<string> = pipe(
  toOptionFormatter,
  Rap(changeValueLens.get),
)

const EMPTY_DECLARATION: SpacingDeclaration = { cssProperty: "", value: Onone }

const toSpacingDeclaration = buildFrom<SpacingChange, SpacingDeclaration>(
  EMPTY_DECLARATION,
  [
    flow(toCssPropertyName, declarationPropertyLens.set),
    flow(toFormattedValue, declarationValueLens.set),
  ],
)

/** Maps a block spacing to CSS declarations; None means use the theme default. */
const getSpacingDeclarations: (spacing: BlockSpacing) => SpacingDeclarations =
  flow(toSpacingChanges, RAmap(toSpacingDeclaration))

// CSSOM treats an empty value as removeProperty, restoring the theme default.
const toCssValue: (value: Option<string>) => string = OgetOrElse(constant(""))

const toDeclarationValue: (declaration: SpacingDeclaration) => string = flow(
  declarationValueLens.get,
  toCssValue,
)

const setDeclarationIO = ({
  declaration,
  element,
}: ElementDeclaration): IO<void> => {
  const writeStyle: IO<void> = () => {
    element.style.setProperty(
      declarationPropertyLens.get(declaration),
      toDeclarationValue(declaration),
    )
  }
  return writeStyle
}

/** Lazy write of the block spacing as inline styles on the DOM element. */
const applySpacingToElement = (
  element: HTMLElement,
  spacing: BlockSpacing,
): IO<void> =>
  pipe(
    spacing,
    getSpacingDeclarations,
    RAbindTo("declaration"),
    RAapS("element", RAof(element)),
    IOtraverseArray(setDeclarationIO),
    IOasUnit,
  )

export {
  SpacingProperty,
  EMPTY_SPACING,
  toSpacingChanges,
  $applySpacingChanges,
  parseSpacingValue,
  $isSpacingBlock,
  $getSpacingBlock,
  $getSelectedSpacingBlocks,
  $getBlockSpacing,
  $setBlockSpacing,
  $applyBlockSpacing,
  hasSpacing,
  $isNewNode,
  getSpacingDeclarations,
  applySpacingToElement,
}
export type { BlockSpacing, SpacingChange }
