import { Fragment } from "react"
import { pipe } from "fp-ts/function"
import { map as Amap } from "fp-ts/Array"
import type { Gene } from "dicty-graphql-schema"
import { LinkTag, OutgoingGeneLinkTag } from "./LinkTag"

type GenesDisplayProperties = {
  /** List of genes associated with a stock item. */
  genes: Array<Omit<Gene, "id">>
}

/**
 * GenesDisplay provides a list of genes displayed as link tags.
 *
 * Filtering of placeholder gene entries (those whose `name` is blank) is the
 * responsibility of the caller — use the `hasUsableName` utility exported from
 * this package before passing genes down to this component.
 *
 * @param properties - Component properties containing the gene associations to display.
 * @returns A fragment of default and outgoing gene link tags for each gene.
 */
const GenesDisplay = ({ genes }: GenesDisplayProperties) => (
  <>
    {pipe(
      genes,
      Amap((gene) => (
        <Fragment key={gene.name}>
          <LinkTag item={gene.name} route="gene" />
          <OutgoingGeneLinkTag item={gene.name} />
        </Fragment>
      )),
    )}
  </>
)

export { GenesDisplay }
