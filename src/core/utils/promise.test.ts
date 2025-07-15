import { describe, expect, it } from "vitest";
import { asyncWithTimeout, TimeoutError } from "./promise.js";

const asyncFunc = async (wait: boolean, fail: boolean) => {
  if (wait) {
    return new Promise(() =>
      setTimeout(() => {
        return "test";
      }, 1000)
    );
  } else {
    if (fail) {
      throw new Error("expected");
    }
    return "test";
  }
};

describe("Promise with Timeout", () => {
  it("should return value when timeout is not exceeded", async () => {
    await expect(asyncWithTimeout(asyncFunc(false, false), 5000)).resolves.toBe(
      "test"
    );
  });

  it("should pass error promise fails", async () => {
    await expect(
      asyncWithTimeout(asyncFunc(false, true), 5000)
    ).rejects.toThrowError("expected");
  });

  it("should throw error when timeout is exceeded", async () => {
    await expect(
      asyncWithTimeout(asyncFunc(true, false), 50)
    ).rejects.toThrowError(TimeoutError);
  });
});
