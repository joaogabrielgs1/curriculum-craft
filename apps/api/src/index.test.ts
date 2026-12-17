import { describe, expect, it } from "vitest";
import { getApiBootstrapSummary } from "./index.js";

describe("@curriculum-craft/api bootstrap", () => {
  it("resolves workspace dependency @curriculum-craft/shared", () => {
    const summary = getApiBootstrapSummary();

    expect(summary.service).toBe("api");
    expect(summary.app.name).toBe("CurriculumCraft");
    expect(summary.app.mode).toBe("local-first");
  });
});
