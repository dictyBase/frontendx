import { useMemo } from "react"
import { pipe } from "fp-ts/function"
import {
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
  matchW as OmatchW,
} from "fp-ts/Option"
import { useForm } from "react-hook-form"
import { object, string } from "yup"
import { usePublicationLazyQuery } from "dicty-graphql-schema"
import { yupResolver } from "@hookform/resolvers/yup"

type PhenotypeFormValues = {
  phenotype: string
  environment: string
  assay: string
  publication: string
  note: string
}

const emptyPhenotypeFormValues: PhenotypeFormValues = {
  phenotype: "",
  environment: "",
  assay: "",
  publication: "",
  note: "",
}

const usePhenotypeValidation = (
  initialValues?: Partial<PhenotypeFormValues>,
) => {
  const [getPublication] = usePublicationLazyQuery()

  const schemaValidation = useMemo(
    () =>
      object().shape({
        phenotype: string().required("* Phenotype is required"),
        environment: string().default(""),
        assay: string().default(""),
        publication: string()
          .required("* Reference Publication is required")
          .test(async (value, context) => {
            if (value.length === 0) return false
            const { data } = await getPublication({ variables: { id: value } })
            return pipe(
              data?.publication,
              OfromNullable,
              OmatchW(
                () =>
                  context.createError({
                    message: "* Reference Publication not found",
                  }),
                () => true,
              ),
            )
          }),
        note: string().default(""),
      }),
    [getPublication],
  )

  const defaultValues: PhenotypeFormValues = {
    phenotype: pipe(
      initialValues?.phenotype,
      OfromNullable,
      OgetOrElse(() => emptyPhenotypeFormValues.phenotype),
    ),
    environment: pipe(
      initialValues?.environment,
      OfromNullable,
      OgetOrElse(() => emptyPhenotypeFormValues.environment),
    ),
    assay: pipe(
      initialValues?.assay,
      OfromNullable,
      OgetOrElse(() => emptyPhenotypeFormValues.assay),
    ),
    publication: pipe(
      initialValues?.publication,
      OfromNullable,
      OgetOrElse(() => emptyPhenotypeFormValues.publication),
    ),
    note: pipe(
      initialValues?.note,
      OfromNullable,
      OgetOrElse(() => emptyPhenotypeFormValues.note),
    ),
  }

  const methods = useForm<PhenotypeFormValues>({
    mode: "onTouched",
    resolver: yupResolver(schemaValidation),
    defaultValues,
  })
  return { methods, schemaValidation }
}

export {
  usePhenotypeValidation,
  emptyPhenotypeFormValues,
  type PhenotypeFormValues,
}
