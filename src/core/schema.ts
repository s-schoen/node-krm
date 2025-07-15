import { z } from "zod/v4";

export function toFastifySchema(schema: z.core.$ZodType): object {
  const zodJson = z.toJSONSchema(schema);

  // fastify-type-provider-json-schema-to-ts does not like the schema version ref
  delete zodJson.$schema;

  return zodJson;
}
