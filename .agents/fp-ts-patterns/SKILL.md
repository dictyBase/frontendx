---
name: fp-ts-patterns
description: Guide for using fp-ts and @dictybase/fp-ts-loom functional programming patterns in this codebase
---

# fp-ts & @dictybase/fp-ts-loom Patterns

Comprehensive guide for functional programming with `fp-ts` and `@dictybase/fp-ts-loom` based on established patterns in this codebase.

## Core Principles

1. **Use aliased imports** for `fp-ts` modules to avoid naming conflicts (e.g., `Amap`, `Omap`, `TEmap`), except `and`, `or`, and `not` from `fp-ts/Predicate` which are imported directly without renaming
2. **Use `@dictybase/fp-ts-loom` primitives** for React nodes, views, wrappers/endomorphisms, event handlers, `useEffect` lifecycles, predicates, Option matching, string monoids, safe number parsing, and effect runners
3. **Use `pipe` and `flow` for composition** — all transformations flow through `pipe` or point-free `flow`
4. **Limit nested `pipe` calls to at most two levels** — if a pipeline requires more than two levels of nested `pipe` calls, extract the inner pipelines into named helper functions or point-free `flow` compositions to reduce complexity
5. **Compose predicates with `pipe`, `flow`, `and`, `or`, `not`, and `Pcontramap`** — never use raw logical operators (`!`, `&&`, `||`, `??`), nested curried `and(b)(a)` calls, or inline arrow functions inside `and(...)`
6. **Use `constTrue`, `constFalse`, and `constVoid` from `fp-ts/function`** instead of `constant(true)`, `constant(false)`, `() => true`, `() => false`, or `() => {}`
7. **Avoid `null`/`undefined` and ternaries** — use `Option` from `fp-ts` and `fromOptionNode` / `whenNode` / `Bmatch`
8. **Handle errors functionally** — use `TaskEither` for async, `Either` for sync, and `LoomError` / `constError` for typed errors
9. **Use `runIO`, `toEither`, and `runTask`** at effect boundaries instead of trailing `()()` invocation syntax
10. **Never use `chain`** — always use `flatMap` (the modern name)

## Import Naming Conventions

### `fp-ts` Imports

```ts
// Function composition & constant thunks
import { pipe, flow, constant, constTrue, constFalse, constVoid } from "fp-ts/function"

// Option (replaces null/undefined)
import {
  fromNullable as OfromNullable,
  fromPredicate as OfromPredicate,
  map as Omap,
  getOrElse as OgetOrElse,
  match as Omatch,
  flatMap as OflatMap,
  filter as Ofilter,
  bind as Obind,
  let as Olet,
  of as Oof,
  none,
  some,
  isSome,
  isNone,
  type Option,
} from "fp-ts/Option"

// Either
import {
  map as Emap,
  match as Ematch,
  flatMap as EflatMap,
  fromPredicate as EfromPredicate,
  left as Eleft,
  right as Eright,
  isLeft as EisLeft,
  isRight as EisRight,
  fromOption as EfromOption,
  bindTo as EbindTo,
  bind as Ebind,
  let as Elet,
  type Either,
} from "fp-ts/Either"

// TaskEither (async with error handling)
import {
  Do as TEDo,
  bind as TEbind,
  tryCatch as TEtryCatch,
  map as TEmap,
  mapLeft as TEmapLeft,
  fromOption as TEfromOption,
  fromEither as TEfromEither,
  flatMap as TEflatMap,
  filterOrElse as TEfilterOrElse,
  match as TEmatch,
  let as TElet,
  right as TEright,
  left as TEleft,
  of as TEof,
  type TaskEither,
} from "fp-ts/TaskEither"

// Array & ReadonlyArray operations
import {
  map as Amap,
  filter as Afilter,
  filterMap as AfilterMap,
  reduce as Areduce,
  compact as Acompact,
  findFirst as AfindFirst,
  uniq as Auniq,
  head as Ahead,
  match as Amatch,
  elem as Aelem,
  concat as Aconcat,
  concatW as AconcatW,
  size as Asize,
  sort as Asort,
  intersperse as Aintersperse,
  mapWithIndex as AmapWithIndex,
  flatten as Aflatten,
  every as Aevery,
} from "fp-ts/Array"

import {
  filter as RAfilter,
  filterMap as RAfilterMap,
  map as RAmap,
  init as RAinit,
  last as RAlast,
  takeLeft as RAtakeLeft,
  intercalate as RAintercalate,
  difference as RAdifference,
  head as RAhead,
  matchLeft as RAmatchLeft,
} from "fp-ts/ReadonlyArray"

// Boolean operations
import { match as Bmatch, MonoidAll as BMonoidAll, MonoidAny as BMonoidAny } from "fp-ts/boolean"

// String operations
import {
  isEmpty as SisEmpty,
  split as Ssplit,
  Eq as SEq,
  Ord as SOrd,
  Monoid as SMonoid,
  Semigroup as SSemigroup,
  trim as Strim,
  replace as Sreplace,
  slice as Sslice,
  startsWith as SstartsWith,
} from "fp-ts/string"

// Predicate
import { not, and, or, contramap as Pcontramap, type Predicate } from "fp-ts/Predicate"
```

