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
import { map as Rmap } from "fp-ts/Reader"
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
  append as RAappend,
  filterMap as RAfilterMap,
  flatMap as RAflatMap,
  fromOption as RAfromOption,
  map as RAmap,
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
import { buildFrom, type Handler } from "@dictybase/fp-ts-loom"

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

/** Nearest spacing-capable block, starting from (and including) the node. */
const $getSpacingBlock = (node: LexicalNode): Option<ElementNode> =>
  OfromNullable($findMatchingParent(node, $isSpacingBlock))

const toNodeKey = (node: ElementNode): string => node.getKey()

const KEY_EQ = pipe(StringEq, EqContramap(toNodeKey))

/** Anchor, every selected node, then focus. */
const $getTouchedNodes = (selection: RangeSelection): SpacingNodes =>
  pipe(
    selection.getNodes(),
    RAprepend<LexicalNode>(selection.anchor.getNode()),
    RAappend<LexicalNode>(selection.focus.getNode()),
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

const $getBlockSpacing = (node: LexicalNode): BlockSpacing =>
  pipe(
    SPACING_STATES,
    RRmap((state) => OfromNullable($getState(node, state))),
  )

const toSpacingChanges = (spacing: BlockSpacing): SpacingChanges =>
  pipe(
    SPACING_PROPERTIES,
    RAmap(
      (property): SpacingChange =>
        tuple(property, spacingValueLens(property).get(spacing)),
    ),
  )

const $setBlockSpacing = (
  node: LexicalNode,
  property: SpacingProperty,
  value: Option<number>,
): LexicalNode =>
  $setState(
    node,
    spacingStateLens(property).get(SPACING_STATES),
    OtoUndefined(value),
  )

type SetChange = (change: SpacingChange) => IO<void>

const toSetChangeIO = (node: LexicalNode): SetChange => {
  const setChange: SetChange = (change) => {
    const writeChange: IO<void> = () => {
      $setBlockSpacing(
        node,
        changePropertyLens.get(change),
        changeValueLens.get(change),
      )
    }
    return writeChange
  }
  return setChange
}

/** Writes every change to the node. Run it inside `editor.update`. */
const $applySpacingChanges = (
  changes: SpacingChanges,
): Handler<LexicalNode> => {
  const applyToNode: Handler<LexicalNode> = (node) =>
    pipe(changes, IOtraverseArray(toSetChangeIO(node)), IOasUnit)()
  return applyToNode
}

/** Lazy write of a full block spacing to the node. */
const $applyBlockSpacing = (
  node: LexicalNode,
  spacing: BlockSpacing,
): IO<void> =>
  pipe(
    toSpacingChanges(spacing),
    IOtraverseArray(toSetChangeIO(node)),
    IOasUnit,
  )

const hasSpacing = (spacing: BlockSpacing): boolean =>
  pipe(
    SPACING_PROPERTIES,
    RAsome((property) => OisSome(spacingValueLens(property).get(spacing))),
  )

/**
 * Whether the node did not exist in the given (previously committed) editor
 * state, i.e. it was created during the current update.
 */
const $isNewNode = (previousState: EditorState): Predicate<LexicalNode> => {
  const isAbsentFromPreviousState: Predicate<LexicalNode> = (node) =>
    pipe($getNodeByKey(node.getKey(), previousState), OfromNullable, OisNone)
  return isAbsentFromPreviousState
}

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

const toCssSpacing = (change: SpacingChange): CssSpacing =>
  cssSpacingLens(changePropertyLens.get(change)).get(CSS_BY_SPACING_PROPERTY)

const toCssPropertyName: (change: SpacingChange) => string = flow(
  toCssSpacing,
  cssPropertyLens.get,
)

const toFormattedValue = (change: SpacingChange): Option<string> =>
  pipe(
    changeValueLens.get(change),
    Omap(cssFormatLens.get(toCssSpacing(change))),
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

type SetDeclaration = (declaration: SpacingDeclaration) => IO<void>

const toSetDeclarationIO = (element: HTMLElement): SetDeclaration => {
  const setDeclaration: SetDeclaration = (declaration) => {
    const writeStyle: IO<void> = () => {
      element.style.setProperty(
        declarationPropertyLens.get(declaration),
        toCssValue(declarationValueLens.get(declaration)),
      )
    }
    return writeStyle
  }
  return setDeclaration
}

/** Lazy write of the block spacing as inline styles on the DOM element. */
const applySpacingToElement = (
  element: HTMLElement,
  spacing: BlockSpacing,
): IO<void> =>
  pipe(
    spacing,
    getSpacingDeclarations,
    IOtraverseArray(toSetDeclarationIO(element)),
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
