import { pipe } from "fp-ts/function"
import { not } from "fp-ts/Predicate"
import { isEmpty as SisEmpty, trim as Strim } from "fp-ts/string"
import {
  fromNullable as OfromNullable,
  fromPredicate as OfromPredicate,
  flatMap as OflatMap,
  getOrElse as OgetOrElse,
  map as Omap,
} from "fp-ts/Option"
import {
  type TaskEither,
  Do as TEDo,
  bind as TEbind,
  tryCatch as TEtryCatch,
  map as TEmap,
  fromOption as TEfromOption,
} from "fp-ts/TaskEither"
import { useLogto } from "@logto/react"
import {
  useCreateStrainMutation,
  type CreateStrainInput,
  type CreateStrainMutation,
} from "dicty-graphql-schema"
import { type FetchResult } from "@apollo/client"

enum StrainCreateErrorType {
  ACCESS_TOKEN = "ACCESS_TOKEN",
  USER_INFO = "USER_INFO",
  CREATE = "CREATE",
  VALIDATION = "VALIDATION",
}

type CreateStrainError = {
  errorType: StrainCreateErrorType
  message: string
}

type AuthorizedCreateStrainInput = Omit<
  CreateStrainInput,
  "created_by" | "updated_by"
>

const createUserInfoError: CreateStrainError = {
  errorType: StrainCreateErrorType.USER_INFO,
  message: "Could not get user info",
}

const createAccessTokenError: CreateStrainError = {
  errorType: StrainCreateErrorType.ACCESS_TOKEN,
  message: "Could not get access token",
}

const createFailureError: CreateStrainError = {
  errorType: StrainCreateErrorType.CREATE,
  message: "Could not create strain",
}

const resolveDepositor = (
  depositor: string | null | undefined,
  fallbackEmail: string,
): string =>
  pipe(
    depositor,
    OfromNullable,
    Omap(Strim),
    OflatMap(OfromPredicate(not(SisEmpty))),
    OgetOrElse(() => fallbackEmail),
  )

/**
 * Custom hook that returns a TaskEither function for performing an authorized
 * `CreateStrain` GraphQL mutation using `useCreateStrainMutation`.
 *
 * @returns A function taking `AuthorizedCreateStrainInput` and returning a `TaskEither`
 * that resolves with the Apollo mutation result or fails with a `CreateStrainError`.
 */
const useAuthorizedCreateStrain = () => {
  const { getAccessToken, fetchUserInfo } = useLogto()
  const [createStrain] = useCreateStrainMutation()

  return (
    input: AuthorizedCreateStrainInput,
  ): TaskEither<CreateStrainError, FetchResult<CreateStrainMutation>> =>
    pipe(
      TEDo,
      TEbind("OuserInfo", () =>
        TEtryCatch(
          () => fetchUserInfo(),
          () => createUserInfoError,
        ),
      ),
      TEbind("userInfo", ({ OuserInfo }) =>
        pipe(
          OuserInfo,
          OfromNullable,
          TEfromOption(() => createUserInfoError),
        ),
      ),
      TEbind("userEmail", ({ userInfo }) =>
        pipe(
          userInfo.email,
          OfromNullable,
          TEfromOption(() => createUserInfoError),
        ),
      ),
      TEbind("token", () =>
        TEtryCatch(
          () =>
            getAccessToken(import.meta.env.VITE_APP_LOGTO_API_SECOND_RESOURCE),
          () => createAccessTokenError,
        ),
      ),
      TEbind("created", ({ token, userEmail }) =>
        TEtryCatch(
          () =>
            createStrain({
              variables: {
                input: {
                  ...input,
                  depositor: resolveDepositor(input.depositor, userEmail),
                  created_by: userEmail,
                  updated_by: userEmail,
                },
              },
              context: { headers: { Authorization: `Bearer ${token}` } },
            }),
          () => createFailureError,
        ),
      ),
      TEmap(({ created }) => created),
    )
}

export {
  useAuthorizedCreateStrain,
  StrainCreateErrorType,
  createUserInfoError,
  createAccessTokenError,
  createFailureError,
  type CreateStrainError,
  type AuthorizedCreateStrainInput,
}