### `@dictybase/fp-ts-loom` Imports

Import from the root `@dictybase/fp-ts-loom` barrel or from focused subpath entrypoints:

```ts
// Root barrel
import {
  // ReactNode monoid & conditional rendering
  MonoidNode,
  intercalateNode,
  foldNodes,
  joinNodes,
  fromOptionNode,
  whenNode,
  // Views (horizontal composition)
  type View,
  type ContextualWrapper,
  getViewSemigroup,
  getViewMonoid,
  foldViews,
  intercalateViews,
  contramapView,
  wrapView,
  wrapViewWith,
  guardView,
  // Endomorphisms & wrappers (vertical & state composition)
  type Wrapper,
  MonoidWrapper,
  MonoidWrapperOuter,
  getEndomorphismMonoid,
  foldEndomorphisms,
  foldWrappers,
  nestWrappers,
  whenEndomorphism,
  buildFrom,
  // Event handlers & predicate guards
  type Handler,
  getHandlerMonoid,
  foldHandlers,
  when,
  contramapHandler,
  // Effects & cleanups (useEffect)
  type Cleanup,
  type Effect,
  MonoidCleanup,
  MonoidEffect,
  foldCleanups,
  foldEffects,
  fromMount,
  whenEffect,
  // Option pattern matching (first-match-wins)
  type Case,
  matchCase,
  matchConst,
  matchDefault,
  match as MOmatch,
  // String monoids & formatting
  separatorMonoid,
  Space,
  Comma,
  Semicolon,
  Colon,
  Label,
  MiddleDot,
  EmDash,
  Newline,
  joinSpace,
  joinComma,
  joinSemicolon,
  joinMiddleDot,
  joinLines,
  collapseWhitespace,
  wrap,
  parens,
  brackets,
  quote,
  period,
  mapNonEmpty,
  concatFields,
  // Predicates
  intBetween,
  intBetweenInclusive,
  minStringLength,
  maxStringLength,
  stringLengthEq,
  stringLengthBetween,
  stringEq,
  notEqualString,
  notEqualNumber,
  containsMatch,
  minLength,
  maxLength,
  lengthEq,
  // Errors, parsing, and array filtering
  type LoomError,
  constError,
  type ParseError,
  parseInt,
  parseFloat,
  parseWith,
  // Effect runners
  runIO,
  toEither,
  runTask,
  // Void monoid
  SemigroupVoid,
  MonoidVoid,
} from "@dictybase/fp-ts-loom"
```

---

## Pattern 1: ReactNode Rendering (`@dictybase/fp-ts-loom/node`)

Treat `ReactNode` elements as algebraic values using `fromOptionNode`, `whenNode`, `foldNodes`, `joinNodes`, and `MonoidNode` — eliminating `null`, `&&`, and ternaries in JSX. Every empty branch renders `<></>`.

### Unwrapping `Option<ReactNode>` with `fromOptionNode`

Instead of ending every `Option<ReactNode>` pipeline with `OgetOrElse(() => <></>)`, use `fromOptionNode`:

```tsx
import type { ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { fromNullable as OfromNullable, map as Omap } from "fp-ts/Option"
import { fromOptionNode } from "@dictybase/fp-ts-loom/node"

const DoiLink = ({ doi }: { doi: string | null | undefined }): ReactNode =>
  pipe(
    doi,
    OfromNullable,
    Omap((value): ReactNode => <a href={`https://doi.org/${value}`}>Full Text</a>),
    fromOptionNode,
  )
