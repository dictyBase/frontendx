import { test, expect } from "vitest"
import { isValidGenotype } from "../utils/isValidGenotype"

const validGenotypes = [
  "wt",
  "axeA2,axeB2,axeC2,gskA-,[bsRcas],gskA(K85R):GFP,bsR,neoR",
  "axeA2,axeB2,axeC2,spaA-,[pSpaA-KO],bsR",
  "[act15:gskA(K85R):GFP],hygR,neoS,bsS,foaR,bleR",
  "thy-,ura+",
  "thy+,ura-",
  "pyr5-6-,[bsRcas],neoR",
]

const invalidGenotypes = [
  "",
  "   ",
  " wt",
  "wt ",
  ",axeA2",
  "axeA2,",
  "axeA2,,axeB2",
  "axeA2,axeB2,axeC2,piaA(G917D),hephA-,bsRcas],bsR",
  "axeA2,[bsRcas,bsR",
  "axeA2,[[bsRcas]],bsR",
  "axeA2,[],bsR",
  "axeA2,gskA(),bsR",
  "axeA2,gskA(K85R,bsR",
  "axeA2,gskAK85R),bsR",
  "axeA2,(K85R),bsR",
  "axeA2,:GFP,bsR",
  "axeA2,gskA:,bsR",
  "axeA2,gskA::GFP,bsR",
  "axeA2,[:GFP],bsR",
  "axeA2,[gskA:],bsR",
  "pDneo67[act6/regA]",
  "axeA2,aarA-[aarA-KO],bsR",
  "-",
  ":",
]

test.each(validGenotypes)("returns true for valid genotype %s", (genotype) => {
  expect(isValidGenotype(genotype)).toBe(true)
})

test.each(invalidGenotypes)(
  "returns false for invalid genotype %s",
  (genotype) => {
    expect(isValidGenotype(genotype)).toBe(false)
  },
)
