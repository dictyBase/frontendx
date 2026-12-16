import { pipe } from "fp-ts/function"
import { and, not, type Predicate } from "fp-ts/Predicate"
import { trim as Strim } from "fp-ts/string"
import { reduce as Areduce } from "fp-ts/Array"
import { match as Bmatch } from "fp-ts/boolean"
import {
  match as MOmatch,
  matchCase,
  matchConst,
} from "@dictybase/fp-ts-loom/matchopt"
import { minStringLength, stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { containsMatch } from "@dictybase/fp-ts-loom/predicate/string"
import { match } from "ts-pattern"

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

type TopLevelDelimiter = "/" | ":" | ","

type BalanceOptions = {
  allowParensInsideBrackets?: boolean
}

const isNonEmpty: Predicate<string> = minStringLength(1)
const hasEmptyDelimiterPair: Predicate<string> = containsMatch(/\[]|\(\)/)

/**
 * Checks that a string is non-empty and has no leading or trailing whitespace.
 *
 * @param input - String to check.
 * @returns `true` if `input` is non-empty and equals its trimmed form.
 */
const isTrimmedAndNonEmpty: Predicate<string> = (input) =>
  pipe(input, Strim, and(stringEq(input))(isNonEmpty))

/**
 * Creates a character-step reducer for tracking `[ ]` and `( )` delimiter balance.
 *
 * @param options - Configuration for whether `( )` may appear inside `[ ]`.
 * @returns Reducer function for `DelimiterState`.
 */
const createStepDelimiterState =
  ({ allowParensInsideBrackets = false }: BalanceOptions = {}) =>
  (state: DelimiterState, character: string): DelimiterState =>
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
              valid:
                state.parenDepth === 0 &&
                (allowParensInsideBrackets || state.bracketDepth === 0),
            }))
            .with(")", () => ({
              ...state,
              parenDepth: state.parenDepth - 1,
              valid:
                state.parenDepth === 1 &&
                (allowParensInsideBrackets || state.bracketDepth === 0),
            }))
            .otherwise(() => state),
      ),
    )

/**
 * Builds a predicate that checks whether `[ ]` and `( )` delimiters are balanced
 * and non-empty (`[]` and `()` are rejected).
 *
 * @param options - Configuration for whether `( )` may appear inside `[ ]`.
 * @returns A `Predicate<string>` validating delimiter balance.
 */
const createBalancedDelimitersPredicate = (
  options: BalanceOptions = {},
): Predicate<string> => {
  const stepState = createStepDelimiterState(options)
  return MOmatch<string, boolean>(false, [
    matchConst(hasEmptyDelimiterPair, false),
    matchCase(not(hasEmptyDelimiterPair), (input) => {
      const finalState = pipe(
        [...input],
        Areduce({ bracketDepth: 0, parenDepth: 0, valid: true }, stepState),
      )
      return (
        finalState.valid &&
        finalState.bracketDepth === 0 &&
        finalState.parenDepth === 0
      )
    }),
  ])
}

/**
 * Strict delimiter balance predicate where `[ ]` and `( )` cannot be nested.
 */
const hasBalancedDelimiters: Predicate<string> =
  createBalancedDelimitersPredicate({
    allowParensInsideBrackets: false,
  })

/**
 * Genotype delimiter balance predicate where `( )` may appear inside `[ ]`
 * (e.g. `[act15:gskA(K85R):GFP]`).
 */
const hasBalancedGenotypeDelimiters: Predicate<string> =
  createBalancedDelimitersPredicate({
    allowParensInsideBrackets: true,
  })

/**
 * Splits a string by a top-level delimiter character only when outside of `[ ]` and `( )`.
 *
 * @param delimiter - Single-character delimiter (`/` | `:` | `,`).
 * @returns Function that splits a string by `delimiter` at top level.
 */
const splitTopLevel =
  (delimiter: TopLevelDelimiter) =>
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

export {
  isNonEmpty,
  hasEmptyDelimiterPair,
  isTrimmedAndNonEmpty,
  createBalancedDelimitersPredicate,
  hasBalancedDelimiters,
  hasBalancedGenotypeDelimiters,
  splitTopLevel,
  type DelimiterState,
  type SplitState,
  type TopLevelDelimiter,
}