```

### Conditional Rendering with `whenNode`

Instead of `pipe(condition, Bmatch(() => <></>, () => <Alert />))`, use `whenNode`:

```tsx
import { whenNode } from "@dictybase/fp-ts-loom/node"

{whenNode(isLoading)(() => (
  <CircularProgress size={20} />
))}
```

### Joining & Intercalating `ReactNode` Lists with `foldNodes` and `joinNodes`

```tsx
import { pipe } from "fp-ts/function"
import { map as RAmap } from "fp-ts/ReadonlyArray"
import { foldNodes, joinNodes } from "@dictybase/fp-ts-loom/node"

const joinWithComma = joinNodes(<span>, </span>)

const AuthorList = ({ authors }: { authors: ReadonlyArray<string> }) =>
  pipe(
    authors,
    RAmap((name) => <span key={name}>{name}</span>),
    joinWithComma,
  )

const HeaderPair = ({ id, label }: { id: string; label: string }) =>
  foldNodes([<code key="id">{id}</code>, " ", <strong key="label">{label}</strong>])
```

---

## Pattern 2: Horizontal View Composition (`@dictybase/fp-ts-loom/view`)

Every React component `(properties: P) => ReactNode` is a `View<P>` (`Reader<P, ReactNode>`). Compose views that share props without writing glue wrapper components:

```tsx
import { pipe } from "fp-ts/function"
import {
  type View,
  type ContextualWrapper,
  foldViews,
  intercalateViews,
  guardView,
  wrapView,
  wrapViewWith,
  contramapView,
} from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>

const StrainId: View<Strain> = ({ id }) => <code>{id}</code>
const StrainLabel: View<Strain> = ({ label }) => <strong>{label}</strong>
const StockBadge: View<Strain> = () => <span>In stock</span>

// Guard a view with a predicate on its props
const GuardedStockBadge = pipe(
  StockBadge,
  guardView(({ inStock }: Strain) => inStock),
)

// Join views horizontally with a separator
const StrainTitle = intercalateViews(" — ")([StrainId, StrainLabel])

// Wrap combined views with an outer element that reads props
const inLabeledSection: ContextualWrapper<Strain> = ({ label }, body) => (
  <section aria-label={label}>{body}</section>
)

const StrainCardView: View<Strain> = pipe(
  [StrainTitle, GuardedStockBadge],
  foldViews,
  wrapViewWith(inLabeledSection),
)

// Adapt a View<Strain> to accept a parent prop type via contramapView
type CartItem = Readonly<{ strain: Strain; quantity: number }>
const CartStrainView: View<CartItem> = pipe(
  StrainCardView,
  contramapView(({ strain }: CartItem) => strain),
)
```

---

## Pattern 3: Vertical Wrappers & State Endomorphisms (`@dictybase/fp-ts-loom/endomorphism`)

### Flattening Provider / Layout Pyramids with `nestWrappers`

`Wrapper` is `Endomorphism<ReactNode>` (`(node: ReactNode) => ReactNode`). `nestWrappers` composes wrappers in outer-to-inner JSX order, turning deeply nested provider trees into a flat array:

```tsx
import { nestWrappers, type Wrapper } from "@dictybase/fp-ts-loom/endomorphism"

const withApollo: Wrapper = (node) => <ApolloProvider client={client}>{node}</ApolloProvider>
const withLogto: Wrapper = (node) => <LogtoProvider config={logtoConfig}>{node}</LogtoProvider>
const withTheme: Wrapper = (node) => <ThemeProvider>{node}</ThemeProvider>
const withErrorBoundary: Wrapper = (node) => <ErrorBoundary>{node}</ErrorBoundary>

const wrapApp = nestWrappers([
  withApollo,
  withLogto,
  withTheme,
  withErrorBoundary,
])

const App = () => wrapApp(<DscApp />)
```

### Pure State Transitions with `foldEndomorphisms`, `whenEndomorphism`, and `buildFrom`

Compose multiple `Endomorphism<State>` updates into a single function suitable for `setState`:

```ts
import type { Endomorphism } from "fp-ts/Endomorphism"
import { pipe } from "fp-ts/function"
import {
  foldEndomorphisms,
  whenEndomorphism,
  buildFrom,
} from "@dictybase/fp-ts-loom/endomorphism"

