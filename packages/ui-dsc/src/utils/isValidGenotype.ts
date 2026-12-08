import { constFalse, flow, pipe } from "fp-ts/function"
import { and, not, type Predicate } from "fp-ts/Predicate"
import { trim as Strim } from "fp-ts/string"
import { every as Aevery } from "fp-ts/Array"
import {
  fromPredicate as OfromPredicate,
  getOrElse as OgetOrElse,
  map as Omap,
} from "fp-ts/Option"
import { containsMatch } from "@dictybase/fp-ts-loom/predicate/string"
import {
  isNonEmpty,
  isTrimmedAndNonEmpty,
  hasBalancedGenotypeDelimiters,
  splitTopLevel,
} from "./nomenclatureHelpers"

/**
 * Matches hanging colons (`:foo`, `foo:`, `[:foo]`, `[foo:]`, `(:foo)`, `(foo:)`)
 * or consecutive colons (`foo::bar`).
 */
const hasHangingOrDoubleColon: Predicate<string> = containsMatch(
  /(?:^|[([]):|:(?:$|[)\]])|::/,
)

/**
 * Matches valid genotype element characters: letters, digits, underscores,
 * hyphens, plus signs (e.g. `ura+`, `thy+`), colons, brackets,
 * parentheses, and commas/spaces only inside parentheses.
 */
const hasValidElementCharacters: Predicate<string> = containsMatch(
  /^[\w()+:[\]-]+(?:\([\s\w+,:-]*\)[\w()+:[\]-]*)*$/,
)

/**
 * Ensures an element contains at least one alphanumeric identifier character
 * (rejecting bare punctuation like `"-"`, `"+"`, `":"`).
 */
const hasAlphanumericIdentifier: Predicate<string> = containsMatch(/[\dA-Za-z]/)

/**
 * Ensures parentheses `( )` are preceded by an identifier character rather than
 * appearing at the start of an element or immediately after `[` or `:`.
 */
const hasOrphanParentheses: Predicate<string> = containsMatch(/(?:^|[:[])\(/)

/**
 * Ensures square brackets `[ ]` are not attached directly to a preceding or
 * following identifier without a comma or colon separator (e.g. `pDneo67[act6]`
 * or `aarA-[aarA-KO]` without a comma are invalid in a genotype).
 */
const hasUnseparatedBracket: Predicate<string> =
  containsMatch(/[^\s:[]\[|][^\s:\]]/)

const isValidElementFormat: Predicate<string> = pipe(
  isNonEmpty,
  and(hasBalancedGenotypeDelimiters),
  and(not(hasHangingOrDoubleColon)),
  and(not(hasOrphanParentheses)),
  and(not(hasUnseparatedBracket)),
  and(hasAlphanumericIdentifier),
  and(hasValidElementCharacters),
)

/**
 * Validates a single comma-separated genetic element in a genotype
 * (e.g. `wt`, `axeA2`, `gskA-`, `[bsRcas]`, `gskA(K85R):GFP`, `bsR`, `ura+`, `thy-`).
 */
const isValidGeneticElement: Predicate<string> = flow(
  Strim,
  isValidElementFormat,
)

const hasAllValidElements: Predicate<string> = flow(
  splitTopLevel(","),
  Aevery(isValidGeneticElement),
)

/**
 * Checks whether a genotype string conforms to the dictyBase Genotype
 * Nomenclature Guidelines (`https://dictybase.dev/research/nomenclature/show`).
 *
 * Ensures that:
 * - The input is trimmed and non-empty (e.g. `"wt"` or comma-separated genetic elements).
 * - Every comma-separated genetic element is non-empty (no leading, trailing, or double commas).
 * - Brackets `[ ]` (for exogenous constructs) and parentheses `( )` (for alleles/substitutions)
 *   are properly balanced, non-empty, and separated as distinct elements or colon-separated fusions.
 * - No element has hanging or consecutive colons (`:GFP`, `gskA:`, `gskA::GFP`).
 *
 * @param genotype - The genotype string to validate.
 * @returns `true` if the genotype string is valid, `false` otherwise.
 */
const isValidGenotype = (genotype: string): boolean =>
  pipe(
    genotype,
    OfromPredicate(isTrimmedAndNonEmpty),
    Omap(hasAllValidElements),
    OgetOrElse(constFalse),
  )

export { isValidGenotype, isValidGeneticElement }
