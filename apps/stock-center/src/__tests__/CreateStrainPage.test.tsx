import { test, expect } from "vitest"
import { ACCESS } from "@dictybase/auth-mui5"
import { CreateStrainForm } from "@dictybase/ui-dsc"
import CreateStrainPage, { access, roles } from "../pages/strains/create"

test("exports CreateStrainForm with private content-admin access", () => {
  expect(CreateStrainPage).toBe(CreateStrainForm)
  expect(access).toBe(ACCESS.private)
  expect(roles).toEqual(["content-admin"])
})
