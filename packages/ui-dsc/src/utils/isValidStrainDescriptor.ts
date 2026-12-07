import { constFalse, constTrue, pipe, flow } from "fp-ts/function"
import { and, not, or } from "fp-ts/Predicate"
import { trim as Strim } from "fp-ts/string"
import { every as Aevery, reduce as Areduce } from "fp-ts/Array"
import { MonoidAll as BMonoidAll, match as Bmatch } from "fp-ts/boolean"
import {
  fromNullable as OfromNullable,
  fromPredicate as OfromPredicate,
  getOrElse as OgetOrElse,
  map as Omap,
} from "fp-ts/Option"
import {
  match as MOmatch,
  matchCase,
  matchConst,
} from "@dictybase/fp-ts-loom/matchopt"
import { minStringLength, stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { containsMatch } from "@dictybase/fp-ts-loom/predicate/string"
import { match } from "ts-pattern"

/**
 * Recognized special bracketed annotations from the dictyBase Strain
 * Nomenclature Guidelines (`https://dictybase.dev/research/nomenclature/show`):
 * - `[unk]`: gene fusion to an unknown promoter
 * - `[OE]`: overexpressor under the control of an unspecified promoter
 * - `[KD]`: knockdown strain when the method is unknown
 * - `[AS]`: antisense strain
 * - `[RNAi]`: interference RNA strain
 * - `[inviable]`: precedes strains described as inviable
 */
const SPECIAL_BRACKET_ANNOTATIONS = new Set([
  "unk",
  "OE",
  "KD",
  "AS",
  "RNAi",
  "inviable",
])

/**
 * Valid promoter or locus identifier inside `[ ]` (e.g. `act15`, `cotB`, `pyr5-6`, `DDB_G0285425`, `smp3`).
 */
const isPromoterIdentifier = containsMatch(/^[A-Za-z]\w*(?:-[\dA-Za-z]+)*$/)

/**
 * Valid gene, protein, marker, or strain locus identifier (e.g. `regA`, `act15`, `pyr5-6`,
 * `Hs-OCRL`, `DDB_G0280527`, `GFP`, `AX4`).
 */
const isGeneOrMarkerIdentifier = containsMatch(/^[A-Za-z]\w*(?:-[\dA-Za-z]+)*$/)

/**
 * Valid content inside `( )` representing a substitution, truncation, or mutant allele:
 * - Amino acid substitution(s): e.g. `D212A`, `G917D`, `A1847G, A1939T`
 * - Truncation or insertion range: e.g. `1-1114`, `1-121:262-858`, `1-476:MTRSLRKVEKLKNSEPTLCTK:479-2380`
 * - Allele designation: e.g. `AK235`, `AK202ts`
 */
const isValidMutationContent = containsMatch(
  /^(?:[\dA-Za-z]+(?:-[\dA-Za-z]+)*(?::[\dA-Za-z]+(?:-[\dA-Za-z]+)*)*|[A-Za-z]\d+[A-Za-z](?:,\s*[A-Za-z]\d+[A-Za-z])*)$/,
)

/**
 * Pattern matching a single fusion/allele segment after stripping optional `<sup>...</sup>` suffix:
 * - Optional leading bracketed annotations/promoters (e.g. `[inviable]`, `[AS]`, `[act15]`)
 * - Followed by either:
 *   1. Pure bracketed segment `[promoter]` or `[smp3]-`
 *   2. Gene/marker identifier with optional `(substitution or truncation)` and optional `-`
 */
const SEGMENT_PATTERN =
  /^(?:\[([^()[\]]+)])*(?:([A-Za-z]\w*(?:-[\dA-Za-z]+)*)(?:\(([^()[\]]+)\))?(-)?|(-))$/

const hasAngleBracket = containsMatch(/[<>]/)
const hasEmptyDelimiterPair = containsMatch(/\[]|\(\)/)
const isPureBracketSegment = containsMatch(/^\[([^()[\]]+)]$/)
const isBracketHyphenSegment = containsMatch(/^\[([^()[\]]+)]-$/)
const isNonEmpty = minStringLength(1)

type DelimiterState = {
  bracketDepth: number
  parenDepth: number
  valid: boolean
}

type SplitState = {
  parts: Array<string>
  current: string
  depth: number
}

/**
 * Strips valid HTML `<sup>...</sup>` allele superscript tags (e.g. `<sup>-</sup>`, `<sup>ts</sup>`)
 * by converting them to their plain-text allele suffix equivalent for validation.
 *
 * @param input - Raw strain descriptor string.
 * @returns Normalized string with `<sup>` tags converted, or `""` if malformed HTML tags exist.
 */
const normalizeSuperscriptTags = MOmatch<string, string>("", [
  matchCase(not(hasAngleBracket), (input) => input),
  matchCase(hasAngleBracket, (input) => {
    const stripped = input.replaceAll(/<sup>(-|[\dA-Za-z]+)<\/sup>/g, "$1")
    return pipe(
      hasAngleBracket(stripped),
      Bmatch(
        () => stripped,
        () => "",
      ),
    )
  }),
])

/**
 * Updates delimiter balance state for a single character.
 *
 * @param state - Current delimiter state.
 * @param character - Next character to evaluate.
 * @returns Updated delimiter state.
 */
const stepDelimiterState = (
  state: DelimiterState,
  character: string,
): DelimiterState =>
  pipe(
    state.valid,
    Bmatch(
      () => state,
      () =>
        match(character)
          .with("[", () => ({
            ...state,
            bracketDepth: state.bracketDepth + 1,
            valid: state.bracketDepth === 0 && state.parenDepth === 0,
          }))
          .with("]", () => ({
            ...state,
            bracketDepth: state.bracketDepth - 1,
            valid: state.bracketDepth === 1 && state.parenDepth === 0,
          }))
          .with("(", () => ({
            ...state,
            parenDepth: state.parenDepth + 1,
            valid: state.parenDepth === 0 && state.bracketDepth === 0,
          }))
          .with(")", () => ({
            ...state,
            parenDepth: state.parenDepth - 1,
            valid: state.parenDepth === 1 && state.bracketDepth === 0,
          }))
          .otherwise(() => state),
    ),
  )

/**
 * Checks that square brackets `[ ]` and parentheses `( )` are balanced, unnested,
 * and non-empty (`[]` and `()` are invalid).
 *
 * @param input - Strain descriptor string.
 * @returns `true` when all brackets and parentheses are properly balanced and non-empty.
 */
const hasBalancedDelimiters = MOmatch<string, boolean>(false, [
  matchConst(hasEmptyDelimiterPair, false),
  matchCase(not(hasEmptyDelimiterPair), (input) => {
    const finalState = pipe(
      [...input],
      Areduce(
        { bracketDepth: 0, parenDepth: 0, valid: true },
        stepDelimiterState,
      ),
    )
    return (
      finalState.valid &&
      finalState.bracketDepth === 0 &&
      finalState.parenDepth === 0
    )
  }),
])

/**
 * Splits a string by a delimiter character only when outside of `[ ]` and `( )`.
 *
 * @param delimiter - Single-character delimiter (`/` or `:`).
 * @returns Function that splits a string by `delimiter` at top level.
 */
const splitTopLevel =
  (delimiter: "/" | ":") =>
  (input: string): Array<string> => {
    const finalState = pipe(
      [...input],
      Areduce(
        { parts: [] as Array<string>, current: "", depth: 0 },
        (state: SplitState, character: string): SplitState =>
          match(character)
            .with("[", "(", () => ({
              ...state,
              current: `${state.current}${character}`,
              depth: state.depth + 1,
            }))
            .with("]", ")", () => ({
              ...state,
              current: `${state.current}${character}`,
              depth: state.depth - 1,
            }))
            .when(
              (char) => char === delimiter && state.depth === 0,
              () => ({
                parts: [...state.parts, state.current],
                current: "",
                depth: state.depth,
              }),
            )
            .otherwise(() => ({
              ...state,
              current: `${state.current}${character}`,
            })),
      ),
    )

    return [...finalState.parts, finalState.current]
  }

/**
 * Checks whether the content of a `[...]` bracket is a valid special annotation
 * (`[unk]`, `[OE]`, `[KD]`, `[AS]`, `[RNAi]`, `[inviable]`) or promoter gene identifier.
 *
 * @param content - Content inside square brackets.
 * @returns `true` if valid bracket content.
 */
const isValidBracketContent = pipe(
  (content: string) => SPECIAL_BRACKET_ANNOTATIONS.has(content),
  or(isPromoterIdentifier),
)

/**
 * Validates all `[...]` bracket groups within a segment.
 *
 * @param segment - A single descriptor segment.
 * @returns `true` if every bracket group in the segment has valid content.
 */
const hasValidBracketsInSegment = (segment: string): boolean =>
  pipe(
    [...segment.matchAll(/\[([^()[\]]+)]/g)],
    Aevery((matchResult) => isValidBracketContent(matchResult[1] as string)),
  )

const isGenePartValid = flow(
  OfromNullable<string | undefined>,
  Omap(isGeneOrMarkerIdentifier),
  OgetOrElse(constFalse),
)

const isMutationPartValid = flow(
  OfromNullable<string | undefined>,
  Omap(isValidMutationContent),
  OgetOrElse(constTrue),
)

const isBracketHyphenMatch = flow(
  OfromNullable<string | undefined>,
  Omap(stringEq("-")),
  OgetOrElse(constFalse),
)

/**
 * Evaluates a regex match result for a non-pure-bracket segment.
 *
 * @param segment - The raw segment string.
 * @param matchResult - Executed `SEGMENT_PATTERN` match result.
 * @returns `true` when the segment's identifier and optional mutation are valid.
 */
const evaluateSegmentMatch = (
  segment: string,
  matchResult: RegExpExecArray,
): boolean => {
  const geneOrMarker = matchResult[2]
  const mutationContent = matchResult[3]
  const bracketOnlyHyphen = matchResult[5]

  return pipe(
    isBracketHyphenMatch(bracketOnlyHyphen),
    Bmatch(
      () =>
        BMonoidAll.concat(
          isGenePartValid(geneOrMarker),
          isMutationPartValid(mutationContent),
        ),
      () => isBracketHyphenSegment(segment),
    ),
  )
}

const matchNonPureBracketSegment = (validSegment: string): boolean =>
  pipe(
    SEGMENT_PATTERN.exec(validSegment),
    OfromNullable,
    Omap((matchResult) => evaluateSegmentMatch(validSegment, matchResult)),
    OgetOrElse(constFalse),
  )

/**
 * Validates a single `:`-separated segment within a compound mutant component.
 *
 * @param segment - A single segment (e.g. `[act15]`, `regA-`, `cepL(1-1114)`, `[AS]deeJ`, `[smp3]-`).
 * @param isFusionPart - Whether this segment is part of a `:`-separated fusion construct.
 * @returns `true` when the segment conforms to strain descriptor nomenclature.
 */
const isValidFusionSegment = (
  segment: string,
  isFusionPart: boolean,
): boolean =>
  pipe(
    segment,
    OfromPredicate(and(hasValidBracketsInSegment)(isNonEmpty)),
    Omap(
      MOmatch<string, boolean>(false, [
        matchConst(isPureBracketSegment, isFusionPart),
        matchCase(not(isPureBracketSegment), matchNonPureBracketSegment),
      ]),
    ),
    OgetOrElse(constFalse),
  )

const validateFusionSegments = (nonEmptyComponent: string): boolean => {
  const fusionSegments = splitTopLevel(":")(nonEmptyComponent)
  const isFusion = fusionSegments.length > 1
  return pipe(
    fusionSegments,
    Aevery((segment) => isValidFusionSegment(segment, isFusion)),
  )
}

/**
 * Validates a single `/`-separated compound mutant component
 * (e.g. `gene-`, `[promoter]:gene(substitution):marker`, `[AS]deeJ`).
 *
 * @param component - A `/`-separated component of the strain descriptor.
 * @returns `true` when the component is valid.
 */
const isValidCompoundComponent = flow(
  OfromPredicate(isNonEmpty),
  Omap(validateFusionSegments),
  OgetOrElse(constFalse),
)

const isTrimmedAndNonEmpty = (descriptor: string): boolean =>
  pipe(descriptor, Strim, and(stringEq(descriptor))(isNonEmpty))

const isValidCompoundStrain = flow(
  splitTopLevel("/"),
  Aevery(isValidCompoundComponent),
)
/**
 * Checks whether a strain descriptor string conforms to the dictyBase
 * Strain Nomenclature Guidelines (`https://dictybase.dev/research/nomenclature/show`).
 *
 * @param descriptor - The strain descriptor string to validate.
 * @returns `true` if the strain descriptor is valid, `false` otherwise.
 */
const isValidStrainDescriptor = (descriptor: string): boolean =>
  pipe(
    descriptor,
    OfromPredicate(isTrimmedAndNonEmpty),
    Omap(normalizeSuperscriptTags),
    Omap(
      pipe(isNonEmpty, and(hasBalancedDelimiters), and(isValidCompoundStrain)),
    ),
    OgetOrElse(constFalse),
  )

export { isValidStrainDescriptor }