type FormState = Readonly<{
  value: string
  loading: boolean
  isEditing: boolean
}>

const clearInput: Endomorphism<FormState> = (state) => ({ ...state, value: "" })
const stopLoading: Endomorphism<FormState> = (state) => ({ ...state, loading: false })
const exitEditing: Endomorphism<FormState> = (state) => ({ ...state, isEditing: false })

// Single composite state updater for setState
const resetAfterSave: Endomorphism<FormState> = foldEndomorphisms([
  clearInput,
  stopLoading,
  exitEditing,
])

// Conditional state transition
const trimWhenLong = pipe(
  (s: string) => s.slice(0, 100),
  whenEndomorphism((s: string) => s.length > 100),
)
```

Use `buildFrom` to construct a target object from an input by folding a list of `Reader<Input, Endomorphism<Target>>` recipes onto an initial value:

```ts
const buildFilter = buildFrom<URLSearchParams, StrainListFilter>(
  defaultFilter,
  [applyGroupRecipe, applyLabelRecipe, applySummaryRecipe],
)
```

---

## Pattern 4: Event Handlers & Predicate Guards (`@dictybase/fp-ts-loom/handler`)

Represent event callbacks as `Handler<E>` (`Reader<E, void>`). Combine multiple handlers with `foldHandlers`, guard them with `when(predicate)`, and extract event payloads with `contramapHandler`:

```ts
import type { KeyboardEvent, ChangeEvent } from "react"
import { pipe } from "fp-ts/function"
import {
  type Handler,
  foldHandlers,
  when,
  contramapHandler,
} from "@dictybase/fp-ts-loom/handler"
import { not } from "fp-ts/Predicate"
import { isEmpty as SisEmpty, trim as Strim } from "fp-ts/string"

const isNonEmpty = pipe(Strim, (t) => !SisEmpty(t))

// Adapt a string handler to a React ChangeEvent<HTMLInputElement>
const onTextChange = (setText: Handler<string>): Handler<ChangeEvent<HTMLInputElement>> =>
  pipe(
    setText,
    contramapHandler((event: ChangeEvent<HTMLInputElement>) => event.currentTarget.value),
  )

// Guard a handler with a predicate and sequence multiple handlers
const isEnterKey = (event: KeyboardEvent<HTMLInputElement>): boolean =>
  event.key === "Enter"

const isEscapeKey = (event: KeyboardEvent<HTMLInputElement>): boolean =>
  event.key === "Escape"

const handleKeyDown = foldHandlers<KeyboardEvent<HTMLInputElement>>([
  pipe(submitForm, when(isEnterKey)),
  pipe(closeInput, when(isEscapeKey)),
])
```

---

## Pattern 5: Declarative `useEffect` Lifecycles (`@dictybase/fp-ts-loom/effect`)

Represent mount/cleanup lifecycles as `Effect` (`IO<Cleanup>`, i.e., `() => () => void`). Lift mount-only actions with `fromMount`, guard effects with `whenEffect`, and combine multiple effects with `foldEffects` + `runIO`:

```ts
import { useEffect } from "react"
import { pipe } from "fp-ts/function"
import {
  type Effect,
  type Cleanup,
  fromMount,
  whenEffect,
  foldEffects,
  foldCleanups,
} from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"

const focusInputEffect = (inputRef: React.RefObject<HTMLInputElement | null>): Effect =>
  fromMount(() => {
    inputRef.current?.focus()
  })

const lockScrollEffect: Effect = () => {
  const previous = document.body.style.overflow
  document.body.style.overflow = "hidden"
  return () => {
    document.body.style.overflow = previous
  }
}

// Inside component:
useEffect(
  () =>
    pipe(
      foldEffects([focusInputEffect(inputReference), lockScrollEffect]),
      whenEffect(isExpanded),
      runIO,
    ),
  [isExpanded],
)
```

---

## Pattern 6: Option Matching & Dispatch (`@dictybase/fp-ts-loom/matchopt`)

Use `matchCase`, `matchConst`, `matchDefault`, and `match` from `@dictybase/fp-ts-loom/matchopt` for lazy, first-match-wins predicate dispatch without `if / else if` chains:

```ts
import {
  match,
  matchCase,
  matchConst,
} from "@dictybase/fp-ts-loom/matchopt"
import { intBetween, minStringLength } from "@dictybase/fp-ts-loom/predicate/ord"

