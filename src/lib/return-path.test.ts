import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../../middleware";
import {
  returnPathFromSearch,
  safeReturnPath,
} from "./return-path";

describe("safeReturnPath", () => {
  it("keeps safe same-origin relative paths", () => {
    expect(safeReturnPath("/candidate/profile")).toBe("/candidate/profile");
    expect(safeReturnPath("/candidate?tab=saved&page=2")).toBe(
      "/candidate?tab=saved&page=2"
    );
    expect(safeReturnPath("/jobs/foo#apply")).toBe("/jobs/foo#apply");
    expect(safeReturnPath("  /employer  ")).toBe("/employer");
  });

  it("rejects external, protocol-relative, backslash and javascript destinations", () => {
    for (const value of [
      "https://evil.com",
      "http://evil.com",
      "//evil.com",
      "/\\evil.com",
      "\\\\evil.com",
      "javascript:alert(1)",
      "/candidate\r\nSet-Cookie: x=1",
      "candidate/profile",
    ]) {
      expect(safeReturnPath(value), value).toBe("/");
    }
  });

  it("rejects auth and api paths to avoid redirect loops", () => {
    expect(safeReturnPath("/login")).toBe("/");
    expect(safeReturnPath("/login?next=/candidate")).toBe("/");
    expect(safeReturnPath("/register")).toBe("/");
    expect(safeReturnPath("/api/auth/sign-in")).toBe("/");
  });

  it("extracts next from query string safely", () => {
    expect(returnPathFromSearch("?next=%2Fcandidate%3Ftab%3Dsaved")).toBe(
      "/candidate?tab=saved"
    );
    expect(returnPathFromSearch("?next=https%3A%2F%2Fevil.com")).toBe("/");
    expect(returnPathFromSearch("?next=%2F%2Fevil.com")).toBe("/");
    expect(returnPathFromSearch(null)).toBe("/");
  });
});

describe("middleware redirect", () => {
  it("preserves the original relative path and search in next", () => {
    const response = middleware(
      new NextRequest("https://example.com/candidate/profile?tab=saved")
    );
    expect(response.status).toBe(307);
    const location = response.headers.get("location");
    expect(location).not.toBeNull();
    const url = new URL(location!, "https://example.com");
    expect(url.origin).toBe("https://example.com");
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("next")).toBe("/candidate/profile?tab=saved");
    expect(
      safeReturnPath(url.searchParams.get("next"))
    ).toBe("/candidate/profile?tab=saved");
  });
});
