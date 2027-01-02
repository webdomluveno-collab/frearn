import { expect, it } from "vitest";
import { cpxTrafficStatus } from "./cpx-availability";
it("defaults conservatively to paused if configured but traffic state is unknown", () => {
  for (const status of ["", "paused", "unknown", "ACTIVE"]) expect(cpxTrafficStatus(true,status)).toBe("paused");
});
it("requires both technical configuration and explicit restoration", () => {
  expect(cpxTrafficStatus(true,"active")).toBe("active");
  expect(cpxTrafficStatus(false,"active")).toBe("unconfigured");
});