const classifyScore = match<number, string>("low", [
  matchConst(intBetween(90, 101), "excellent"),
  matchConst(intBetween(70, 90), "good"),
  matchCase(intBetween(50, 70), (score) => `borderline (${score})`),
])
```

---

## Pattern 7: String Monoids & Formatting (`@dictybase/fp-ts-loom/string`)

`separatorMonoid` and its prebuilt instances (`Space`, `Comma`, `Semicolon`, `Colon`, `Label`, `MiddleDot`, `EmDash`, `Newline`, plus `joinSpace`, `joinComma`, `joinSemicolon`, `joinMiddleDot`, `joinLines`) automatically drop empty strings `""` along with their separator, so optional string parts require zero branching:

```ts
import { pipe } from "fp-ts/function"
import {
  Space,
  Comma,
  Colon,
  joinSpace,
  joinComma,
  parens,
  brackets,
  quote,
  mapNonEmpty,
  collapseWhitespace,
  concatFields,
} from "@dictybase/fp-ts-loom/string"

// Empty strings automatically drop out along with their separator!
const getDepositorName = ({
  first_name = "",
  last_name = "",
}: {
  first_name?: string
  last_name?: string
}): string => joinSpace([first_name, last_name])

// Wrap only when non-empty; empty string stays "" and drops out of joinSpace
const formatYear = mapNonEmpty(parens) // "2010" -> "(2010)", "" -> ""

// Combine volume and pages with Colon ("276:5235-5239"), dropping out if one is empty
const formatCitation = (author: string, year: string, title: string) =>
  joinSpace([author, formatYear(year), mapNonEmpty(quote)(title)])

// Combine multiple record field extractors with concatFields
type Publication = { author: string; year: string; journal: string }
const formatPubSummary = concatFields<Publication>(Space)([
  (p) => p.author,
  (p) => formatYear(p.year),
  (p) => p.journal,
])
```

---

## Pattern 8: Predicates, Typed Errors, & Safe Number Parsing (`@dictybase/fp-ts-loom`)

### Composable Predicates (`predicate/ord`, `predicate/string`, `predicate/array`)

```ts
import { pipe } from "fp-ts/function"
import { and } from "fp-ts/Predicate"
import {
  intBetween,
  intBetweenInclusive,
  minStringLength,
  maxStringLength,
  stringLengthEq,
  stringEq,
  notEqualString,
  notEqualNumber,
} from "@dictybase/fp-ts-loom/predicate/ord"
import {
  containsMatch,
  stringLengthBetween,
} from "@dictybase/fp-ts-loom/predicate/string"
import {
  minLength,
  maxLength,
  lengthEq,
} from "@dictybase/fp-ts-loom/predicate/array"

// Regex predicate that uses String.search (safe even with /g or /y flags)
const hasDigit = containsMatch(/\d/)

// Combined string validation predicate
const isValidSearchQuery = pipe(
  stringLengthBetween(3, 100),
  and(notEqualString("all")),
)
```

### Point-Free Predicates with `flow`, Linear `pipe` Composition, & `constTrue` / `constFalse`

When building multi-step validation pipelines (see `packages/ui-dsc/src/utils/isValidStrainDescriptor.ts`):
1. **Define multi-step predicates point-free with `flow`** instead of writing inline arrow functions inside `and(...)`.
2. **Chain predicates linearly inside `pipe(p1, and(p2), and(p3))`** instead of nesting curried calls `and(p3)(and(p2)(p1))`.
3. **Use `constFalse` and `constTrue` from `fp-ts/function`** with `OgetOrElse` (or as an always-matching `Predicate<T>`) instead of `constant(false)`, `constant(true)`, `() => false`, or `() => true`.

```ts
import { constFalse, constTrue, flow, pipe } from "fp-ts/function"
import { and, not, or } from "fp-ts/Predicate"
import { every as Aevery } from "fp-ts/Array"
import {
  fromNullable as OfromNullable,
  fromPredicate as OfromPredicate,
  getOrElse as OgetOrElse,
  map as Omap,
} from "fp-ts/Option"

