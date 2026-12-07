import { test, expect } from "vitest"
import { isValidStrainDescriptor } from "../utils/isValidStrainDescriptor"

const validDescriptors = [
  "regA-",
  "aarA-",
  "tgrB1<sup>-</sup>",
  "regA<sup>ts</sup>",
  "regAts",
  "yakA(AK235)",
  "regA(AK202ts)",
  "regA(D212A)",
  "piaA(G917D)/hephA-",
  "psenA-/psenB-",
  "pikA-/pikB-/pikC-/pikF-/pikG-",
  "gene-/[promoter]:gene(D212A):GFP",
  "Dd5P4-/[act15]:Hs-OCRL(D422A)",
  "[act15]:rheb",
  "[act15]:GFP:cepL(1-1114)",
  "phg2-/[act15]:GFP:phg2(199-1389)",
  "myoK-/[act15]:YFP:myoK(1-121:262-858)",
  "[act15]:GFP:racG(1-168):racH(164-200)",
  "tor(1-476:MTRSLRKVEKLKNSEPTLCTK:479-2380)",
  "nsfA(A1847G, A1939T, T1977C, T2005G, A2025T, A2366T)",
  "drkC-/[act15]:drkC(K518R):YFP",
  "[unk]:regA:GFP",
  "[OE]:HA:rab21(Q66L)",
  "[OE]:chlim",
  "[KD]myoC",
  "[AS]deeJ",
  "myoB-/[AS]myoD/[KD]myoC",
  "[RNAi]regA",
  "[RNAi]:regA",
  "[inviable]regA-",
  "[smp3]-",
  "DDB_G0280527-",
  "pyr5-6-",
  "AX4",
  "AX2-214",
  "HL501/X55",
]

const invalidDescriptors = [
  "",
  "   ",
  " regA-",
  "regA- ",
  "/regA-",
  "regA-/",
  "regA-//hephA-",
  ":regA",
  "regA:",
  "[act15]::GFP",
  "[]",
  "[]:regA",
  "regA()",
  "[act15:regA",
  "act15]:regA",
  "regA(D212A",
  "regAD212A)",
  "[[act15]]:regA",
  "regA((D212A))",
  "(D212A)",
  "[act15]:(D212A)",
  "regA (D212A)",
  "[act15]",
  "[OE]",
  "-",
  "-regA",
  "regA--",
  "regA-@#$",
  "regA<sup>-</sup><script>",
]

test.each(validDescriptors)(
  "returns true for valid strain descriptor %s",
  (descriptor) => {
    expect(isValidStrainDescriptor(descriptor)).toBe(true)
  },
)

test.each(invalidDescriptors)(
  "returns false for invalid strain descriptor %s",
  (descriptor) => {
    expect(isValidStrainDescriptor(descriptor)).toBe(false)
  },
)
