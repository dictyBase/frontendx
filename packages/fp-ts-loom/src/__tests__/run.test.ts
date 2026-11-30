import { left as Eleft, right as Eright } from "fp-ts/Either"
import { pipe } from "fp-ts/function"
import { map as IOmap, type IO } from "fp-ts/IO"
import {
  left as IOEleft,
  right as IOEright,
  type IOEither,
} from "fp-ts/IOEither"
import type { Task } from "fp-ts/Task"
import { left as TEleft, right as TEright } from "fp-ts/TaskEither"
import { expect, test, vi } from "vitest"
import { runIO, runTask, toEither } from "../index"

const ANSWER = 42
const FAILURE = "failure"

const double = (value: number): number => value * 2

test("runIO runs the IO once and returns its value", () => {
  const io = vi.fn<IO<number>>(() => ANSWER)
  expect(runIO(io)).toBe(ANSWER)
  expect(io).toHaveBeenCalledTimes(1)
})

test("runIO works as the last step of a pipe", () => {
  const io: IO<number> = () => ANSWER
  expect(pipe(io, IOmap(double), runIO)).toBe(ANSWER * 2)
})

test("runIO does not run the IO before it is called", () => {
  const io = vi.fn<IO<number>>(() => ANSWER)
  pipe(io, IOmap(String))
  expect(io).not.toHaveBeenCalled()
})

test("toEither returns Right for a successful IOEither", () => {
  const ioe: IOEither<string, number> = IOEright(ANSWER)
  expect(toEither(ioe)).toStrictEqual(Eright(ANSWER))
})

test("toEither returns Left for a failed IOEither", () => {
  const ioe: IOEither<string, number> = IOEleft(FAILURE)
  expect(toEither(ioe)).toStrictEqual(Eleft(FAILURE))
})

test("toEither runs the IOEither once", () => {
  const ioe = vi.fn<IOEither<string, number>>(() => Eright(ANSWER))
  toEither(ioe)
  expect(ioe).toHaveBeenCalledTimes(1)
})

test("runTask returns the same Promise that the Task returns", () => {
  const promise = Promise.resolve(ANSWER)
  const task = vi.fn<Task<number>>(() => promise)
  expect(runTask(task)).toBe(promise)
  expect(task).toHaveBeenCalledTimes(1)
})

test("runTask resolves a TaskEither to its Either", () =>
  expect(runTask(TEright(ANSWER))).resolves.toStrictEqual(Eright(ANSWER)))

test("runTask resolves a failed TaskEither to Left", () =>
  expect(runTask(TEleft(FAILURE))).resolves.toStrictEqual(Eleft(FAILURE)))

test("runIO does not catch an error that the IO throws", () => {
  const error = new Error(FAILURE)
  const io: IO<number> = () => {
    // fp-ts:allow-imperative the test needs an IO that throws
    throw error
  }
  expect(() => runIO(io)).toThrow(error)
})