// 1. Extract multi-step boolean checks into named point-free predicates with flow
const isValidCompoundStrain = flow(
  splitTopLevel("/"),
  Aevery(isValidCompoundComponent),
)

// 2. Chain predicates left-to-right with pipe(...) and unwrap with constFalse / constTrue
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

// 3. Use constFalse / constTrue in Option boolean fallbacks
const hasValidMutation = pipe(
  mutationContent,
  OfromNullable,
  Omap(isValidMutationContent),
  OgetOrElse(constTrue),
)
```

### Typed Errors (`constError` & `LoomError`) and Number Parsing (`parseInt`, `parseFloat`, `parseWith`)

Use `constError` to build stable, frozen `LoomError<T>` factories for `EfromPredicate` / `TEfromOption` / `TEtryCatch`, and `parseInt` / `parseFloat` / `parseWith` for strict numeric parsing:

```ts
import { pipe } from "fp-ts/function"
import { fromPredicate as EfromPredicate, map as Emap } from "fp-ts/Either"
import { constError, type LoomError } from "@dictybase/fp-ts-loom/error"
import { parseInt, parseFloat } from "@dictybase/fp-ts-loom/parse"
import { parseWith } from "@dictybase/fp-ts-loom/array"
import { minStringLength } from "@dictybase/fp-ts-loom/predicate/ord"

type ValidationError = LoomError<"EMPTY_VALUE" | "DUPLICATE_VALUE">

const onEmptyValue = constError<string, "EMPTY_VALUE">(
  "EMPTY_VALUE",
  "Value cannot be empty",
)

const validateInput = (input: string) =>
  pipe(input, EfromPredicate(minStringLength(1), onEmptyValue))

// Strict integer parsing ("12abc" or "" -> Left(ParseError), "42" -> Right(42))
const parsedIds: ReadonlyArray<number> = pipe(
  ["101", "invalid", "202"],
  parseWith(parseInt), // [101, 202]
)
```

---

## Pattern 9: TaskEither & Effect Runners (`@dictybase/fp-ts-loom/run`)

Use `runTask` and `runIO` from `@dictybase/fp-ts-loom/run` at the end of a `pipe` instead of trailing `pipe(...)()` invocation syntax:

```ts
import { pipe } from "fp-ts/function"
import {
  Do as TEDo,
  bind as TEbind,
  tryCatch as TEtryCatch,
  map as TEmap,
  fromOption as TEfromOption,
  match as TEmatch,
} from "fp-ts/TaskEither"
import { fromNullable as OfromNullable } from "fp-ts/Option"
import { constError } from "@dictybase/fp-ts-loom/error"
import { runTask } from "@dictybase/fp-ts-loom/run"

const onUserInfoError = constError("USER_INFO", "Could not get user info")
const onTokenError = constError("ACCESS_TOKEN", "Could not get access token")
const onUpdateError = constError("UPDATE", "Could not update strain data")

const useAuthorizedUpdateStrain = () => {
  const { getAccessToken, fetchUserInfo } = useLogto()
  const [updateStrain] = useUpdateStrainMutation({
    refetchQueries: [StrainDocument],
  })

  return (id: string, input: Omit<UpdateStrainInput, "updated_by">) =>
    pipe(
      TEDo,
      TEbind("OuserInfo", () => TEtryCatch(() => fetchUserInfo(), onUserInfoError)),
      TEbind("userInfo", ({ OuserInfo }) =>
        pipe(OuserInfo, OfromNullable, TEfromOption(() => onUserInfoError(undefined))),
      ),
      TEbind("userEmail", ({ userInfo }) =>
        pipe(userInfo.email, OfromNullable, TEfromOption(() => onUserInfoError(undefined))),
      ),
      TEbind("token", () =>
        TEtryCatch(
          () => getAccessToken(import.meta.env.VITE_APP_LOGTO_API_SECOND_RESOURCE),
          onTokenError,
        ),
      ),
      TEbind("update", ({ token, userEmail }) =>
        TEtryCatch(
          () =>
            updateStrain({
              variables: { id, input: { ...input, updated_by: userEmail } },
              context: { headers: { Authorization: `Bearer ${token}` } },
            }),
          onUpdateError,
        ),
      ),
      TEmap(({ update }) => update),
    )
}

