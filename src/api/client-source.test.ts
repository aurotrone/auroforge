import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  AUROFORGE_EXTENSIONS_VERSION,
  AUROFORGE_TYPESCRIPT_CLIENT_VERSION,
} from "./client-source";
import { resolvePackageVersion } from "../../scripts/resolve-package-version.mjs";

const require = createRequire(import.meta.url);

describe("bundled package versions", () => {
  it("reports the resolved client and extensions package versions", () => {
    expect(AUROFORGE_TYPESCRIPT_CLIENT_VERSION).toBe(
      resolvePackageVersion(
        "@auroforge/typescript-client",
        require.resolve("@auroforge/typescript-client"),
      ),
    );
    expect(AUROFORGE_EXTENSIONS_VERSION).toBe(
      resolvePackageVersion(
        "@auroforge/extensions",
        require.resolve("@auroforge/extensions"),
      ),
    );
  });
});
