import React from "react"
import { pipe } from "fp-ts/function"
import { not } from "fp-ts/Predicate"
import {
  isEmpty as SisEmpty,
  Ord as SOrd,
  Monoid as SMonoid,
} from "fp-ts/string"
import {
  fromNullable as OfromNullable,
  fromPredicate as OfromPredicate,
  getOrElse as OgetOrElse,
  map as Omap,
  flatMap as OflatMap,
} from "fp-ts/Option"
import {
  map as Amap,
  head as Ahead,
  sort as Asort,
  filter as Afilter,
  intercalate as Aintercalate,
  match as Amatch,
} from "fp-ts/Array"
import { Link } from "react-router-dom"
import Box from "@mui/material/Box"
import Grid from "@mui/material/Grid"
import Card from "@mui/material/Card"
import List from "@mui/material/List"
import ListItem from "@mui/material/ListItem"
import { StrainQuery, Phenotype } from "dicty-graphql-schema"
import { hasUsableName } from "../utils/hasUsableName"
import { hasUsableContent } from "../utils/hasUsableContent"
import { fees } from "../fees"
import { StrainDetailsCardHeader } from "./StrainDetailsCardHeader"
import { DetailsListItem } from "./DetailsListItem"
import { StrainPhenotypeList } from "./StrainPhenotypeList"
import { TabPanel } from "./TabPanel"
import { GenesDisplay } from "./GenesDisplay"
import { PublicationDisplay } from "./PublicationDisplay"
import { GenotypesDisplay } from "./GenotypesDisplay"
import { getDepositorName } from "../utils/getDepositorName"

const strainRowsGenerator = ({
  id,
  label,
  names,
  summary,
  systematic_name,
  characteristics,
  genetic_modification,
  mutagenesis_method,
  parent,
  plasmid,
  genes,
  genotypes,
  species,
  depositor,
  publications,
}: NonNullable<StrainQuery["strain"]>) => [
  {
    id: 0,
    title: "Strain Descriptor",
    content: label,
  },
  {
    id: 1,
    title: "Strain Names",
    content: pipe(
      names,
      OfromNullable,
      Omap(Asort(SOrd)),
      Omap(Aintercalate(SMonoid)(", ")),
      OgetOrElse(() => ""),
    ),
  },
  {
    id: 2,
    title: "Strain Summary",
    content: summary,
  },
  {
    id: 3,
    title: "Systematic Name",
    content: pipe(
      systematic_name,
      OfromNullable,
      OflatMap(OfromPredicate(not(SisEmpty))),
      OgetOrElse(() => id),
    ),
  },
  {
    id: 4,
    title: "Strain Characteristics",
    content: pipe(
      characteristics,
      OfromNullable,
      Omap(Asort(SOrd)),
      Omap(Aintercalate(SMonoid)(", ")),
      OgetOrElse(() => ""),
    ),
  },
  {
    id: 5,
    title: "Genetic Modification",
    content: genetic_modification,
  },
  {
    id: 6,
    title: "Mutagenesis Method",
    content: mutagenesis_method,
  },
  {
    id: 7,
    title: "Parental Strain",
    content: pipe(
      parent,
      OfromNullable,
      OflatMap(OfromPredicate(({ label: parentLabel }) => parentLabel !== "")),
      Omap(({ id: parentId, label: parentLabel }) => (
        <Link to={`/strains/${parentId}`}>{parentLabel}</Link>
      )),
      OgetOrElse(() => <></>),
    ),
  },
  {
    id: 8,
    title: "Plasmid",
    content: plasmid,
  },
  {
    id: 9,
    title: "Associated Gene(s)",
    content: pipe(
      genes,
      OfromNullable,
      Omap(Afilter(hasUsableName)),
      OflatMap(OfromPredicate((g) => g.length > 0)),
      Omap((geneList) => <GenesDisplay genes={geneList} />),
      OgetOrElse(() => <></>),
    ),
  },
  {
    id: 10,
    title: "Genotype",
    content: pipe(
      genotypes,
      OfromNullable,
      OflatMap(Ahead),
      Omap((g) => <GenotypesDisplay genotypes={g} />),
      OgetOrElse(() => <></>),
    ),
  },
  { id: 11, title: "Species", content: species },
  {
    id: 12,
    title: "Depositor",
    content: getDepositorName(depositor),
  },
  {
    id: 13,
    title: "Reference(s)",
    content: pipe(
      publications,
      OfromNullable,
      Omap(
        Amap((item) => <PublicationDisplay publication={item} key={item.id} />),
      ),
      OgetOrElse(() => [] as Array<React.ReactElement>),
    ),
  },
]

type Properties = {
  data: NonNullable<StrainQuery["strain"]>
  tabValue: number
  setTabValue: React.Dispatch<React.SetStateAction<number>>
}

const StrainDetailsCard = ({ data, tabValue, setTabValue }: Properties) => {
  const handleChange = (_: React.ChangeEvent<{}>, newValue: number) => {
    setTabValue(newValue)
  }

  const rows = strainRowsGenerator(data)

  const cartData = {
    __typename: data.__typename as "Strain",
    id: data.id,
    label: data.label,
    summary: data.summary as string,
    fee: fees.STRAIN_FEE,
    in_stock: data.in_stock,
  }

  const phenotypes = pipe(
    data.phenotypes,
    OfromNullable,
    OgetOrElse(
      (): NonNullable<NonNullable<StrainQuery["strain"]>["phenotypes"]> => [],
    ),
  )
  const numberPhenotypes = phenotypes.length
  const header = (
    <StrainDetailsCardHeader
      value={tabValue}
      handleChange={handleChange}
      phenotypeLength={numberPhenotypes}
      cartData={cartData}
    />
  )

  return (
    <Box textAlign="center" mb={3}>
      {pipe(
        phenotypes,
        Amatch(
          () => <></>,
          () => header,
        ),
      )}
      <Card raised>
        <Grid container>
          <List sx={{ width: "100%", padding: "0px !important" }}>
            {pipe(
              phenotypes,
              Amatch(
                () => (
                  <ListItem
                    divider
                    sx={{ color: "#002f5e", paddingRight: "8px" }}>
                    {header}
                  </ListItem>
                ),
                () => <></>,
              ),
            )}
            <TabPanel value={tabValue} index={0}>
              {pipe(
                rows,
                Afilter((row) => hasUsableContent(row.content)),
                Amap((row) => (
                  <DetailsListItem
                    title={row.title}
                    content={row.content}
                    key={row.id}
                  />
                )),
              )}
            </TabPanel>
            <TabPanel value={tabValue} index={1}>
              <StrainPhenotypeList
                phenotypes={phenotypes as Array<Phenotype>}
              />
            </TabPanel>
          </List>
        </Grid>
      </Card>
    </Box>
  )
}

export { StrainDetailsCard }
