import { gql, useMutation, type FetchResult } from "@apollo/client"
import { useLogto } from "@logto/react"
import { pipe } from "fp-ts/function"
import {
  fromNullable as OfromNullable,
  map as Omap,
  toUndefined as OtoUndefined,
} from "fp-ts/Option"
import {
  type TaskEither,
  Do as TEDo,
  bind as TEbind,
  tryCatch as TEtryCatch,
  map as TEmap,
  fromOption as TEfromOption,
} from "fp-ts/TaskEither"
import {
  StrainDocument,
  type DeleteStrainPhenotype,
  type DeleteStrainPhenotypeInput,
  type MutationDeleteStrainPhenotypeArgs,
  type Phenotype,
} from "dicty-graphql-schema"

const DeleteStrainPhenotypeDocument = gql`
  mutation DeleteStrainPhenotype(
    $strainId: ID!
    $input: DeleteStrainPhenotypeInput!
  ) {
    deleteStrainPhenotype(strainId: $strainId, input: $input) {
      success
    }
  }
`

type DeleteStrainPhenotypeMutation = {
  deleteStrainPhenotype: DeleteStrainPhenotype
}

enum StrainPhenotypeDeleteErrorType {
  ACCESS_TOKEN = "ACCESS_TOKEN",
  MISSING_PUBLICATION = "MISSING_PUBLICATION",
  DELETE = "DELETE",
}

type DeleteStrainPhenotypeError = {
  errorType: StrainPhenotypeDeleteErrorType
  message: string
}

const phenotypeDeleteAccessTokenError: DeleteStrainPhenotypeError = {
  errorType: StrainPhenotypeDeleteErrorType.ACCESS_TOKEN,
  message: "Could not get access token",
}

const phenotypeDeleteMissingPublicationError: DeleteStrainPhenotypeError = {
  errorType: StrainPhenotypeDeleteErrorType.MISSING_PUBLICATION,
  message: "Phenotype is missing a publication ID",
}

const phenotypeDeleteFailureError: DeleteStrainPhenotypeError = {
  errorType: StrainPhenotypeDeleteErrorType.DELETE,
  message: "Could not delete strain phenotype",
}

/**
 * Converts a `Phenotype` record into a `DeleteStrainPhenotypeInput` payload
 * suitable for the `deleteStrainPhenotype` mutation.
 *
 * @param phenotype - The phenotype record to delete.
 * @returns An `Option` containing `DeleteStrainPhenotypeInput`, or `none` if
 * the phenotype lacks a publication ID.
 */
const toDeleteStrainPhenotypeInput = (phenotype: Phenotype) =>
  pipe(
    phenotype.publication,
    OfromNullable,
    Omap(
      (publication): DeleteStrainPhenotypeInput => ({
        phenotype: phenotype.phenotype,
        publication: publication.id,
        assay: pipe(phenotype.assay, OfromNullable, OtoUndefined),
        environment: pipe(phenotype.environment, OfromNullable, OtoUndefined),
        notes: pipe(phenotype.note, OfromNullable, OtoUndefined),
      }),
    ),
  )

/**
 * Custom hook that returns a `TaskEither` function for performing an authorized
 * `DeleteStrainPhenotype` GraphQL mutation and refetching the `Strain` query.
 *
 * @returns A function taking `(strainId, phenotype)` and returning a
 * `TaskEither` that resolves with the Apollo mutation result or fails with a
 * `DeleteStrainPhenotypeError`.
 */
const useAuthorizedDeleteStrainPhenotype = () => {
  const { getAccessToken } = useLogto()
  const [deleteStrainPhenotype] = useMutation<
    DeleteStrainPhenotypeMutation,
    MutationDeleteStrainPhenotypeArgs
  >(DeleteStrainPhenotypeDocument, {
    refetchQueries: [StrainDocument],
  })

  return (
    strainId: string,
    phenotype: Phenotype,
  ): TaskEither<
    DeleteStrainPhenotypeError,
    FetchResult<DeleteStrainPhenotypeMutation>
  > =>
    pipe(
      TEDo,
      TEbind("input", () =>
        pipe(
          phenotype,
          toDeleteStrainPhenotypeInput,
          TEfromOption(() => phenotypeDeleteMissingPublicationError),
        ),
      ),
      TEbind("token", () =>
        TEtryCatch(
          () =>
            getAccessToken(import.meta.env.VITE_APP_LOGTO_API_SECOND_RESOURCE),
          () => phenotypeDeleteAccessTokenError,
        ),
      ),
      TEbind("deleted", ({ input, token }) =>
        TEtryCatch(
          () =>
            deleteStrainPhenotype({
              variables: {
                strainId,
                input,
              },
              context: { headers: { Authorization: `Bearer ${token}` } },
            }),
          () => phenotypeDeleteFailureError,
        ),
      ),
      TEmap(({ deleted }) => deleted),
    )
}

export {
  DeleteStrainPhenotypeDocument,
  useAuthorizedDeleteStrainPhenotype,
  toDeleteStrainPhenotypeInput,
  StrainPhenotypeDeleteErrorType,
  phenotypeDeleteAccessTokenError,
  phenotypeDeleteMissingPublicationError,
  phenotypeDeleteFailureError,
  type DeleteStrainPhenotypeError,
  type DeleteStrainPhenotypeMutation,
}
