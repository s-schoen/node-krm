import { expect, describe, it } from "vitest";
import { z } from "zod/v4";
import type { Resource } from "./resource.js";
import { parseResourceSpec } from "./controller.js";

describe("test resource spec parsing", () => {
  it("valid spec parsing", () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const specSchema = z.strictObject({
      name: z.string(),
    });
    const resource: Resource = {
      type: {
        component: "test",
        kind: "test",
        version: "v1",
      },
      spec: {
        name: "testString",
      },
      metadata: {
        name: "test",
        namespace: "test",
      },
    };

    const parsedResource =
      parseResourceSpec<z.infer<typeof specSchema>>(resource);

    expect(parsedResource.name, resource.spec.name);
  });
});