// Executing at the event handler boundary with runTask:
const handleSave = () => {
  pipe(
    update(id, { label: trimmedText }),
    TEmatch(
      (errorValue) => setError(some(errorValue)),
      () => setIsEditing(false),
    ),
    runTask,
  )
}
```

---

## Common Mistakes to Avoid

### ❌ Using ternaries or `&&` in JSX instead of `whenNode` / `fromOptionNode`

```tsx
// Bad
{isLoading ? <CircularProgress /> : null}
{subtitle && <span>{subtitle}</span>}

// Good — use whenNode and fromOptionNode from @dictybase/fp-ts-loom/node
{whenNode(isLoading)(() => <CircularProgress />)}
{pipe(subtitle, OfromNullable, Omap((s): ReactNode => <span>{s}</span>), fromOptionNode)}
```

### ❌ Manually filtering empty strings before joining

```ts
// Bad
const fullName = first_name && last_name ? `${first_name} ${last_name}` : ""
const csv = items.filter((s) => s !== "").sort().join(", ")

// Good — separator monoids in @dictybase/fp-ts-loom/string drop empty strings automatically
import { joinSpace, joinComma } from "@dictybase/fp-ts-loom/string"
const fullName = joinSpace([first_name ?? "", last_name ?? ""])
const csv = pipe(items, Asort(SOrd), joinComma)
```

### ❌ Calling `pipe(...)()` with trailing double parentheses

```ts
// Bad — trailing ()() is harder to read at the end of a long pipe
pipe(value, trim, TEof, TEflatMap(onAdd), TEmatch(onError, onSuccess))()

// Good — end the pipe with runTask or runIO from @dictybase/fp-ts-loom/run
pipe(value, trim, TEof, TEflatMap(onAdd), TEmatch(onError, onSuccess), runTask)
```

### ❌ Imperative `if` guards inside event handlers or `useEffect`

```ts
// Bad — imperative early return in handler
const handleSave = () => {
  if (text === initialText) return
  save(text)
}

// Good — predicate-guarded handler from @dictybase/fp-ts-loom/handler
const handleSave = pipe(
  () => save(text),
  when(() => notEqualString(initialText)(text)),
)
```

### ❌ Using `constant(false)` / `() => false` / `() => true` instead of `constFalse` / `constTrue`

```ts
// Bad — unnecessary wrapper or allocation
OgetOrElse(constant(false))
OgetOrElse(() => true)
const alwaysValid: Predicate<string> = () => true

// Good — use built-in thunks from fp-ts/function
import { constFalse, constTrue } from "fp-ts/function"
OgetOrElse(constFalse)
OgetOrElse(constTrue)
```

### ❌ Nesting curried `and(...)` calls or inline arrow predicates

```ts
// Bad — nested curried calls and inline arrow pipeline
Omap(
  and((normalized: string) =>
    pipe(normalized, splitTopLevel("/"), Aevery(isValidCompoundComponent)),
  )(and(hasBalancedDelimiters)(isNonEmpty)),
)

// Good — extract named point-free predicate with flow and chain linearly in pipe
const isValidCompoundStrain = flow(
  splitTopLevel("/"),
  Aevery(isValidCompoundComponent),
)

Omap(
  pipe(isNonEmpty, and(hasBalancedDelimiters), and(isValidCompoundStrain)),
)
```

### ❌ Nesting `pipe` calls more than two levels deep

When a functional pipeline nests `pipe` calls more than two levels deep, extract the inner `pipe` blocks into named helper functions or point-free `flow` compositions:

```ts
// Bad — 3+ levels of nested pipes
const processData = (input: Data | null) =>
  pipe(
    input,
    OfromNullable,
    Omap((data) =>
      pipe(
        data.items,
        OfromNullable,
        Omap((items) =>
          pipe(
            items,
            Afilter(isValidItem),
            Asort(ordByLabel),
          ),
        ),
        OgetOrElse((): Array<Item> => []),
      ),
    ),
    OgetOrElse((): Array<Item> => []),
  )

// Good — extract inner pipelines with flow so each function stays flat
const filterAndSortItems = flow(
  Afilter(isValidItem),
  Asort(ordByLabel),
)

const extractValidItems = (data: Data): Array<Item> =>
  pipe(
    data.items,
    OfromNullable,
    Omap(filterAndSortItems),
    OgetOrElse((): Array<Item> => []),
  )

