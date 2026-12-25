import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("package.json scripts", () => {
  it("has a single postinstall that generates prisma client", () => {
    const pkgPath = path.resolve(process.cwd(), "package.json");
    const raw = fs.readFileSync(pkgPath, "utf8");
    const pkg = JSON.parse(raw) as { scripts?: Record<string, string> };

    expect(pkg.scripts?.postinstall).toBe("prisma generate");
    expect(raw.match(/"postinstall"\s*:/g)?.length ?? 0).toBe(1);
  });
});
