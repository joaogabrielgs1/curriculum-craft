import { describe, expect, it } from "vitest";
import { APP_NAME, APP_VERSION, createAppInfo } from "./index.js";

describe("@curriculum-craft/shared", () => {
  it("returns consistent local-first app metadata", () => {
    const info = createAppInfo();

    expect(info).toEqual({
      name: APP_NAME,
      version: APP_VERSION,
      mode: "local-first",
    });
  });
});
