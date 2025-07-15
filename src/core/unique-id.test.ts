import { expect, describe, it } from "vitest";
import { generateID, idSchemaForType } from "./unique-id.js";

describe("generateID", () => {
  it("correct format", () => {
    const id = generateID("test");
    expect(id).toMatch(/^test-[a-z0-9]{16}$/);
  });

  it("IDs are random", () => {
    const id1 = generateID("test");
    const id2 = generateID("test");
    expect(id1 !== id2);
  });

  it("should validate correct ID format for custom type", () => {
    const schema = idSchemaForType("test");

    expect(() => schema.parse("test-1234567890abcdef")).not.toThrow();
    expect(() => schema.parse("test-abcdef1234567890")).not.toThrow();
  });

  it("should reject IDs with incorrect prefix", () => {
    const schema = idSchemaForType("test");

    expect(() => schema.parse("grp-1234567890abcdef")).toThrow();
    expect(() => schema.parse("xyz-1234567890abcdef")).toThrow();
  });
});
