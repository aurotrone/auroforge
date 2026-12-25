import { describe, expect, it } from "vitest";
import { formatModelPillLabel } from "./format-model-name";

describe("formatModelPillLabel", () => {
  it("keeps the pretty Auroforge label without a free suffix unless backend marks it free", () => {
    expect(formatModelPillLabel("auroforge/deepseek-v4-flash")).toBe(
      "Auroforge DeepSeek V4 Flash",
    );

    expect(
      formatModelPillLabel(
        "auroforge/deepseek-v4-flash",
        new Set(["auroforge/deepseek-v4-flash"]),
      ),
    ).toBe("Auroforge DeepSeek V4 Flash (free)");
  });
});
