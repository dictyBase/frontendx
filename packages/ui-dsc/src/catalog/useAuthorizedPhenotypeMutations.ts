import { pipe } from "fp-ts/function"
import { useLogto } from "@logto/react"
import {
  useAddStrainPhenotypeMutation,
  useUpdateStrainPhenotypeMutation,
  type AddStrainPhenotypeInput,
  type AddStrainPhenotypeMutation,
  type UpdateStrainPhenotypeTargetInput,
  type UpdateStrainPhenotypePayloadInput,
  type UpdateStrainPhenotypeMutation,
  StrainDocument,
} from "dicty-graphql-schema"
import { type FetchResult } from "@apollo/client"
import {
  type TaskEither,
  Do as TEDo,
  bind as TEbind,
  tryCatch as TEtryCatch,
  map as TEmap,
  fromOption as TEfromOption,
} from "fp-ts/TaskEither"
import { fromNullable as OfromNullable } from "fp-ts/Option"

enum PhenotypeMutationErrorType {
  ACCESS_TOKEN = "ACCESS_TOKEN",
  USER_INFO = "USER_INFO",
  ADD = "ADD",
  UPDATE = "UPDATE",
}

type PhenotypeMutationError = {
  errorType: PhenotypeMutationErrorType
  message: string
}

type AuthorizedAddStrainPhenotypeInput = Omit<
  AddStrainPhenotypeInput,
  "created_by"
>

const phenotypeUserInfoError: PhenotypeMutationError = {
  errorType: PhenotypeMutationErrorType.USER_INFO,
  message: "Could not get user info",
}

const phenotypeAccessTokenError: PhenotypeMutationError = {
  errorType: PhenotypeMutationErrorType.ACCESS_TOKEN,
  message: "Could not get access token",
}

const addPhenotypeFailureError: PhenotypeMutationError = {
  errorType: PhenotypeMutationErrorType.ADD,
  message: "Could not add strain phenotype",
}

const updatePhenotypeFailureError: PhenotypeMutationError = {
  errorType: PhenotypeMutationErrorType.UPDATE,
  message: "Could not update strain phenotype",
}

/**
 * Custom hook returning a `TaskEither` helper for adding a phenotype to a
 * strain via the authorized `AddStrainPhenotype` mutation (populating
 * `created_by` from Logto user info) and refetching the `Strain` query.
 *
 * @returns Function taking `(strainId, input)` and returning a `TaskEither`.
 */
const useAuthorizedAddStrainPhenotype = () => {
  const { getAccessToken, fetchUserInfo } = useLogto()
  const [addStrainPhenotype] = useAddStrainPhenotypeMutation({
    refetchQueries: [StrainDocument],
  })

  return (
    strainId: string,
    input: AuthorizedAddStrainPhenotypeInput,
  ): TaskEither<
    PhenotypeMutationError,
    FetchResult<AddStrainPhenotypeMutation>
  > =>
    pipe(
      TEDo,
      TEbind("OuserInfo", () =>
        TEtryCatch(
          () => fetchUserInfo(),
          () => phenotypeUserInfoError,
        ),
      ),
      TEbind("userInfo", ({ OuserInfo }) =>
        pipe(
          OuserInfo,
          OfromNullable,
          TEfromOption(() => phenotypeUserInfoError),
        ),
      ),
      TEbind("userEmail", ({ userInfo }) =>
        pipe(
          userInfo.email,
          OfromNullable,
          TEfromOption(() => phenotypeUserInfoError),
        ),
      ),
      TEbind("token", () =>
        TEtryCatch(
          () =>
            getAccessToken(import.meta.env.VITE_APP_LOGTO_API_SECOND_RESOURCE),
          () => phenotypeAccessTokenError,
        ),
      ),
      TEbind("result", ({ token, userEmail }) =>
        TEtryCatch(
          () =>
            addStrainPhenotype({
              variables: {
                strainId,
                input: { ...input, created_by: userEmail },
              },
              context: { headers: { Authorization: `Bearer ${token}` } },
            }),
          () => addPhenotypeFailureError,
        ),
      ),
      TEmap(({ result }) => result),
    )
}

/**
 * Custom hook returning a `TaskEither` helper for updating an existing strain
 * phenotype via the authorized `UpdateStrainPhenotype` mutation and refetching
 * the `Strain` query.
 *
 * @returns Function taking `(strainId, target, payload)` and returning a `TaskEither`.
 */
const useAuthorizedUpdateStrainPhenotype = () => {
  const { getAccessToken } = useLogto()
  const [updateStrainPhenotype] = useUpdateStrainPhenotypeMutation({
    refetchQueries: [StrainDocument],
  })

  return (
    strainId: string,
    target: UpdateStrainPhenotypeTargetInput,
    payload: UpdateStrainPhenotypePayloadInput,
  ): TaskEither<
    PhenotypeMutationError,
    FetchResult<UpdateStrainPhenotypeMutation>
  > =>
    pipe(
      TEDo,
      TEbind("token", () =>
        TEtryCatch(
          () =>
            getAccessToken(import.meta.env.VITE_APP_LOGTO_API_SECOND_RESOURCE),
          () => phenotypeAccessTokenError,
        ),
      ),
      TEbind("result", ({ token }) =>
        TEtryCatch(
          () =>
            updateStrainPhenotype({
              variables: { strainId, target, payload },
              context: { headers: { Authorization: `Bearer ${token}` } },
            }),
          () => updatePhenotypeFailureError,
        ),
      ),
      TEmap(({ result }) => result),
    )
}

export {
  useAuthorizedAddStrainPhenotype,
  useAuthorizedUpdateStrainPhenotype,
  PhenotypeMutationErrorType,
  phenotypeUserInfoError,
  phenotypeAccessTokenError,
  addPhenotypeFailureError,
  updatePhenotypeFailureError,
  type PhenotypeMutationError,
  type AuthorizedAddStrainPhenotypeInput,
}
