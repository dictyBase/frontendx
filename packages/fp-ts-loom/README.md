# @dictybase/fp-ts-loom

[![License](https://img.shields.io/badge/License-BSD%202--Clause-blue.svg)](../../LICENSE)

Reusable [fp-ts](https://gcanti.github.io/fp-ts/) and [React 19](https://react.dev/) algebraic primitives — monoidal views, wrapper & state endomorphisms, predicate-guarded event handlers, and lazy `IO` effects. Woven on top of `fp-ts`; importable by any `dictyBase` package or application.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Install](#install)
- [Quick start](#quick-start)
- [Usage](#usage)
  - [Nodes](#nodes)
  - [Endomorphisms & wrappers (vertical & state composition)](#endomorphisms--wrappers-vertical--state-composition)
  - [Views (horizontal composition)](#views-horizontal-composition)
  - [Event handlers & predicate guards](#event-handlers--predicate-guards)
  - [Effects and cleanups](#effects-and-cleanups)
  - [Predicates, parsers and errors](#predicates-parsers-and-errors)
  - [Option matching](#option-matching)
  - [String monoids](#string-monoids)
  - [Runners](#runners)
- [Algebraic foundations](#algebraic-foundations)
  - [Void monoid](#void-monoid)
  - [Node monoids](#node-monoids)
  - [Wrapper and endomorphism monoids](#wrapper-and-endomorphism-monoids)
  - [View monoids](#view-monoids)
  - [Handler monoid](#handler-monoid)
  - [Effect monoids](#effect-monoids)
- [Pipelines](#pipelines)
  - [Metadata row from optional fields](#metadata-row-from-optional-fields)
  - [Predicate-guarded form submission](#predicate-guarded-form-submission)
  - [Provider flattening & setState transitions](#provider-flattening--setstate-transitions)
  - [Declarative useEffect lifecycle](#declarative-useeffect-lifecycle)
- [Project Structure](#project-structure)
- [Development](#development)
- [License](#license)

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ (24.x in CI)
- [Yarn](https://classic.yarnpkg.com/) 1.22+ (`corepack yarn`)
- [React](https://react.dev/) 19 & [TypeScript](https://www.typescriptlang.org/) 5
- [fp-ts](https://gcanti.github.io/fp-ts/) `^2.16.1`

## Install

Add the workspace dependency to an application or package `package.json`:

```json
{
  "dependencies": {
    "@dictybase/fp-ts-loom": "*",
    "fp-ts": "^2.16.1",
    "react": "19.*"
  }
}
```

Then link workspaces from the repository root:

```bash
yarn
```

Add `monocle-ts` when a package updates record fields with lenses in endomorphism or state pipelines.

Import from the root barrel or from focused subpath entrypoints:

```ts
import {
  MonoidNode,
  getViewMonoid,
  when,
  foldEffects,
} from "@dictybase/fp-ts-loom"
import { getHandlerMonoid } from "@dictybase/fp-ts-loom/handler"
```

## Quick start

The example that follows makes a cart row from small views. One exported `pipe` makes the full component. You do not write an intermediate component.

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import {
  contramapView,
  foldViews,
  guardView,
  type View,
  wrapView,
} from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>
type CartLine = Readonly<{ strain: Strain; quantity: number }>

const StrainId: View<Strain> = ({ id }: Strain) => <code>{id}</code>
const StrainLabel: View<Strain> = ({ label }: Strain) => (
  <strong>{label}</strong>
)
const StockBadge: View<Strain> = () => <em>In stock</em>

const isInStock = ({ inStock }: Strain): boolean => inStock
const strainOf = ({ strain }: CartLine): Strain => strain
const asListItem: Wrapper = (node) => <li>{node}</li>

const InStockBadge: View<Strain> = pipe(StockBadge, guardView(isInStock))

const CartRow: View<CartLine> = pipe(
  [StrainId, StrainLabel, InStockBadge],
  foldViews,
  contramapView(strainOf),
  wrapView(asListItem),
)

export { CartRow }
```

**`<CartRow strain={{ id: "DBS0235764", label: "axeA2", inStock: true }} quantity={1} />` generates:**

```tsx
<li>
  <code>DBS0235764</code>
  <strong>axeA2</strong>
  <em>In stock</em>
</li>
```

Each step of the `pipe` changes the view from the step before it:

1. [`guardView`](#guardview) renders the badge only when `isInStock` is true.
2. [`foldViews`](#foldviews) joins the three strain views into one `View<Strain>`.
3. [`contramapView`](#contramapview) lets the view read `CartLine` props. It gives `line.strain` to each strain view.
4. [`wrapView`](#wrapview) puts the row inside `<li>`. The `Wrapper` reads only the child node.

When the outer element must read the props, use [`wrapViewWith`](#wrapviewwith) with a `ContextualWrapper<P>`:

```tsx
import { map as RAmap } from "fp-ts/ReadonlyArray"
import {
  type ContextualWrapper,
  wrapViewWith,
} from "@dictybase/fp-ts-loom/view"

const asKeyedListItem: ContextualWrapper<CartLine> = ({ strain }, body) => (
  <li key={strain.id} data-in-stock={strain.inStock}>
    {body}
  </li>
)

type CartListProperties = Readonly<{ lines: ReadonlyArray<CartLine> }>

const linesOf = ({ lines }: CartListProperties): ReadonlyArray<CartLine> =>
  lines
const asList: Wrapper = (node) => <ul>{node}</ul>

const CartList: View<CartListProperties> = pipe(
  [StrainId, StrainLabel, InStockBadge],
  foldViews,
  contramapView(strainOf),
  wrapViewWith(asKeyedListItem),
  RAmap,
  contramapView(linesOf),
  wrapView(asList),
)

export { CartList }
```

```tsx
const cartLines: ReadonlyArray<CartLine> = [
  {
    strain: { id: "DBS0235764", label: "axeA2", inStock: true },
    quantity: 1,
  },
  {
    strain: { id: "DBS0350966", label: "sadA-", inStock: false },
    quantity: 2,
  },
]
```

**`<CartList lines={cartLines} />` generates:**

```tsx
<ul>
  <li key="DBS0235764" data-in-stock={true}>
    <code>DBS0235764</code>
    <strong>axeA2</strong>
    <em>In stock</em>
  </li>
  <li key="DBS0350966" data-in-stock={false}>
    <code>DBS0350966</code>
    <strong>sadA-</strong>
  </li>
</ul>
```

`RAmap` calls the row view as a function and returns an array of rows. `contramapView(linesOf)` then lets the list read the `lines` prop, so you can use `CartList` as a React component. The array is a valid `ReactNode`, so each `<li>` keeps its `key`. Do not join the rows with `foldNodes` in a dynamic list. `foldNodes` puts the rows in nested fragments, and React then ignores the keys.

The [Usage](#usage) sections show each function. They show the modules in dependency order: nodes, wrappers, views, handlers, and effects.

## Usage

The React sections come first, in dependency order: nodes, wrappers, views, handlers, and effects. The view examples use the wrappers from the section before them. The utility sections come after the React sections. Some handler and effect examples use a predicate or a runner. The introductions of these two sections refer to the applicable utility section.

Each snippet shows the module import and a representative call. In the React sections, each example shows how you use the component and the JSX that it generates. When a function joins nodes, React flattens the nested fragments during render. The examples show the flattened children directly, or one fragment `<>…</>` when there is no outer element. In the utility sections, inline comments show the output.

The monoids and semigroups under the fold functions are in [Algebraic foundations](#algebraic-foundations).

Each section has a **Built from:** diagram. The top row shows the functions of the section. The lower rows show the `fp-ts-loom` base values and the `fp-ts` functions that they use. An arrow points from a function to a part that it uses. The badge on a box shows how many functions use that part.

Use this table to select the module that matches your problem:

| Problem in your code | Module |
| :--- | :--- |
| JSX mixes `x && <Tag />`, `null` ternaries, or manual list separators | [Nodes](#nodes) |
| Deeply nested providers, repeated JSX wrappers, or multi-step `setState` updaters | [Endomorphisms & wrappers](#endomorphisms--wrappers-vertical--state-composition) |
| Several components read the same props and need one composed `View<P>` | [Views](#views-horizontal-composition) |
| One event prop runs several callbacks or guards work with `if (event.key === ...)` | [Event handlers & predicate guards](#event-handlers--predicate-guards) |
| A `useEffect` hook mixes conditions, several subscriptions, and manual cleanup calls | [Effects and cleanups](#effects-and-cleanups) |
| Validation pipes repeat range checks, length checks, `Number.parseInt`, or error factories | [Predicates, parsers and errors](#predicates-parsers-and-errors) |
| An `if / else if` chain tests one value against ordered predicates | [Option matching](#option-matching) |
| Text assembly joins optional fields with `.filter(Boolean).join(...)` | [String monoids](#string-monoids) |
| An effect `pipe` ends with `()` at an event handler or `useEffect` edge | [Runners](#runners) |

### Nodes

The `node` module treats React elements (`ReactNode`) as algebraic values. Every empty branch renders an empty React fragment `<></>` instead of `null`.

> [!TIP]
> **Use when**
> - JSX contains `value && <Tag />`, ternaries that return `null`, or `O.match(() => null, ...)`.
> - A component renders a static list of nodes or puts a separator between optional items without an index check.
> - You want one `ReactNode` directly inside a component body, not a new reusable component.
>
> **Use something else when**
> - Several parts share the same props and you want one reusable `View<P>`: use [Views](#views-horizontal-composition).
> - You render a dynamic list whose items need React `key` props: use `ReadonlyArray.map` directly. `foldNodes` puts items inside nested fragments and hides keys.
> - A single static JSX element has no optional branch or list: write plain JSX.

Each example has the same three steps. A prop is the seed. A function makes the `ReactNode`. The node function runs, and the component returns its result. The examples are different only in the seed and in the empty case:

| Function         | Seed                          | Function that makes the node                   | Empty case                                                       |
| :--------------- | :---------------------------- | :--------------------------------------------- | :--------------------------------------------------------------- |
| `fromOptionNode` | One value that can be missing | `OfromNullable`, then `Omap(toX)`              | Returns `<></>`                                                  |
| `whenNode`       | A function with no input      | `whenNode` calls it when the condition is true | Returns `<></>`                                                  |
| `foldNodes`      | A list                        | `RAmap(toX)`                                   | Returns `<></>` for `[]`                                         |
| `joinNodes`      | A list                        | `RAmap(toX)`                                   | Returns `<></>` for `[]`. Skips an empty node and its separator. |

**Built from:**

![Node functions and the parts they use](docs/diagrams/nodes.svg)

#### fromOptionNode

`fromOptionNode` unwraps an `Option<ReactNode>`. On `Some(node)`, it renders `node`. On `None`, it renders an empty fragment `<></>` so `null` never enters the JSX tree. When the missing branch needs custom fallback UI instead of `<></>`, use `Option.getOrElse`. When you have a boolean condition instead of an `Option`, use [`whenNode`](#whennode).

**Signature:** `fromOptionNode: (node: Option<ReactNode>) => ReactNode`

**Call:** `pipe(doi, OfromNullable, Omap(toDoiLink), fromOptionNode)`

```tsx
import type { ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { fromNullable as OfromNullable, map as Omap } from "fp-ts/Option"
import { fromOptionNode } from "@dictybase/fp-ts-loom/node"

type DoiLinkProperties = Readonly<{
  doi: string | null | undefined
}>

const toDoiLink = (doi: string): ReactNode => (
  <a href={`https://doi.org/${doi}`}>Full Text</a>
)

const DoiLink = ({ doi }: DoiLinkProperties): ReactNode =>
  pipe(doi, OfromNullable, Omap(toDoiLink), fromOptionNode)

export { DoiLink }
```

**`<DoiLink doi="10.1093/nar/gkn841" />` generates:**

```tsx
<a href="https://doi.org/10.1093/nar/gkn841">Full Text</a>
```

**`<DoiLink doi={null} />` generates:**

```tsx
<></>
```

#### whenNode

`whenNode` takes a boolean condition and a `() => ReactNode` function. When the condition is `true`, it calls the function and renders its result. When the condition is `false`, it skips the function and returns `<></>`. When the condition comes from a nullable value, use [`fromOptionNode`](#fromoptionnode). When you guard a reusable `View<P>` with a predicate on props, use [`guardView`](#guardview).

**Signature:** `whenNode: (condition: boolean) => (render: () => ReactNode) => ReactNode`

**Call:** `pipe(toUnavailableNotice, whenNode(!inStock))`

```tsx
import type { ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { whenNode } from "@dictybase/fp-ts-loom/node"

type StrainStatusProperties = Readonly<{
  inStock: boolean
}>

const toUnavailableNotice = (): ReactNode => (
  <span>Currently unavailable at the DSC</span>
)

const StrainStatus = ({ inStock }: StrainStatusProperties): ReactNode =>
  pipe(toUnavailableNotice, whenNode(!inStock))

export { StrainStatus }
```

**`<StrainStatus inStock={false} />` generates:**

```tsx
<span>Currently unavailable at the DSC</span>
```

**`<StrainStatus inStock={true} />` generates:**

```tsx
<></>
```

#### foldNodes

`foldNodes` joins a list of `ReactNode` elements in sequence inside React fragments. When the list is empty, it returns `<></>`. When a dynamic list needs React `key` props, return `ReadonlyArray.map(...)` directly instead of `foldNodes`, because nested fragments hide keys.

**Signature:** `foldNodes: (nodes: ReadonlyArray<ReactNode>) => ReactNode`

**Call:** `pipe(genes, RAmap(toGeneCode), foldNodes)`

```tsx
import type { ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { map as RAmap } from "fp-ts/ReadonlyArray"
import { foldNodes } from "@dictybase/fp-ts-loom/node"

type GeneListProperties = Readonly<{
  genes: ReadonlyArray<string>
}>

const toGeneCode = (gene: string): ReactNode => <code>{gene}</code>

const GeneList = ({ genes }: GeneListProperties): ReactNode =>
  pipe(genes, RAmap(toGeneCode), foldNodes)

export { GeneList }
```

**`<GeneList genes={["sadA", "axeA2"]} />` generates:**

```tsx
<>
  <code>sadA</code>
  <code>axeA2</code>
</>
```

**`<GeneList genes={[]} />` generates:**

```tsx
<></>
```

#### joinNodes

`joinNodes` places a `ReactNode` separator between adjacent elements in a list. It adds no separator when the list has zero or one element. It also skips an empty node, for example the result of `fromOptionNode` for a missing value, together with its separator. When the items are `View<P>` components that share props, use [`intercalateViews`](#intercalateviews). When you join plain strings, use [String monoids](#string-monoids) instead.

**Signature:** `joinNodes: (separator: ReactNode) => (nodes: ReadonlyArray<ReactNode>) => ReactNode`

**Call:** `pipe(authors, RAmap(toAuthorSpan), joinNodes(<span>, </span>))`

```tsx
import type { ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { map as RAmap } from "fp-ts/ReadonlyArray"
import { joinNodes } from "@dictybase/fp-ts-loom/node"

type AuthorListProperties = Readonly<{
  authors: ReadonlyArray<string>
}>

const toAuthorSpan = (name: string): ReactNode => <span>{name}</span>

const AuthorList = ({ authors }: AuthorListProperties): ReactNode =>
  pipe(authors, RAmap(toAuthorSpan), joinNodes(<span>, </span>))

export { AuthorList }
```

**`<AuthorList authors={["R. Chisholm", "G. Shaulsky"]} />` generates:**

```tsx
<>
  <span>R. Chisholm</span>
  <span>, </span>
  <span>G. Shaulsky</span>
</>
```

**`<AuthorList authors={["R. Chisholm"]} />` generates:**

```tsx
<span>R. Chisholm</span>
```

**`<AuthorList authors={[]} />` generates:**

```tsx
<></>
```

**Result:** A missing node does not leave a separator. `pipe([<span>Lee</span>, fromOptionNode(Onone), <span>2020</span>], joinNodes(<span>, </span>))` generates:

```tsx
<>
  <span>Lee</span>
  <span>, </span>
  <span>2020</span>
</>
```

### Endomorphisms & wrappers (vertical & state composition)

An endomorphism is a function that takes a value and returns a value of the same type. The `endomorphism` module composes JSX wrappers vertically and chains state updates into one updater.

> [!TIP]
> **Use when**
> - A component nests three or more Context providers or layout elements in a pyramid of JSX tags.
> - A `setState(prev => ...)` call applies several conditional updates or lens transforms to one state object.
> - You build a record from a base value and a list of pure update steps (`buildFrom`).
>
> **Use something else when**
> - The outer wrapper must read component props such as `key` or `aria-label`: use [`wrapViewWith`](#wrapviewwith) in [Views](#views-horizontal-composition).
> - Only one provider or one plain element wraps a child: write plain JSX.
> - A state update sets a constant value and does not read the previous state: call `setState(nextValue)` directly.

```ts
type Endomorphism<A> = (value: A) => A
type Wrapper = Endomorphism<ReactNode> // (node: ReactNode) => ReactNode
```

- A `Wrapper` puts a React node inside another element, for example a provider or a link. The [wrapView](#wrapview) function also takes a `Wrapper`.
- An `Endomorphism<S>` changes a state value. React `setState` accepts it directly as an updater function.

**Built from:**

![Wrapper and endomorphism functions and the parts they use](docs/diagrams/wrappers.svg)

#### nestWrappers

`nestWrappers` joins a list of wrappers into one wrapper. Write the list in the same order as the JSX tree: the first wrapper is the outermost element. Use it to replace a stack of nested providers. When you want the first wrapper to sit innermost and each step to wrap the result before it, use [`foldWrappers`](#foldwrappers) instead.

**Signature:** `nestWrappers: (wrappers: ReadonlyArray<Wrapper>) => Wrapper`

**Call:** `nestWrappers([withTheme("dark"), withUser(user)])`

```tsx
import { createContext, type ReactNode } from "react"
import { nestWrappers, type Wrapper } from "@dictybase/fp-ts-loom/endomorphism"

type Theme = "light" | "dark"
type User = Readonly<{ name: string }>
type AppShellProperties = Readonly<{ user: User; children: ReactNode }>

const ThemeContext = createContext<Theme>("light")
const UserContext = createContext<User>({ name: "guest" })

const withTheme = (theme: Theme): Wrapper => {
  const wrapInTheme: Wrapper = (node) => (
    <ThemeContext.Provider value={theme}>{node}</ThemeContext.Provider>
  )
  return wrapInTheme
}

const withUser = (user: User): Wrapper => {
  const wrapInUser: Wrapper = (node) => (
    <UserContext.Provider value={user}>{node}</UserContext.Provider>
  )
  return wrapInUser
}

const AppShell = ({ user, children }: AppShellProperties): ReactNode => {
  const withProviders = nestWrappers([withTheme("dark"), withUser(user)])

  return withProviders(<main>{children}</main>)
}

export { AppShell }
```

**`<AppShell user={{ name: "Ada" }}><h1>Cart</h1></AppShell>` generates:**

```tsx
<ThemeContext.Provider value="dark">
  <UserContext.Provider value={{ name: "Ada" }}>
    <main>
      <h1>Cart</h1>
    </main>
  </UserContext.Provider>
</ThemeContext.Provider>
```

#### foldWrappers

`foldWrappers` also joins a list of wrappers into one wrapper, but in the opposite order. It applies the first wrapper first, so the first wrapper is the innermost element. Use it when each step decorates the result of the step before it. When you want the list order to match the outer-to-inner JSX tree, use [`nestWrappers`](#nestwrappers) instead.

**Signature:** `foldWrappers: (wrappers: ReadonlyArray<Wrapper>) => Wrapper`

**Call:** `foldWrappers([asCode, asLink(href), asTableCell])`

```tsx
import type { ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { foldWrappers, type Wrapper } from "@dictybase/fp-ts-loom/endomorphism"

type StockIdProperties = Readonly<{ id: string }>

const asCode: Wrapper = (node) => <code>{node}</code>
const asTableCell: Wrapper = (node) => <td>{node}</td>

const asLink = (href: string): Wrapper => {
  const wrapInLink: Wrapper = (node) => <a href={href}>{node}</a>
  return wrapInLink
}

const StockId = ({ id }: StockIdProperties): ReactNode =>
  pipe(id, foldWrappers([asCode, asLink(`/strains/${id}`), asTableCell]))

export { StockId }
```

**`<StockId id="DBS0235764" />` generates:**

```tsx
<td>
  <a href="/strains/DBS0235764">
    <code>DBS0235764</code>
  </a>
</td>
```

#### foldEndomorphisms

`foldEndomorphisms` joins a list of same-type updaters (`A => A`) into one updater. The new updater applies each step in list order and returns the value unchanged for an empty list `[]`.

Use `foldEndomorphisms` instead of `flow` or `pipe` in two cases:

- You pass a flat list of `monocle-ts` lens updates to `setState`, without `prev => pipe(prev, ...)` or object spread.
- You assemble a dynamic list of transforms at runtime, where the count of steps can be zero or can change.

When steps change types (`A -> B -> C`), use `flow` or `pipe` instead.

**Signature:** `foldEndomorphisms: <A>(endomorphisms: ReadonlyArray<Endomorphism<A>>) => Endomorphism<A>`

**Call:** `foldEndomorphisms([termLens.set(nextTerm), pageLens.set(0), selectedIdLens.set(Onone)])`

```tsx
import { useState, type ReactNode } from "react"
import type { Endomorphism } from "fp-ts/Endomorphism"
import { pipe } from "fp-ts/function"
import { none as Onone, some as Osome, type Option } from "fp-ts/Option"
import { id as Lid, prop as Lprop } from "monocle-ts/Lens"
import { foldEndomorphisms } from "@dictybase/fp-ts-loom/endomorphism"

type SearchState = Readonly<{
  term: string
  page: number
  selectedId: Option<string>
}>

const INITIAL_SEARCH: SearchState = {
  term: "axeA2",
  page: 3,
  selectedId: Osome("DBS0235764"),
}

const termLens = pipe(Lid<SearchState>(), Lprop("term"))
const pageLens = pipe(Lid<SearchState>(), Lprop("page"))
const selectedIdLens = pipe(Lid<SearchState>(), Lprop("selectedId"))

const applySearchTerm = (nextTerm: string): Endomorphism<SearchState> =>
  foldEndomorphisms([
    termLens.set(nextTerm),
    pageLens.set(0),
    selectedIdLens.set(Onone),
  ])

const CatalogSearch = (): ReactNode => {
  const [search, setSearch] = useState<SearchState>(INITIAL_SEARCH)

  return (
    <button
      type="button"
      onClick={() => {
        setSearch(applySearchTerm("sadA"))
      }}>
      Term: {search.term} (page {search.page})
    </button>
  )
}

export { CatalogSearch }
```

**`<CatalogSearch />` generates:**

```tsx
<button type="button" onClick={() => setSearch(applySearchTerm("sadA"))}>
  Term: axeA2 (page 3)
</button>
```

**Result:** A click runs all three lens updates on the previous `SearchState` in one `setSearch` call. `term` becomes `"sadA"`, `page` resets to `0`, and `selectedId` resets to `None`. For an empty list, `foldEndomorphisms([])` returns the state unchanged.

#### whenEndomorphism

`whenEndomorphism` applies a state updater only when a predicate on the current value is true. When the predicate is false, the value stays the same. When you guard an event handler (`E => void`), use [`when`](#when). When you guard a `useEffect` hook, use [`whenEffect`](#wheneffect) instead.

**Signature:** `whenEndomorphism: <A>(predicate: Predicate<A>) => Endomorphism<Endomorphism<A>>`

**Call:** `pipe(stepBack, whenEndomorphism(hasPreviousPage))`

```tsx
import { useState, type ReactNode } from "react"
import type { Endomorphism } from "fp-ts/Endomorphism"
import { pipe } from "fp-ts/function"
import { none as Onone, type Option } from "fp-ts/Option"
import { contramap as Pcontramap, type Predicate } from "fp-ts/Predicate"
import { id as Lid, modify as Lmodify, prop as Lprop } from "monocle-ts/Lens"
import {
  foldEndomorphisms,
  whenEndomorphism,
} from "@dictybase/fp-ts-loom/endomorphism"

type SearchState = Readonly<{
  term: string
  page: number
  selectedId: Option<string>
}>

const INITIAL_SEARCH: SearchState = {
  term: "axeA2",
  page: 2,
  selectedId: Onone,
}

const pageLens = pipe(Lid<SearchState>(), Lprop("page"))
const selectedIdLens = pipe(Lid<SearchState>(), Lprop("selectedId"))

const isPositive = (value: number): boolean => value > 0
const decrement = (value: number): number => value - 1

const hasPreviousPage: Predicate<SearchState> = pipe(
  isPositive,
  Pcontramap(pageLens.get),
)

const stepBack: Endomorphism<SearchState> = foldEndomorphisms([
  pipe(pageLens, Lmodify(decrement)),
  selectedIdLens.set(Onone),
])

const previousPage: Endomorphism<SearchState> = pipe(
  stepBack,
  whenEndomorphism(hasPreviousPage),
)

const PreviousPageButton = (): ReactNode => {
  const [search, setSearch] = useState<SearchState>(INITIAL_SEARCH)

  return (
    <button
      type="button"
      onClick={() => {
        setSearch(previousPage)
      }}>
      Page {search.page}
    </button>
  )
}

export { PreviousPageButton }
```

**`<PreviousPageButton />` generates:**

```tsx
<button type="button" onClick={() => setSearch(previousPage)}>
  Page 2
</button>
```

**Result:** Each click moves `page` down (`2`, `1`, `0`) and clears `selectedId`. At `page` `0`, `hasPreviousPage` is false, so further clicks keep the state unchanged.

#### buildFrom

`buildFrom` makes a value from one input. You give a start value and a list of recipes. Each recipe reads the input and returns an updater for the value. `buildFrom` applies the updaters in list order to the start value. When input and output have the same type `A`, use [`foldEndomorphisms`](#foldendomorphisms). When a later step must read the result of an earlier step, use `pipe` instead.

**Signature:** `buildFrom: <Input, Target>(initial: Target, recipes: ReadonlyArray<(input: Input) => Endomorphism<Target>>) => (input: Input) => Target`

**Call:** `buildFrom(INITIAL_FILTER, [setOffset, setTerm])`

```ts
import { flow, pipe } from "fp-ts/function"
import { trim as Strim } from "fp-ts/string"
import { id as Lid, prop as Lprop } from "monocle-ts/Lens"
import { buildFrom } from "@dictybase/fp-ts-loom/endomorphism"

type CatalogQuery = Readonly<{ page: number; search: string }>
type CatalogFilter = Readonly<{ offset: number; limit: number; term: string }>

const PAGE_SIZE = 20
const INITIAL_FILTER: CatalogFilter = { offset: 0, limit: PAGE_SIZE, term: "" }

const offsetLens = pipe(Lid<CatalogFilter>(), Lprop("offset"))
const termLens = pipe(Lid<CatalogFilter>(), Lprop("term"))

const pageOf = ({ page }: CatalogQuery): number => page
const searchOf = ({ search }: CatalogQuery): string => search
const toOffset = (page: number): number => (page - 1) * PAGE_SIZE

const setOffset = flow(pageOf, toOffset, offsetLens.set)
const setTerm = flow(searchOf, Strim, termLens.set)

const toCatalogFilter = buildFrom(INITIAL_FILTER, [setOffset, setTerm])

export { toCatalogFilter }
```

**Result:** `toCatalogFilter({ page: 3, search: " sadA " })` returns `{ offset: 40, limit: 20, term: "sadA" }`. If two recipes change the same field, the last recipe wins.

### Views (horizontal composition)

A `View<P>` is a function that takes properties `P` and returns a `ReactNode`. Every React component that takes props is already a `View`. The `view` module joins, separates, guards, wraps, and adapts views that share the same props, without new intermediate components.

> [!TIP]
> **Use when**
> - Two or more small components read the same props `P` and appear side by side in one row, card, or header.
> - A component only forwards props to child components or adapts parent props to child props (`contramapView`).
> - A view needs a conditional guard (`guardView`) or a prop-aware outer element (`wrapViewWith`) without a new wrapper component.
>
> **Use something else when**
> - You already have `ReactNode` values inside one component and do not need a reusable component: use [Nodes](#nodes).
> - A component owns local React state, hooks, or effects: write a normal React component and compose pure child views inside it.
> - Only one simple component renders a prop with no composition: call that component directly.

```ts
type View<P> = (properties: P) => ReactNode
```

All examples in this section use one catalog row type:

```ts
type Strain = Readonly<{ id: string; label: string; inStock: boolean }>
```

**Built from:**

![View functions and the parts they use](docs/diagrams/views.svg)

#### wrapView

`wrapView` puts the output of a view inside an outer element. The argument is a `Wrapper` from the [endomorphism module](#endomorphisms--wrappers-vertical--state-composition). The `Wrapper` reads only the child `ReactNode`, not the view props. When the outer element must read props `P` such as `key` or `aria-label`, use [`wrapViewWith`](#wrapviewwith) instead.

**Signature:** `wrapView: <P>(wrapper: Wrapper) => Endomorphism<View<P>>`

**Call:** `pipe(StockBadge, wrapView(inBadgeBox))`

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import { type View, wrapView } from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>

const inBadgeBox: Wrapper = (node) => <aside className="badge">{node}</aside>

const StockBadge: View<Strain> = ({ id }: Strain) => (
  <span>In stock ({id})</span>
)

const BoxedStockBadge: View<Strain> = pipe(StockBadge, wrapView(inBadgeBox))

export { BoxedStockBadge }
```

**`<BoxedStockBadge id="DBS0235764" label="axeA2" inStock={true} />` generates:**

```tsx
<aside className="badge">
  <span>In stock (DBS0235764)</span>
</aside>
```

**Result:** `BoxedStockBadge` is a `View<Strain>`. The subsections that follow use `wrapView` or `wrapViewWith` as the last step of their pipelines.

#### foldViews

`foldViews` joins a list of views into one view. The new view gives the same props to each view and renders the results in list order. For an empty list, it renders `<></>`. When you already have `ReactNode` values inside one component and do not need a reusable `View<P>`, use [`foldNodes`](#foldnodes) instead.

**Signature:** `foldViews: <P>(views: ReadonlyArray<View<P>>) => View<P>`

**Call:** `pipe([StrainId, StrainLabel], foldViews)`

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import { foldViews, type View, wrapView } from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>

const StrainId: View<Strain> = ({ id }: Strain) => <code>{id}</code>
const StrainLabel: View<Strain> = ({ label }: Strain) => (
  <strong>{label}</strong>
)

const asHeading: Wrapper = (node) => <h2>{node}</h2>

const StrainHeading: View<Strain> = pipe(
  [StrainId, StrainLabel],
  foldViews,
  wrapView(asHeading),
)

export { StrainHeading }
```

**`<StrainHeading id="DBS0235764" label="axeA2" inStock={true} />` generates:**

```tsx
<h2>
  <code>DBS0235764</code>
  <strong>axeA2</strong>
</h2>
```

#### wrapViewWith

`wrapView` takes a static `Wrapper` that reads only the child `ReactNode`. `wrapViewWith` takes a `ContextualWrapper<P>` that reads the view properties `P` and the child `ReactNode` together. Use `wrapViewWith` when the outer element must read an attribute from `P`, such as `aria-label` or `id`.

**Signature:** `wrapViewWith: <P>(wrapper: ContextualWrapper<P>) => Endomorphism<View<P>>`

**Call:** `pipe([StrainId, StrainLabel], foldViews, wrapViewWith(inLabeledSection))`

```tsx
import { pipe } from "fp-ts/function"
import {
  type ContextualWrapper,
  foldViews,
  type View,
  wrapViewWith,
} from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>

const StrainId: View<Strain> = ({ id }: Strain) => <code>{id}</code>
const StrainLabel: View<Strain> = ({ label }: Strain) => (
  <strong>{label}</strong>
)

const inLabeledSection: ContextualWrapper<Strain> = ({ label }, body) => (
  <section aria-label={label}>{body}</section>
)

const StrainSection: View<Strain> = pipe(
  [StrainId, StrainLabel],
  foldViews,
  wrapViewWith(inLabeledSection),
)

export { StrainSection }
```

**`<StrainSection id="DBS0235764" label="axeA2" inStock={true} />` generates:**

```tsx
<section aria-label="axeA2">
  <code>DBS0235764</code>
  <strong>axeA2</strong>
</section>
```

#### intercalateViews

`intercalateViews` joins a list of views and puts a separator between each two views. It adds no separator for a list with zero or one view. When you already have plain `ReactNode` values instead of `View<P>` components, use [`joinNodes`](#joinnodes) instead.

**Signature:** `intercalateViews: (separator: ReactNode) => <P>(views: ReadonlyArray<View<P>>) => View<P>`

**Call:** `pipe([StrainId, StrainLabel], intercalateViews(" — "))`

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import {
  intercalateViews,
  type View,
  wrapView,
} from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>

const StrainId: View<Strain> = ({ id }: Strain) => <code>{id}</code>
const StrainLabel: View<Strain> = ({ label }: Strain) => (
  <strong>{label}</strong>
)

const asHeading: Wrapper = (node) => <h2>{node}</h2>

const StrainHeading: View<Strain> = pipe(
  [StrainId, StrainLabel],
  intercalateViews(" — "),
  wrapView(asHeading),
)

export { StrainHeading }
```

**`<StrainHeading id="DBS0235764" label="axeA2" inStock={true} />` generates:**

```tsx
<h2>
  <code>DBS0235764</code>
  {" — "}
  <strong>axeA2</strong>
</h2>
```

#### guardView

`guardView` renders a view only when a predicate on the props is true. When the predicate is false, it renders `<></>`. When you guard one inline `ReactNode` with a boolean value instead of a `Predicate<P>`, use [`whenNode`](#whennode) instead.

**Signature:** `guardView: <P>(predicate: Predicate<P>) => Endomorphism<View<P>>`

**Call:** `pipe(StockBadge, guardView(isInStock))`

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import { guardView, type View, wrapView } from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>

const isInStock = ({ inStock }: Strain): boolean => inStock
const asCell: Wrapper = (node) => <div>{node}</div>

const StockBadge: View<Strain> = () => <span>In stock</span>

const StockCell: View<Strain> = pipe(
  StockBadge,
  guardView(isInStock),
  wrapView(asCell),
)

export { StockCell }
```

**`<StockCell id="DBS0235764" label="axeA2" inStock={true} />` generates:**

```tsx
<div>
  <span>In stock</span>
</div>
```

**`<StockCell id="DBS0235764" label="axeA2" inStock={false} />` generates:**

```tsx
<div>
  <></>
</div>
```

**Result:** `wrapView` comes after `guardView`, so the `<div>` stays when the predicate is false.

#### contramapView

`contramapView` lets a view read a different props type. You give a function that takes the new props and returns the props that the view uses. `contramapView` transforms the input props before the view runs. When you want to wrap the output `ReactNode` instead, use [`wrapView`](#wrapview) or [`wrapViewWith`](#wrapviewwith).

**Signature:** `contramapView: <Source, Target>(adapt: (source: Source) => Target) => (view: View<Target>) => View<Source>`

**Call:** `pipe([StrainId, StrainLabel], foldViews, contramapView(strainOf))`

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import {
  contramapView,
  foldViews,
  type View,
  wrapView,
} from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>
type CartLine = Readonly<{ strain: Strain; quantity: number }>

const StrainId: View<Strain> = ({ id }: Strain) => <code>{id}</code>
const StrainLabel: View<Strain> = ({ label }: Strain) => (
  <strong>{label}</strong>
)

const strainOf = ({ strain }: CartLine): Strain => strain
const asListItem: Wrapper = (node) => <li>{node}</li>

const CartRow: View<CartLine> = pipe(
  [StrainId, StrainLabel],
  foldViews,
  contramapView(strainOf),
  wrapView(asListItem),
)

export { CartRow }
```

**`<CartRow strain={{ id: "DBS0235764", label: "axeA2", inStock: true }} quantity={1} />` generates:**

```tsx
<li>
  <code>DBS0235764</code>
  <strong>axeA2</strong>
</li>
```

**Result:** `contramapView` uses `Reader.local` and `wrapView` uses `Reader.map`. If you change the order of the two steps, the result does not change.

#### Join the operations

The operations return views, so you can join them in one `pipe`. Each step changes the view from the step before it. Put `wrapView` before or after `guardView` to control the outer element. Before `guardView`, the outer element does not render when the predicate is false. After `guardView`, the outer element always renders.

**Call:** `pipe(StockBadge, wrapView(inBadgeBox), guardView(isInStock), contramapView(strainOf), wrapView(asListItem))`

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import {
  contramapView,
  guardView,
  type View,
  wrapView,
} from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>
type CartLine = Readonly<{ strain: Strain; quantity: number }>

const inBadgeBox: Wrapper = (node) => <aside className="badge">{node}</aside>
const asListItem: Wrapper = (node) => <li>{node}</li>
const isInStock = ({ inStock }: Strain): boolean => inStock
const strainOf = ({ strain }: CartLine): Strain => strain

const StockBadge: View<Strain> = ({ id }: Strain) => (
  <span>In stock ({id})</span>
)

const CartRow: View<CartLine> = pipe(
  StockBadge,
  wrapView(inBadgeBox),
  guardView(isInStock),
  contramapView(strainOf),
  wrapView(asListItem),
)

export { CartRow }
```

**`<CartRow strain={{ id: "DBS0235764", label: "axeA2", inStock: true }} quantity={1} />` generates:**

```tsx
<li>
  <aside className="badge">
    <span>In stock (DBS0235764)</span>
  </aside>
</li>
```

**`<CartRow strain={{ id: "DBS0235764", label: "axeA2", inStock: false }} quantity={1} />` generates:**

```tsx
<li>
  <></>
</li>
```

[Quick start](#quick-start) shows a cart row that joins several views with this pattern.

### Event handlers & predicate guards

A `Handler<E>` is a function that takes an event and returns nothing. React props such as `onClick`, `onChange` and `onKeyDown` take this type.

> [!TIP]
> **Use when**
> - One event prop such as `onClick` runs several independent callbacks in sequence (`foldHandlers`).
> - An event handler starts with `if (event.key !== "Enter") return` or a similar guard (`when`).
> - A callback expects an extracted field such as `event.target.value` instead of the full DOM event (`contramapHandler`).
>
> **Use something else when**
> - A handler runs an async mutation or returns a `TaskEither`: compose the async flow with `TaskEither` and start it with [`runTask`](#runners).
> - An event prop calls one callback with no guard and no transform: pass that callback directly.

```ts
type Handler<E> = (event: E) => void
```

The `handler` module joins handlers, guards them with a predicate, and adapts them to a different event type. A predicate is a function that returns `true` or `false`.

The `when` examples use predicates from [Predicates, parsers and errors](#predicates-parsers-and-errors).

**Built from:**

![Handler functions and the parts they use](docs/diagrams/handlers.svg)

#### foldHandlers

`foldHandlers` joins a list of handlers into one handler. The new handler gives the same event to each handler in list order. For an empty list, it does no work. `foldHandlers` runs synchronous `void` callbacks only. When an action is asynchronous or can fail, compose a `TaskEither` and start it with [`runTask`](#runners) instead.

**Signature:** `foldHandlers: <E>(handlers: ReadonlyArray<Handler<E>>) => Handler<E>`

**Call:** `foldHandlers([onDeleteRow, closeMenu, clearSelection])`

```tsx
import type { MouseEvent, ReactNode } from "react"
import { foldHandlers, type Handler } from "@dictybase/fp-ts-loom/handler"

type ClickHandler = Handler<MouseEvent<HTMLButtonElement>>
type SetMenuOpen = (open: boolean) => void
type SetTableCellKey = (key: string | undefined) => void
type DeleteRowButtonProperties = Readonly<{
  onDeleteRow: ClickHandler
  setIsOpen: SetMenuOpen
  setTableCellKey: SetTableCellKey
}>

const DeleteRowButton = ({
  onDeleteRow,
  setIsOpen,
  setTableCellKey,
}: DeleteRowButtonProperties): ReactNode => {
  const closeMenu: ClickHandler = () => {
    setIsOpen(false)
  }
  const clearSelection: ClickHandler = () => {
    setTableCellKey(undefined)
  }
  const handleClick = foldHandlers([onDeleteRow, closeMenu, clearSelection])

  return (
    <button type="button" onClick={handleClick}>
      Delete row
    </button>
  )
}

export { DeleteRowButton }
```

**`<DeleteRowButton onDeleteRow={deleteRow} setIsOpen={setIsOpen} setTableCellKey={setTableCellKey} />` generates:**

```tsx
<button type="button" onClick={handleClick}>
  Delete row
</button>
```

**Result:** A click calls `onDeleteRow`, then `setIsOpen(false)`, then `setTableCellKey(undefined)`.

#### when

`when` calls a handler only when a predicate on the event is true. When the predicate is false, the handler does no work. When you guard a pure `setState` updater (`S => S`) instead of a `Handler<E>`, use [`whenEndomorphism`](#whenendomorphism).

**Signature:** `when: <E>(predicate: Predicate<E>) => Endomorphism<Handler<E>>`

**Call:** `pipe(submitSearch, when(isEnterKey))`

```tsx
import type { KeyboardEvent, ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { contramap as Pcontramap } from "fp-ts/Predicate"
import { stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { type Handler, when } from "@dictybase/fp-ts-loom/handler"

type SearchKeyEvent = KeyboardEvent<HTMLInputElement>
type SearchBoxProperties = Readonly<{ onSubmit: Handler<SearchKeyEvent> }>

const keyOf = ({ key }: SearchKeyEvent): string => key
const isEnterKey = pipe(stringEq("Enter"), Pcontramap(keyOf))

const SearchBox = ({ onSubmit }: SearchBoxProperties): ReactNode => {
  const handleKeyDown = pipe(onSubmit, when(isEnterKey))

  return <input type="search" onKeyDown={handleKeyDown} />
}

export { SearchBox }
```

**`<SearchBox onSubmit={submitSearch} />` generates:**

```tsx
<input type="search" onKeyDown={handleKeyDown} />
```

**Result:** The `Enter` key calls `onSubmit`. Other keys do nothing.

#### contramapHandler

`contramapHandler` lets a handler accept a different event type. You give a function that takes the new event and returns the value that the handler needs. Use it to keep a handler free of DOM event types. When the handler still needs the full DOM event for calls such as `event.preventDefault()`, keep `Handler<Event>` directly instead of `contramapHandler`.

**Signature:** `contramapHandler: <Source, Target>(extract: (source: Source) => Target) => (handler: Handler<Target>) => Handler<Source>`

**Call:** `pipe(setQuery, contramapHandler(inputValue))`

```tsx
import type { ChangeEvent, ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { contramapHandler, type Handler } from "@dictybase/fp-ts-loom/handler"

type InputChangeEvent = ChangeEvent<HTMLInputElement>
type SearchInputProperties = Readonly<{ setQuery: Handler<string> }>

const inputValue = ({ target }: InputChangeEvent): string => target.value

const SearchInput = ({ setQuery }: SearchInputProperties): ReactNode => {
  const handleChange = pipe(setQuery, contramapHandler(inputValue))

  return <input type="search" onChange={handleChange} />
}

export { SearchInput }
```

**`<SearchInput setQuery={setQuery} />` generates:**

```tsx
<input type="search" onChange={handleChange} />
```

**Result:** When the user types `sadA`, React calls `handleChange` with the change event, and `setQuery` receives the string `"sadA"`.

#### Join the operations

The operations return handlers, so you can join them in one `pipe`. Join the predicates with `PgetMonoidAll`: the joined predicate is true only when each predicate is true.

**Call:** `pipe(foldHandlers([preventDefault, onSubmit]), when(isPlainEnter))`

```tsx
import type { KeyboardEvent, ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { concatAll as MconcatAll } from "fp-ts/Monoid"
import {
  contramap as Pcontramap,
  getMonoidAll as PgetMonoidAll,
  not as Pnot,
} from "fp-ts/Predicate"
import { stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { foldHandlers, type Handler, when } from "@dictybase/fp-ts-loom/handler"

type CommentKeyEvent = KeyboardEvent<HTMLTextAreaElement>
type CommentBoxProperties = Readonly<{ onSubmit: Handler<CommentKeyEvent> }>

const keyOf = ({ key }: CommentKeyEvent): string => key
const isShiftKey = ({ shiftKey }: CommentKeyEvent): boolean => shiftKey
const isComposing = ({ nativeEvent }: CommentKeyEvent): boolean =>
  nativeEvent.isComposing

const isPlainEnter = MconcatAll(PgetMonoidAll<CommentKeyEvent>())([
  pipe(stringEq("Enter"), Pcontramap(keyOf)),
  Pnot(isShiftKey),
  Pnot(isComposing),
])

const preventDefault: Handler<CommentKeyEvent> = (event) => {
  event.preventDefault()
}

const CommentBox = ({ onSubmit }: CommentBoxProperties): ReactNode => {
  const handleKeyDown = pipe(
    foldHandlers([preventDefault, onSubmit]),
    when(isPlainEnter),
  )

  return <textarea onKeyDown={handleKeyDown} />
}

export { CommentBox }
```

**`<CommentBox onSubmit={postComment} />` generates:**

```tsx
<textarea onKeyDown={handleKeyDown} />
```

**Result:**

- `Enter` stops the new line and calls `onSubmit`.
- `Shift` + `Enter` adds a new line and does not call `onSubmit`.
- An `Enter` key that completes an input method composition does not call `onSubmit`.

### Effects and cleanups

The `effect` module represents React `useEffect` setup and cleanup logic as composable `IO` values.

> [!TIP]
> **Use when**
> - One `useEffect` hook attaches two or more listeners, timers, or subscriptions that must all run cleanup on unmount (`foldEffects`).
> - An effect runs only when a condition is true, which replaces an early `if (!enabled) return` inside `useEffect` (`whenEffect`).
> - You want to test mount and cleanup logic as plain `IO` values outside a React component.
>
> **Use something else when**
> - A `useEffect` hook runs one unconditional action with a trivial cleanup or no cleanup: write a plain `useEffect` or call `fromMount` only if you compose it later.
> - You compute a derived value from props or state: compute it during render with a pure `pipe`, not in `useEffect`.

React `useEffect` takes a function that runs mount work and returns a cleanup function:

```ts
type Cleanup = IO<void> // () => void
type Effect = IO<Cleanup> // () => () => void
```

The `effect` module treats `Effect` and `Cleanup` as plain values so you can lift, guard, and sequence them without imperative control flow.

Run an `Effect` in `useEffect` with [runIO](#runners) as the last step of a `pipe`. Do not call the `Effect` with `()`.

**Built from:**

![Effect functions and the parts they use](docs/diagrams/effects.svg)

#### fromMount

`fromMount` turns a one-shot action `() => void` into an `Effect` by returning an empty `Cleanup` (`() => undefined`). Use it when a mount action sets a value once and leaves no active listener to remove. When the mount action registers a listener, timer, or subscription, return the `Cleanup` function directly instead of `fromMount`.

**Signature:** `fromMount: (mount: IO<void>) => Effect`

**Call:** `fromMount(() => { document.title = title })`

```tsx
import { useEffect, type ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { type Effect, fromMount } from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"

type PageTitleProperties = Readonly<{ title: string }>

const setDocumentTitle = (title: string): Effect =>
  fromMount(() => {
    document.title = title
  })

const PageTitle = ({ title }: PageTitleProperties): ReactNode => {
  useEffect(() => pipe(title, setDocumentTitle, runIO), [title])

  return <h1>{title}</h1>
}

export { PageTitle }
```

**`<PageTitle title="Strain Catalog" />` generates:**

```tsx
<h1>Strain Catalog</h1>
```

**Result:** When `<PageTitle title="Strain Catalog" />` mounts or `title` changes, `document.title` becomes `"Strain Catalog"`. When the effect ends, the empty `Cleanup` returned by `fromMount` does no work.

#### foldEffects

`foldEffects` runs a list of `Effect` values in sequence from first to last, and returns one `Cleanup` that runs every effect's cleanup in that same sequence. One-shot `fromMount` effects and listener `Effect` values have the same `Effect` type, so you can mix both styles in the same list. When you already have teardown functions (`IO<void>`) inside one effect rather than full `Effect` values, use [`foldCleanups`](#foldcleanups) instead.

**Signature:** `foldEffects: (effects: ReadonlyArray<Effect>) => Effect`

**Call:** `pipe([stepOne, mountTwo, stepThree], foldEffects, runIO)`

```ts
import { useEffect } from "react"
import { pipe } from "fp-ts/function"
import {
  type Effect,
  foldEffects,
  fromMount,
} from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"

const trackStep = (stepName: string, log: Array<string>): Effect => {
  const startStep: Effect = () => {
    log.push(`start:${stepName}`)
    return () => {
      log.push(`stop:${stepName}`)
    }
  }
  return startStep
}

const useOrderedSteps = (log: Array<string>): void => {
  useEffect(() => {
    const stepOne = trackStep("first", log)
    const mountTwo = fromMount(() => {
      log.push("mount:second")
    })
    const stepThree = trackStep("third", log)

    return pipe([stepOne, mountTwo, stepThree], foldEffects, runIO)
  }, [log])
}

export { useOrderedSteps }
```

**Result:**

- On mount, `log` receives `["start:first", "mount:second", "start:third"]` in sequence.
- On unmount, the returned `Cleanup` runs in sequence (`mountTwo` has an empty cleanup), so `log` becomes `["start:first", "mount:second", "start:third", "stop:first", "stop:third"]`.
- For an empty list, `foldEffects([])` does no work on mount or unmount.

#### whenEffect

`whenEffect` wraps an `Effect` with a boolean condition. When the condition is `true`, the effect runs normally. When the condition is `false`, `whenEffect` returns `MonoidEffect.empty`, so nothing runs on mount or cleanup. Call `useEffect` unconditionally and put the condition in `whenEffect`, rather than an `if` around `useEffect`, so React hook order never changes.

**Signature:** `whenEffect: (condition: boolean) => Endomorphism<Effect>`

**Call:** `pipe(lockBodyScroll, whenEffect(isOpen), runIO)`

```tsx
import { useEffect, useState, type ReactNode } from "react"
import { match as Bmatch } from "fp-ts/boolean"
import { pipe } from "fp-ts/function"
import { type Effect, whenEffect } from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"

const lockBodyScroll: Effect = () => {
  const previousOverflow = document.body.style.overflow
  document.body.style.overflow = "hidden"
  return () => {
    document.body.style.overflow = previousOverflow
  }
}

const DialogDemo = (): ReactNode => {
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => pipe(lockBodyScroll, whenEffect(isOpen), runIO), [isOpen])

  return (
    <button
      type="button"
      onClick={() => {
        setIsOpen((open) => !open)
      }}>
      {pipe(
        isOpen,
        Bmatch(
          () => "Open dialog",
          () => "Close dialog",
        ),
      )}
    </button>
  )
}

export { DialogDemo }
```

**`<DialogDemo />` generates:**

```tsx
<button type="button" onClick={() => setIsOpen((open) => !open)}>
  Open dialog
</button>
```

**Result:** Initially `isOpen` is `false`, so `whenEffect(false)` skips `lockBodyScroll` while keeping `useEffect` unconditional. Clicking the button sets `isOpen` to `true`, which locks `document.body.style.overflow` to `"hidden"` until `isOpen` becomes `false` again or the component unmounts.

#### foldCleanups

When one `Effect` sets up two listeners together, `foldCleanups` joins their teardown functions into the single `Cleanup` that the `Effect` returns. When each listener has its own mount and teardown pair, compose them as `Effect` values with [`foldEffects`](#foldeffects) instead.

**Signature:** `foldCleanups: (cleanups: ReadonlyArray<Cleanup>) => Cleanup`

**Call:** `foldCleanups([stopMouseMove, stopMouseUp])`

```ts
import { useEffect } from "react"
import { pipe } from "fp-ts/function"
import {
  type Cleanup,
  type Effect,
  foldCleanups,
} from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"

type DragListeners = Readonly<{
  onMove: EventListener
  onUp: EventListener
}>

const addDocumentListener = (
  eventName: string,
  listener: EventListener,
): Cleanup => {
  document.addEventListener(eventName, listener)
  return () => {
    document.removeEventListener(eventName, listener)
  }
}

const dragListenersEffect = ({ onMove, onUp }: DragListeners): Effect => {
  const attachDragListeners: Effect = () => {
    const stopMouseMove = addDocumentListener("mousemove", onMove)
    const stopMouseUp = addDocumentListener("mouseup", onUp)

    return foldCleanups([stopMouseMove, stopMouseUp])
  }
  return attachDragListeners
}

const useDragListeners = (onMove: EventListener, onUp: EventListener): void => {
  useEffect(
    () => pipe({ onMove, onUp }, dragListenersEffect, runIO),
    [onMove, onUp],
  )
}

export { useDragListeners }
```

**Result:** On mount, `dragListenersEffect` attaches `mousemove` and `mouseup` and returns one `Cleanup`. When the effect ends, that `Cleanup` removes `mousemove` first, then `mouseup`.

### Predicates, parsers and errors

The predicate modules supply ready-made `Predicate` values. Compose them with `Predicate.and`, `Predicate.or` and `Predicate.not`. Use `constError` to make an error factory for `Either.fromPredicate`. The factory returns the same frozen error object on every call.

> [!TIP]
> **Use when**
> - An `Either.fromPredicate` or `ReadonlyArray.filter` pipe needs integer range checks, string length checks, or regex checks.
> - You parse user input strings into strict integers or floats and must reject partial strings such as `"12abc"` or `Infinity`.
> - A validation step needs a stable, frozen error object that tests can compare by reference (`constError`).
>
> **Use something else when**
> - You need a non-empty array check or `Option` compaction: use `ReadonlyArray.isNonEmpty` or `ReadonlyArray.compact` from `fp-ts`.
> - You check a decimal range rather than an integer range: use `Ord.between(number.Ord)` from `fp-ts`.
> - An error must include dynamic runtime details from the input value: write a plain error constructor function instead of `constError`.

```ts
import {
  flatMap as EflatMap,
  fromPredicate as EfromPredicate,
} from "fp-ts/Either"
import { pipe } from "fp-ts/function"
import {
  constError,
  intBetween,
  maxStringLength,
  minStringLength,
  parseInt,
} from "@dictybase/fp-ts-loom"

const validateUsername = (username: string) =>
  pipe(
    username,
    EfromPredicate(
      minStringLength(3),
      constError("USERNAME", "at least 3 characters"),
    ),
    EflatMap(
      EfromPredicate(
        maxStringLength(20),
        constError("USERNAME", "at most 20 characters"),
      ),
    ),
  )

const parsePort = (text: string) =>
  pipe(
    parseInt(text),
    EflatMap(
      EfromPredicate(
        intBetween(1, 65_536),
        constError("PORT", "port must be 1 to 65535"),
      ),
    ),
  )

parsePort("8080") // right(8080)
parsePort("12abc") // left({ type: "PARSE_ERROR", ... })
```

`intBetween` includes the lower end and excludes the upper end. `intBetweenInclusive` includes both ends. The string length predicates count UTF-16 code units, not characters. `parseInt` rejects partial input such as `"12abc"`. `Number.parseInt` accepts this input. `parseInt` also rejects an integer outside the safe range. `parseFloat` rejects a value that overflows to `Infinity`.

**Built from:**

![Predicate, parser and error functions and the parts they use](docs/diagrams/predicates.svg)

### Option matching

A `Case<A, B>` is one arm: `(value: A) => Option<B>`. The `match` function tries the arms in order and stops at the first `Some`. The later arms do not run.

> [!TIP]
> **Use when**
> - You classify one value with ordered predicate rules such as password strength, score bands, or priority tiers.
> - You want to replace an `if / else if / else` chain with a composable, point-free rule table that stops at the first match.
>
> **Use something else when**
> - You branch on a closed discriminated union or a GraphQL query state: use `ts-pattern` with `.exhaustive()` so TypeScript checks every case.
> - You have only one boolean check with two outcomes: use `boolean.match` from `fp-ts/boolean`.

```ts
import { pipe } from "fp-ts/function"
import { and as Pand } from "fp-ts/Predicate"
import {
  containsMatch,
  match,
  matchConst,
  maxStringLength,
  minStringLength,
} from "@dictybase/fp-ts-loom"

const isMedium = pipe(
  minStringLength(8),
  Pand(containsMatch(/[A-Z]/)),
  Pand(containsMatch(/[a-z]/)),
)
const isStrong = pipe(isMedium, Pand(containsMatch(/\d/)))

const classifyPassword = match<string, string>("unknown", [
  matchConst(isStrong, "strong"),
  matchConst(isMedium, "medium"),
  matchConst(maxStringLength(7), "weak"),
])

classifyPassword("Password123") // "strong"
```

**Built from:**

![Option matching functions and the parts they use](docs/diagrams/matchopt.svg)

### String monoids

A separator monoid puts a separator between two non-empty strings. An empty operand drops out together with its separator. Thus an optional part needs no branch.

> [!TIP]
> **Use when**
> - You assemble citations, labels, or metadata lines from optional fields where empty strings must not leave stray commas or dots.
> - You replace `.filter(Boolean).join(", ")` or conditional template strings with one reusable formatter (`concatFields`, `joinComma`).
>
> **Use something else when**
> - Every part is always present and non-empty: a plain template literal is shorter and clearer.
> - You join React elements instead of plain text: use [`joinNodes`](#joinnodes) or [`intercalateViews`](#intercalateviews).

```ts
import { pipe } from "fp-ts/function"
import {
  concatFields,
  joinComma,
  mapNonEmpty,
  MiddleDot,
  parens,
} from "@dictybase/fp-ts-loom"

joinComma(["Smith", "", "Lee"]) // "Smith, Lee"

type Citation = Readonly<{ authors: string; year: string; doi: string }>

const citationLine = concatFields<Citation>(MiddleDot)([
  ({ authors }) => authors,
  ({ year }) => pipe(year, mapNonEmpty(parens)),
  ({ doi }) => doi,
])

citationLine({ authors: "Lee", year: "2020", doi: "" }) // "Lee · (2020)"
```

**Built from:**

![String functions and the parts they use](docs/diagrams/strings.svg)

### Runners

A runner runs a lazy `IO`, `IOEither`, or `Task` one time. Use a runner as the last step of a `pipe` at the effect edge. The effect edge is an event handler or a `useEffect` body. Do not end a `pipe` with `()`.

> [!TIP]
> **Use when**
> - A `pipe` builds a lazy `IO`, `IOEither`, or `Task` and must execute it at an event handler, `useEffect` callback, or test boundary.
> - You want the execution step to stay explicit and point-free instead of a bare `pipe(...)()` call.
>
> **Use something else when**
> - You are still inside pure composition or inside a React render body: keep the effect lazy and pass it to the boundary.
> - The code does not use `IO`, `IOEither`, or `Task`: call the plain function directly.

- `runIO(io)` runs an `IO` and returns its value.
- `toEither(ioe)` runs an `IOEither` and returns its `Either`. This function has the same purpose as fp-go `ioeutils.ToEither`.
- `runTask(task)` starts a `Task` or `TaskEither` and returns its `Promise`.

```ts
import { pipe } from "fp-ts/function"
import { asUnit as IOasUnit, traverseArray as IOtraverseArray } from "fp-ts/IO"
import { match as TEmatch } from "fp-ts/TaskEither"
import { runIO, runTask, toEither } from "@dictybase/fp-ts-loom"

// IO: write each block, then run the IO one time.
pipe(blocks, IOtraverseArray(writeBlock), IOasUnit, runIO)

// IOEither: get the Either result.
const result = pipe(input, parseConfig, toEither) // Either<ConfigError, Config>

// TaskEither: fold both branches, then start the Task.
void pipe(draft, saveDraft, TEmatch(toErrorNotice, toSuccessNotice), runTask)

// useEffect: the Effect returns its Cleanup to React.
useEffect(() => pipe(editor, blockSpacingEffect, runIO), [editor])
```

**Built from:**

![Runner functions and the parts they use](docs/diagrams/runners.svg)

## Algebraic foundations

> [!NOTE]
> Start with the high-level functions in [Usage](#usage). Reach for these monoid and semigroup values only when the exposed API does not address your problem, for example:
> - You pass a `Monoid` or `Semigroup` instance to an `fp-ts` combinator such as `Monoid.struct`, `ReadonlyArray.foldMap`, or `Option.getMonoid`.
> - You join two values directly with `.concat` without an intermediate array.
> - You derive a custom fold or separator helper that the package does not export.

Each fold function in [Usage](#usage) uses a monoid or a semigroup. A semigroup joins two values into one value. A monoid is a semigroup that also has an `empty` value.

The [Void monoid](#void-monoid) comes first, because the handler and effect monoids use it. The other sections have the same order as [Usage](#usage).

### Void monoid

The `void` module joins two things that return nothing into one thing that returns nothing. The `effect` and `handler` modules make their monoids from it.

#### SemigroupVoid

A semigroup joins two values into one value. It can also join a list of values, if the list has at least one value. Lift `SemigroupVoid` with `RgetSemigroup` to join event handlers.

**Signature:** `SemigroupVoid: Semigroup<void>`

**Call:** `ClickHandlerSemigroup.concat(closeMenu, clearSelection)`

```ts
import type { MouseEvent } from "react"
import { getSemigroup as RgetSemigroup } from "fp-ts/Reader"
import { SemigroupVoid } from "@dictybase/fp-ts-loom/void"

type SetMenuOpen = (open: boolean) => void
type ClearSelection = () => void
type ClickHandler = (event: MouseEvent) => void

const ClickHandlerSemigroup = RgetSemigroup<MouseEvent, void>(SemigroupVoid)

const makeResetHandler = (
  setIsOpen: SetMenuOpen,
  clearSelection: ClearSelection,
): ClickHandler => {
  const closeMenu: ClickHandler = () => {
    setIsOpen(false)
  }
  const resetCell: ClickHandler = () => {
    clearSelection()
  }

  return ClickHandlerSemigroup.concat(closeMenu, resetCell)
}

export { makeResetHandler }
```

**Result:** The joined handler runs `setIsOpen(false)` first, then `clearSelection()`, and returns `undefined`.

To join a non-empty list with a semigroup, pass the first handler and then the remaining handlers to `SconcatAll`.

**Call:** `joinHandlers(deleteRow)([closeMenu, resetCell])`

```ts
import type { MouseEvent } from "react"
import { getSemigroup as RgetSemigroup } from "fp-ts/Reader"
import { concatAll as SconcatAll } from "fp-ts/Semigroup"
import { SemigroupVoid } from "@dictybase/fp-ts-loom/void"

type ClickHandler = (event: MouseEvent) => void

const ClickHandlerSemigroup = RgetSemigroup<MouseEvent, void>(SemigroupVoid)
const joinHandlers = SconcatAll(ClickHandlerSemigroup)

const makeDeleteRowHandler = (
  deleteRow: ClickHandler,
  closeMenu: ClickHandler,
  resetCell: ClickHandler,
): ClickHandler => joinHandlers(deleteRow)([closeMenu, resetCell])

export { makeDeleteRowHandler }
```

**Result:** The handler runs `deleteRow`, then `closeMenu`, then `resetCell`. If the list of remaining handlers is empty, the result is `deleteRow`.

Use [foldHandlers](#event-handlers--predicate-guards) from the `handler` module when the list of handlers can be empty.

#### MonoidVoid

A monoid is a semigroup that also has an `empty` value (`undefined`). Lift `MonoidVoid` with `IOgetMonoid` to build `MonoidCleanup` and join two `Cleanup` functions inside an `Effect`.

**Signature:** `MonoidVoid: Monoid<void>`

**Call:** `CleanupMonoid.concat(stopMove, stopUp)`

```ts
import { getMonoid as IOgetMonoid, type IO } from "fp-ts/IO"
import { MonoidVoid } from "@dictybase/fp-ts-loom/void"

type Cleanup = IO<void>
type Effect = IO<Cleanup>

const CleanupMonoid = IOgetMonoid(MonoidVoid)

const addDocumentListener = (
  eventName: string,
  listener: EventListener,
): Cleanup => {
  document.addEventListener(eventName, listener)
  return () => {
    document.removeEventListener(eventName, listener)
  }
}

const dragEffect = (onMove: EventListener, onUp: EventListener): Effect => {
  const attachDrag: Effect = () => {
    const stopMove = addDocumentListener("mousemove", onMove)
    const stopUp = addDocumentListener("mouseup", onUp)

    return CleanupMonoid.concat(stopMove, stopUp)
  }
  return attachDrag
}

export { dragEffect }
```

**Result:** `dragEffect` attaches both listeners and returns one `Cleanup` that removes `mousemove` first, then `mouseup`. Joining any `Cleanup` with `CleanupMonoid.empty` runs only that `Cleanup`.

Pass `CleanupMonoid` to `MconcatAll` to fold a list of `Cleanup` functions of any length, including `[]`.

**Call:** `foldCleanupList([stopMove, stopUp])`

```ts
import { getMonoid as IOgetMonoid, type IO } from "fp-ts/IO"
import { concatAll as MconcatAll } from "fp-ts/Monoid"
import { MonoidVoid } from "@dictybase/fp-ts-loom/void"

type Cleanup = IO<void>

const CleanupMonoid = IOgetMonoid(MonoidVoid)
const foldCleanupList = MconcatAll(CleanupMonoid)

const stopAll = (cleanups: ReadonlyArray<Cleanup>): Cleanup =>
  foldCleanupList(cleanups)

export { stopAll }
```

**Result:** `stopAll` runs every `Cleanup` in list order. When `cleanups` is `[]`, `stopAll([])` returns `CleanupMonoid.empty`, which does no work. `CleanupMonoid` and `foldCleanupList` are the exact definitions of `MonoidCleanup` and `foldCleanups` in [Effects and cleanups](#effects-and-cleanups).

### Node monoids

The [Nodes](#nodes) functions use these values.

#### MonoidNode

`foldNodes` is built on `MonoidNode`. `MonoidNode.concat` places two `ReactNode` values side by side inside `<>{first}{second}</>`, and `MonoidNode.empty` is `<></>`.

**Signature:** `MonoidNode: Monoid<ReactNode>`

**Call:** `MonoidNode.concat(<code>{id}</code>, <strong>{label}</strong>)`

```tsx
import type { ReactNode } from "react"
import { MonoidNode } from "@dictybase/fp-ts-loom/node"

type StrainPairProperties = Readonly<{
  id: string
  label: string
}>

const StrainPair = ({ id, label }: StrainPairProperties): ReactNode => (
  <div>{MonoidNode.concat(<code>{id}</code>, <strong>{label}</strong>)}</div>
)

export { StrainPair }
```

**`<StrainPair id="DBS0235764" label="axeA2" />` generates:**

```tsx
<div>
  <code>DBS0235764</code>
  <strong>axeA2</strong>
</div>
```

**Result:** Joining any node with `MonoidNode.empty` renders only that node.

#### intercalateNode

`joinNodes` is built on `intercalateNode`. `intercalateNode(separator)` returns a `Semigroup<ReactNode>` whose `concat` places `separator` between two `ReactNode` values. If one value is `MonoidNode.empty`, `concat` returns the other value with no separator. This is the same rule as `separatorMonoid` for strings.

**Signature:** `intercalateNode: (separator: ReactNode) => Semigroup<ReactNode>`

**Call:** `DotNodeSemigroup.concat(pmidLink, doiLink)`

```tsx
import type { ReactNode } from "react"
import { intercalateNode } from "@dictybase/fp-ts-loom/node"

type CitationLinksProperties = Readonly<{
  pubmedId: string
  doi: string
}>

const DotNodeSemigroup = intercalateNode(<span> · </span>)

const CitationLinks = ({
  pubmedId,
  doi,
}: CitationLinksProperties): ReactNode => {
  const pmidLink: ReactNode = (
    <a href={`https://pubmed.gov/${pubmedId}`}>PMID: {pubmedId}</a>
  )
  const doiLink: ReactNode = <a href={`https://doi.org/${doi}`}>DOI</a>

  return <p>{DotNodeSemigroup.concat(pmidLink, doiLink)}</p>
}

export { CitationLinks }
```

**`<CitationLinks pubmedId="19015125" doi="10.1093/nar/gkn841" />` generates:**

```tsx
<p>
  <a href="https://pubmed.gov/19015125">PMID: 19015125</a>
  <span> · </span>
  <a href="https://doi.org/10.1093/nar/gkn841">DOI</a>
</p>
```

#### Building blocks

- `foldNodes` is `MconcatAll(MonoidNode)`.
- `intercalateNode(separator)` removes `MonoidNode.empty` operands with `ReadonlyArray.filter`, then joins the rest with `ReadonlyArray.intercalate(MonoidNode)(separator)`.
- `joinNodes(separator)` matches a non-empty list and folds the tail onto the head with `SconcatAll(intercalateNode(separator))`, returning `MonoidNode.empty` on `[]`.

### Wrapper and endomorphism monoids

The [Endomorphisms & wrappers](#endomorphisms--wrappers-vertical--state-composition) functions use these values.

#### MonoidWrapperOuter

`nestWrappers` is built on `MonoidWrapperOuter`. Its `concat(outer, inner)` puts `inner` inside `outer`. Its `empty` value is a wrapper that returns the node unchanged.

**Signature:** `MonoidWrapperOuter: Monoid<Wrapper>`

**Call:** `MonoidWrapperOuter.concat(inMain, inSection)`

```tsx
import type { ReactNode } from "react"
import {
  MonoidWrapperOuter,
  type Wrapper,
} from "@dictybase/fp-ts-loom/endomorphism"

const inMain: Wrapper = (node) => <main>{node}</main>
const inSection: Wrapper = (node) => <section>{node}</section>

const withLayout = MonoidWrapperOuter.concat(inMain, inSection)

const CartPage = (): ReactNode => withLayout(<h1>Cart</h1>)

export { CartPage }
```

**`<CartPage />` generates:**

```tsx
<main>
  <section>
    <h1>Cart</h1>
  </section>
</main>
```

#### MonoidWrapper

`foldWrappers` is built on `MonoidWrapper`. Its `concat(first, second)` applies `first`, then `second`, so `second` is the outer element.

**Signature:** `MonoidWrapper: Monoid<Wrapper>`

**Call:** `MonoidWrapper.concat(inMain, inSection)`

```tsx
import type { ReactNode } from "react"
import { MonoidWrapper, type Wrapper } from "@dictybase/fp-ts-loom/endomorphism"

const inMain: Wrapper = (node) => <main>{node}</main>
const inSection: Wrapper = (node) => <section>{node}</section>

const withLayout = MonoidWrapper.concat(inMain, inSection)

const CartPage = (): ReactNode => withLayout(<h1>Cart</h1>)

export { CartPage }
```

**`<CartPage />` generates:**

```tsx
<section>
  <main>
    <h1>Cart</h1>
  </main>
</section>
```

**Result:** With the same two wrappers, `MonoidWrapper` and `MonoidWrapperOuter` give opposite nesting.

#### getEndomorphismMonoid

`foldEndomorphisms` is built on `getEndomorphismMonoid`. Its `concat(first, second)` applies `first`, then `second`. Its `empty` value returns the value unchanged.

**Signature:** `getEndomorphismMonoid: <A>() => Monoid<Endomorphism<A>>`

**Call:** `IndexUpdaterMonoid.concat(decrement, atLeast(NO_SELECTION))`

```ts
import type { Endomorphism } from "fp-ts/Endomorphism"
import { getEndomorphismMonoid } from "@dictybase/fp-ts-loom/endomorphism"

const NO_SELECTION = -1

const IndexUpdaterMonoid = getEndomorphismMonoid<number>()

const decrement: Endomorphism<number> = (index) => index - 1

const atLeast = (minimum: number): Endomorphism<number> => {
  const clampIndex: Endomorphism<number> = (index) => Math.max(index, minimum)
  return clampIndex
}

const moveUp = IndexUpdaterMonoid.concat(decrement, atLeast(NO_SELECTION))

export { moveUp }
```

**Result:** `moveUp(2)` returns `1`, and `moveUp(-1)` returns `-1`. `IndexUpdaterMonoid.empty(5)` returns `5`.

#### Building blocks

- `getEndomorphismMonoid<A>()` is `Endomorphism.getMonoid<A>()` from fp-ts.
- `MonoidWrapper` is `Endomorphism.getMonoid<ReactNode>()`.
- `MonoidWrapperOuter` is `Monoid.reverse(MonoidWrapper)`.
- `foldEndomorphisms`, `foldWrappers` and `nestWrappers` are `MconcatAll` of these monoids.
- `whenEndomorphism` and `buildFrom` use `Option.fromPredicate` and `ReadonlyArray.flap`.

### View monoids

The [Views](#views-horizontal-composition) functions use these values.

#### getViewMonoid

`foldViews` is built on `getViewMonoid`. The monoid joins two views that share props, and its empty value is a view that renders `<></>`.

**Signature:** `getViewMonoid: <P>() => Monoid<View<P>>`

**Call:** `StrainViewMonoid.concat(StrainId, StrainLabel)`

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import { getViewMonoid, type View, wrapView } from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>

const StrainViewMonoid = getViewMonoid<Strain>()

const StrainId: View<Strain> = ({ id }: Strain) => <code>{id}</code>
const StrainLabel: View<Strain> = ({ label }: Strain) => (
  <strong>{label}</strong>
)

const StrainHeading = StrainViewMonoid.concat(StrainId, StrainLabel)

const asHeading: Wrapper = (node) => <h2>{node}</h2>

const CatalogRow: View<Strain> = pipe(StrainHeading, wrapView(asHeading))

export { CatalogRow }
```

**`<CatalogRow id="DBS0235764" label="axeA2" inStock={true} />` generates:**

```tsx
<h2>
  <code>DBS0235764</code>
  <strong>axeA2</strong>
</h2>
```

**Result:** `StrainViewMonoid.empty` renders `<></>`. Joining a view with `StrainViewMonoid.empty` renders only that view.

#### getViewSemigroup

`intercalateViews` is built on `getViewSemigroup`. Give it a semigroup for `ReactNode`, for example `intercalateNode(" — ")`, and it joins two views with that semigroup. Without an argument, it uses `MonoidNode`.

**Signature:** `getViewSemigroup: <P>(semigroup?: Semigroup<ReactNode>) => Semigroup<View<P>>`

**Call:** `DashViewSemigroup.concat(StrainId, StrainLabel)`

```tsx
import { pipe } from "fp-ts/function"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"
import { intercalateNode } from "@dictybase/fp-ts-loom/node"
import {
  getViewSemigroup,
  type View,
  wrapView,
} from "@dictybase/fp-ts-loom/view"

type Strain = Readonly<{ id: string; label: string; inStock: boolean }>

const DashViewSemigroup = getViewSemigroup<Strain>(intercalateNode(" — "))

const StrainId: View<Strain> = ({ id }: Strain) => <code>{id}</code>
const StrainLabel: View<Strain> = ({ label }: Strain) => (
  <strong>{label}</strong>
)

const StrainHeading = DashViewSemigroup.concat(StrainId, StrainLabel)

const asHeading: Wrapper = (node) => <h2>{node}</h2>

const CatalogRow: View<Strain> = pipe(StrainHeading, wrapView(asHeading))

export { CatalogRow }
```

**`<CatalogRow id="DBS0235764" label="axeA2" inStock={true} />` generates:**

```tsx
<h2>
  <code>DBS0235764</code>
  {" — "}
  <strong>axeA2</strong>
</h2>
```

#### Building blocks

- `getViewMonoid<P>()` is `RgetMonoid<P, ReactNode>(MonoidNode)`.
- `getViewSemigroup<P>(semigroup)` is `RgetSemigroup<P, ReactNode>(semigroup)`.
- `foldViews` is `MconcatAll(getViewMonoid<P>())`.
- `intercalateViews(separator)` folds the list with `getViewSemigroup<P>(intercalateNode(separator))`, and returns the empty view for `[]`.
- `wrapView` is `Reader.map`, and `contramapView` is `Reader.local`.
- `wrapViewWith(wrapper)` evaluates `view(properties)` and passes `(properties, body)` to `wrapper`.

Refer to [Node monoids](#node-monoids) for `MonoidNode` and `intercalateNode`.

### Handler monoid

The [Event handlers](#event-handlers--predicate-guards) functions use this value.

#### getHandlerMonoid

`foldHandlers` is built on `getHandlerMonoid`. The monoid joins two handlers: `concat(first, second)` calls `first`, then `second`. Its `empty` value is a handler that does no work.

**Signature:** `getHandlerMonoid: <E>() => Monoid<Handler<E>>`

**Call:** `ClickHandlerMonoid.concat(closeMenu, clearSelection)`

```tsx
import type { MouseEvent, ReactNode } from "react"
import { getHandlerMonoid, type Handler } from "@dictybase/fp-ts-loom/handler"

type ButtonClick = MouseEvent<HTMLButtonElement>
type ClickHandler = Handler<ButtonClick>
type SetMenuOpen = (open: boolean) => void
type SetTableCellKey = (key: string | undefined) => void
type CancelButtonProperties = Readonly<{
  setIsOpen: SetMenuOpen
  setTableCellKey: SetTableCellKey
}>

const ClickHandlerMonoid = getHandlerMonoid<ButtonClick>()

const CancelButton = ({
  setIsOpen,
  setTableCellKey,
}: CancelButtonProperties): ReactNode => {
  const closeMenu: ClickHandler = () => {
    setIsOpen(false)
  }
  const clearSelection: ClickHandler = () => {
    setTableCellKey(undefined)
  }
  const handleClick = ClickHandlerMonoid.concat(closeMenu, clearSelection)

  return (
    <button type="button" onClick={handleClick}>
      Cancel
    </button>
  )
}

export { CancelButton }
```

**`<CancelButton setIsOpen={setIsOpen} setTableCellKey={setTableCellKey} />` generates:**

```tsx
<button type="button" onClick={handleClick}>
  Cancel
</button>
```

**Result:** A click calls `setIsOpen(false)`, then `setTableCellKey(undefined)`. `ClickHandlerMonoid.empty` does no work.

#### Building blocks

- `getHandlerMonoid<E>()` is `RgetMonoid<E, void>(MonoidVoid)`.
- `foldHandlers` is `MconcatAll(getHandlerMonoid<E>())`.
- `when(predicate)` is `Option.fromPredicate(predicate)`, then `Option.match(constVoid, handler)`.
- `contramapHandler` is `Reader.local`.

Refer to [Void monoid](#void-monoid) for `MonoidVoid`.

### Effect monoids

The [Effects and cleanups](#effects-and-cleanups) functions use these values.

#### MonoidEffect

`foldEffects` is built on `MonoidEffect`. A monoid joins two values into one value, and it also has an `empty` value so it can join an empty list. Use `MonoidEffect.concat` to join two `Effect` values directly.

**Signature:** `MonoidEffect: Monoid<Effect>`

**Call:** `MonoidEffect.concat(scrollToTop, listenResizeEffect(onResize))`

```ts
import { useEffect } from "react"
import { pipe } from "fp-ts/function"
import {
  type Effect,
  fromMount,
  MonoidEffect,
} from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"

const scrollToTop: Effect = fromMount(() => {
  window.scrollTo(0, 0)
})

const listenResizeEffect = (onResize: EventListener): Effect => {
  const attachResize: Effect = () => {
    window.addEventListener("resize", onResize)
    return () => {
      window.removeEventListener("resize", onResize)
    }
  }
  return attachResize
}

const scrollAndResize = (onResize: EventListener): Effect =>
  MonoidEffect.concat(scrollToTop, listenResizeEffect(onResize))

const useScrollAndResize = (onResize: EventListener): void => {
  useEffect(() => pipe(onResize, scrollAndResize, runIO), [onResize])
}

export { useScrollAndResize }
```

**Result:** On mount, the hook runs `scrollToTop` first, then attaches the `resize` listener. On cleanup, React removes the `resize` listener. `MonoidEffect.empty` is an `Effect` that does no work and returns an empty `Cleanup`.

#### MonoidCleanup

`foldCleanups` is built on `MonoidCleanup`. Use `MonoidCleanup.concat` inside an `Effect` to join two `Cleanup` functions into one `Cleanup`.

**Signature:** `MonoidCleanup: Monoid<Cleanup>`

**Call:** `MonoidCleanup.concat(stopClick, stopKeyDown)`

```ts
import { useEffect } from "react"
import { pipe } from "fp-ts/function"
import {
  type Cleanup,
  type Effect,
  MonoidCleanup,
} from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"

type CloseMenuListeners = Readonly<{
  onClickOutside: EventListener
  onEscape: EventListener
}>

const addDocumentListener = (
  eventName: string,
  listener: EventListener,
): Cleanup => {
  document.addEventListener(eventName, listener)
  return () => {
    document.removeEventListener(eventName, listener)
  }
}

const closeMenuListenersEffect = ({
  onClickOutside,
  onEscape,
}: CloseMenuListeners): Effect => {
  const attachCloseListeners: Effect = () => {
    const stopClick = addDocumentListener("click", onClickOutside)
    const stopKeyDown = addDocumentListener("keydown", onEscape)

    return MonoidCleanup.concat(stopClick, stopKeyDown)
  }
  return attachCloseListeners
}

const useCloseMenuListeners = (
  onClickOutside: EventListener,
  onEscape: EventListener,
): void => {
  useEffect(
    () => pipe({ onClickOutside, onEscape }, closeMenuListenersEffect, runIO),
    [onClickOutside, onEscape],
  )
}

export { useCloseMenuListeners }
```

**Result:** On mount, the effect attaches `click` and `keydown`. On cleanup, the joined `Cleanup` removes `click` first, then `keydown`. `MonoidCleanup.empty` is a `Cleanup` that does no work.

#### Building blocks

The `effect` helpers come from `MonoidVoid` in the `void` module:

- `MonoidCleanup` is `IOgetMonoid(MonoidVoid)`.
- `MonoidEffect` is `IOgetMonoid(MonoidCleanup)`.
- `foldCleanups` is `MconcatAll(MonoidCleanup)`.
- `foldEffects` is `MconcatAll(MonoidEffect)`.

Refer to [Void monoid](#void-monoid) for `SemigroupVoid` and `MonoidVoid`.

## Pipelines

These four pipelines combine primitives across modules with `pipe` to build complete, branch-free React + `fp-ts` flows.

### Metadata row from optional fields

A citation line has two required parts and two optional parts. The required parts are plain nodes. `fromOptionNode` turns each optional part into a node, or into `MonoidNode.empty` when the field is missing. `joinNodes` skips the empty nodes together with their separators. The `asCitationRow` function adds the outer `<p>` element.

```tsx
import type { ReactNode } from "react"
import { pipe } from "fp-ts/function"
import { fromNullable as OfromNullable, map as Omap } from "fp-ts/Option"
import { fromOptionNode, joinNodes } from "@dictybase/fp-ts-loom/node"
import type { Wrapper } from "@dictybase/fp-ts-loom/endomorphism"

type Citation = Readonly<{
  authors: string
  year: string
  pubmedId?: string
  doi?: string
}>

const toPubmedLink = (id: string): ReactNode => (
  <a href={`https://pubmed.ncbi.nlm.nih.gov/${id}`}>PMID: {id}</a>
)
const toDoiLink = (doi: string): ReactNode => (
  <a href={`https://doi.org/${doi}`}>DOI</a>
)
const asCitationRow: Wrapper = (node) => <p className="citation-row">{node}</p>

const CitationLine = ({ authors, year, pubmedId, doi }: Citation): ReactNode =>
  pipe(
    [
      <span key="authors">{authors}</span>,
      <span key="year">({year})</span>,
      pipe(pubmedId, OfromNullable, Omap(toPubmedLink), fromOptionNode),
      pipe(doi, OfromNullable, Omap(toDoiLink), fromOptionNode),
    ],
    joinNodes(<span> · </span>),
    asCitationRow,
  )

export { CitationLine }
```

**`<CitationLine authors="Lee" year="2020" pubmedId="19015125" doi="10.1093/nar/gkn841" />` generates:**

```tsx
<p className="citation-row">
  <span>Lee</span>
  <span> · </span>
  <span>(2020)</span>
  <span> · </span>
  <a href="https://pubmed.ncbi.nlm.nih.gov/19015125">PMID: 19015125</a>
  <span> · </span>
  <a href="https://doi.org/10.1093/nar/gkn841">DOI</a>
</p>
```

**`<CitationLine authors="Lee" year="2020" pubmedId="19015125" />` generates:**

```tsx
<p className="citation-row">
  <span>Lee</span>
  <span> · </span>
  <span>(2020)</span>
  <span> · </span>
  <a href="https://pubmed.ncbi.nlm.nih.gov/19015125">PMID: 19015125</a>
</p>
```

### Predicate-guarded form submission

Combine atomic domain predicates with `P.getMonoidAll` + `P.contramap`, fold side-effecting handlers with `foldHandlers`, and guard the whole pipeline with `when`.

```tsx
import type { FormEvent } from "react"
import { pipe } from "fp-ts/function"
import { concatAll as MconcatAll } from "fp-ts/Monoid"
import {
  contramap as Pcontramap,
  getMonoidAll as PgetMonoidAll,
  not as Pnot,
  type Predicate,
} from "fp-ts/Predicate"
import { foldHandlers, when, type Handler } from "@dictybase/fp-ts-loom"

type OrderDraft = {
  readonly email: string
  readonly itemCount: number
  readonly submitting: boolean
}

const hasAtSign: Predicate<string> = (value) => value.includes("@")
const hasPositiveItems: Predicate<number> = (count) => count > 0

const isReadyToSubmit: Predicate<OrderDraft> = MconcatAll(
  PgetMonoidAll<OrderDraft>(),
)([
  pipe(
    hasAtSign,
    Pcontramap((draft: OrderDraft) => draft.email),
  ),
  pipe(
    hasPositiveItems,
    Pcontramap((draft: OrderDraft) => draft.itemCount),
  ),
  pipe(({ submitting }: OrderDraft) => submitting, Pnot),
])

const createSubmitHandler = (
  draft: OrderDraft,
  onValidSubmit: Handler<OrderDraft>,
): Handler<FormEvent<HTMLFormElement>> =>
  foldHandlers([
    (event) => {
      event.preventDefault()
    },
    () => {
      pipe(onValidSubmit, when(isReadyToSubmit))(draft)
    },
  ])
```

### Provider flattening & setState transitions

`nestWrappers` collapses provider pyramids, while `foldEndomorphisms` + `whenEndomorphism` compose atomic state updaters for `useState`.

```tsx
import { useState } from "react"
import type { Endomorphism } from "fp-ts/Endomorphism"
import { pipe } from "fp-ts/function"
import { contramap as Pcontramap, type Predicate } from "fp-ts/Predicate"
import { append as RAappend } from "fp-ts/ReadonlyArray"
import { id as Lid, modify as Lmodify, prop as Lprop } from "monocle-ts/Lens"
import {
  maxLength,
  minLength,
  nestWrappers,
  whenEndomorphism,
  type Wrapper,
} from "@dictybase/fp-ts-loom"

type CartState = Readonly<{ items: ReadonlyArray<string> }>

const MAX_CART_ITEMS = 12

const itemsLens = pipe(Lid<CartState>(), Lprop("items"))

const hasRoom: Predicate<CartState> = pipe(
  maxLength<string>(MAX_CART_ITEMS - 1),
  Pcontramap(itemsLens.get),
)

const isAtCapacity: Predicate<CartState> = pipe(
  minLength<string>(MAX_CART_ITEMS),
  Pcontramap(itemsLens.get),
)

const addStrainTransition = (strainId: string): Endomorphism<CartState> => {
  const tryAdd: Endomorphism<CartState> = pipe(
    itemsLens,
    Lmodify(RAappend(strainId)),
    whenEndomorphism(hasRoom),
  )
  return tryAdd
}

const withCartLayout: Wrapper = nestWrappers([
  (node) => <main>{node}</main>,
  (node) => <section className="cart-panel">{node}</section>,
])

const AddStrainButton = ({ strainId }: { readonly strainId: string }) => {
  const [cart, setCart] = useState<CartState>({ items: [] })
  return withCartLayout(
    <button
      type="button"
      disabled={isAtCapacity(cart)}
      onClick={() => {
        setCart(addStrainTransition(strainId))
      }}>
      Add ({cart.items.length}/{MAX_CART_ITEMS})
    </button>,
  )
}

export { AddStrainButton }
```

**`<AddStrainButton strainId="DBS0235764" />` generates:**

```tsx
<main>
  <section className="cart-panel">
    <button
      type="button"
      disabled={false}
      onClick={() => setCart(addStrainTransition("DBS0235764"))}>
      Add (0/12)
    </button>
  </section>
</main>
```

### Declarative useEffect lifecycle

`MonoidEffect` composes multiple independent subscriptions and mount-only effects into a single `useEffect` call while keeping hook invocation unconditional via `whenEffect`.

```tsx
import { useEffect } from "react"
import { pipe } from "fp-ts/function"
import {
  foldEffects,
  fromMount,
  whenEffect,
  runIO,
  type Effect,
} from "@dictybase/fp-ts-loom"

const lockBodyScroll: Effect = () => {
  const previousOverflow = document.body.style.overflow
  document.body.style.overflow = "hidden"
  return () => {
    document.body.style.overflow = previousOverflow
  }
}

const announceDialog = (title: string): Effect =>
  fromMount(() => {
    document.title = title
  })

const useDialogLifecycle = (isOpen: boolean, title: string): void => {
  useEffect(
    () =>
      pipe(
        [lockBodyScroll, announceDialog(title)],
        foldEffects,
        whenEffect(isOpen),
        runIO,
      ),
    [isOpen, title],
  )
}
```

## Project Structure

```
packages/fp-ts-loom/
├── src/
│   ├── void.ts                  # SemigroupVoid, MonoidVoid
│   ├── node.tsx                 # MonoidNode, intercalateNode, foldNodes, joinNodes, fromOptionNode, whenNode
│   ├── view.ts                  # View, ContextualWrapper, getViewSemigroup, getViewMonoid, foldViews, intercalateViews, contramapView, wrapView, wrapViewWith, guardView
│   ├── endomorphism.ts          # Wrapper, MonoidWrapper, MonoidWrapperOuter, getEndomorphismMonoid, foldEndomorphisms, foldWrappers, nestWrappers, whenEndomorphism, buildFrom
│   ├── handler.ts               # Handler, getHandlerMonoid, foldHandlers, when, contramapHandler
│   ├── effect.ts                # Cleanup, Effect, MonoidCleanup, MonoidEffect, foldCleanups, foldEffects, fromMount, whenEffect
│   ├── predicate/ord.ts         # intBetween, intBetweenInclusive, string length and equality predicates
│   ├── predicate/string.ts      # containsMatch, stringLengthBetween
│   ├── predicate/array.ts       # minLength, maxLength, lengthEq
│   ├── error.ts                 # LoomError, constError
│   ├── parse.ts                 # ParseError, parseInt, parseFloat
│   ├── array.ts                 # parseWith
│   ├── matchopt.ts              # Case, matchCase, matchConst, matchDefault, match
│   ├── string.ts                # separator monoids, joins, wrap helpers, mapNonEmpty, concatFields
│   ├── run.ts                   # runIO, toEither, runTask
│   ├── index.ts                 # Public barrel exports
│   └── __tests__/               # Law and React integration unit tests
│       ├── void.test.ts
│       ├── node.test.tsx
│       ├── view.test.tsx
│       ├── endomorphism.test.tsx
│       ├── handler.test.tsx
│       └── effect.test.tsx
├── .oxlintrc.json
├── package.json
├── README.md
├── setup.ts
├── tsconfig.json
└── vitest.config.ts
```

## Development

Run all package checks from the monorepo root using Yarn workspaces:

```bash
# Run unit & algebraic law tests
yarn workspace @dictybase/fp-ts-loom test

# Run tests with coverage
yarn workspace @dictybase/fp-ts-loom coverage

# Type-check
yarn workspace @dictybase/fp-ts-loom typecheck

# Lint with Oxlint
yarn workspace @dictybase/fp-ts-loom oxlint

# Lint with ESLint
yarn workspace @dictybase/fp-ts-loom lint
```

## License

BSD-2-Clause. See [LICENSE](../../LICENSE).