const processData = flow(
  OfromNullable<Data | null>,
  Omap(extractValidItems),
  OgetOrElse((): Array<Item> => []),
)
```

### ❌ Deeply nested JSX Provider pyramids

```tsx
// Bad
<ProviderA>
  <ProviderB>
    <ProviderC>
      <App />
    </ProviderC>
  </ProviderB>
</ProviderA>

// Good — flatten with nestWrappers from @dictybase/fp-ts-loom/endomorphism
const wrapProviders = nestWrappers([withProviderA, withProviderB, withProviderC])
wrapProviders(<App />)
```

---

## Quick Reference

| Operation | Module | Key Exports |
|-----------|--------|-------------|
| ReactNode monoid & conditional JSX | `@dictybase/fp-ts-loom/node` | `MonoidNode`, `fromOptionNode`, `whenNode`, `foldNodes`, `joinNodes`, `intercalateNode` |
| Horizontal view composition | `@dictybase/fp-ts-loom/view` | `View`, `foldViews`, `intercalateViews`, `guardView`, `wrapView`, `wrapViewWith`, `contramapView` |
| Vertical wrappers & state updates | `@dictybase/fp-ts-loom/endomorphism` | `Wrapper`, `nestWrappers`, `foldWrappers`, `foldEndomorphisms`, `whenEndomorphism`, `buildFrom` |
| Event handlers & guards | `@dictybase/fp-ts-loom/handler` | `Handler`, `foldHandlers`, `when`, `contramapHandler`, `getHandlerMonoid` |
| Declarative `useEffect` | `@dictybase/fp-ts-loom/effect` | `Effect`, `Cleanup`, `fromMount`, `foldEffects`, `foldCleanups`, `whenEffect` |
| Lazy Option dispatch | `@dictybase/fp-ts-loom/matchopt` | `Case`, `matchCase`, `matchConst`, `matchDefault`, `match` |
| String monoids & formatting | `@dictybase/fp-ts-loom/string` | `separatorMonoid`, `Space`, `Comma`, `Colon`, `joinSpace`, `joinComma`, `parens`, `brackets`, `quote`, `mapNonEmpty`, `collapseWhitespace`, `concatFields` |
| Order & equality predicates | `@dictybase/fp-ts-loom/predicate/ord` | `intBetween`, `intBetweenInclusive`, `minStringLength`, `maxStringLength`, `stringLengthEq`, `stringEq`, `notEqualString`, `notEqualNumber` |
| String & regex predicates | `@dictybase/fp-ts-loom/predicate/string` | `containsMatch`, `stringLengthBetween` |
| Array length predicates | `@dictybase/fp-ts-loom/predicate/array` | `minLength`, `maxLength`, `lengthEq` |
| Typed errors & number parsing | `@dictybase/fp-ts-loom/error`, `parse`, `array` | `LoomError`, `constError`, `parseInt`, `parseFloat`, `parseWith` |
| Effect runners | `@dictybase/fp-ts-loom/run` | `runIO`, `toEither`, `runTask` |
| Void semigroup/monoid | `@dictybase/fp-ts-loom/void` | `SemigroupVoid`, `MonoidVoid` |
| Core composition | `fp-ts/function` | `pipe`, `flow`, `constant`, `constVoid` |
| Nullable handling | `fp-ts/Option` | `OfromNullable`, `OfromPredicate`, `Omap`, `OgetOrElse`, `Omatch`, `OflatMap`, `Ofilter` |
| Sync validation | `fp-ts/Either` | `EfromPredicate`, `Emap`, `Ematch`, `EflatMap`, `Eleft`, `Eright` |
| Async + errors | `fp-ts/TaskEither` | `TEDo`, `TEbind`, `TEtryCatch`, `TEmap`, `TEflatMap`, `TEfromOption`, `TEfilterOrElse`, `TEmatch` |
| Array / ReadonlyArray | `fp-ts/Array`, `fp-ts/ReadonlyArray` | `Amap`, `Afilter`, `Areduce`, `Acompact`, `Asort`, `RAmap`, `RAfilter`, `RAmatchLeft` |
| Boolean branching | `fp-ts/boolean` | `Bmatch`, `BMonoidAll`, `BMonoidAny` |
