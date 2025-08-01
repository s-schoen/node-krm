import { type ResourceTypeIdentifier } from "./resource.js";
import z from "zod/v4";

export interface ResourceDefinition {
  type: ResourceTypeIdentifier;
  namespaced: boolean;
  specSchema: z.ZodObject;
}

export function resourceDefinitionEquals(
  a: ResourceDefinition,
  b: ResourceDefinition
): boolean {
  return (
    a.type.component === b.type.component &&
    a.type.version === b.type.version &&
    a.type.kind === b.type.kind
  );
}
