import type { Either } from "fp-ts/Either"
import type { IO } from "fp-ts/IO"
import type { IOEither } from "fp-ts/IOEither"
import type { Task } from "fp-ts/Task"

/**
 * Runs a lazy `IO` and returns its value. Use it as the last step of a `pipe`
 * at the effect edge (an event handler or `useEffect`) instead of `pipe(...)()`.
 */
const runIO = <A>(io: IO<A>): A => io()

/**
 * Runs a lazy `IOEither` and returns its `Either`. It is `runIO` with a type
 * that shows the `Either` result at the call site (fp-go `ioeutils.ToEither`).
 */
const toEither = <E, A>(ioe: IOEither<E, A>): Either<E, A> => ioe()

/**
 * Starts a lazy `Task` or `TaskEither` and returns its `Promise`. Use it as the
 * last step of a `pipe` at the effect edge instead of `pipe(...)()`.
 */
const runTask = <A>(task: Task<A>): Promise<A> => task()

export { runIO, toEither, runTask }
