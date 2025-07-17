import { type ResourceTypeIdentifier } from "./resource.js";
import z from "zod/v4";

export interface ResourceDefinition {
  type: ResourceTypeIdentifier;
  namespaced: boolean;
  specSchema: z.ZodObject;
}
