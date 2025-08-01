import z from "zod/v4";
import { nameSchema } from "./schema.js";

export interface ResourceTypeIdentifier {
  component: string;
  version: string;
  kind: string;
}

// eslint-disable-next-line
export type ResourceData = Record<string, any>;

export enum ResourceState {
  PENDING = "pending",
  READY = "ready",
  DELETING = "deleting",
  DELETED = "deleted",
  ERROR = "error",
}

export type ResourceStatus = {
  state: ResourceState;
  updatedAt: Date;
  deletedAt?: Date;
} & ResourceData;

export interface Resource {
  type: ResourceTypeIdentifier;
  metadata: {
    name: string;
    namespace: string;
  };
  spec: ResourceData;
  status?: ResourceStatus;
}

export function kubernetesFormat(r: Resource): object {
  return {
    apiVersion: `${r.type.component}/${r.type.version}`,
    kind: r.type.kind,
    metadata: {
      name: r.metadata.name,
      namespace: r.metadata.namespace,
    },
    spec: r.spec,
    status: r.status,
  };
}

export function stringifyResourceType(t: ResourceTypeIdentifier): string {
  return `${t.component}/${t.version}/${t.kind}`;
}

export function stringifyResource(r: Resource): string {
  return `${r.type.component}/${r.type.version}/${r.type.kind}/${r.metadata.namespace}/${r.metadata.name}`;
}

export const kubernetesResourceSchema = z.strictObject({
  apiVersion: z.string().regex(/^[a-z0-9-.]+\/v[0-9]+$/),
  kind: nameSchema,
  metadata: z.strictObject({
    name: nameSchema,
    namespace: nameSchema,
  }),
  spec: z.record(z.string(), z.any()),
  status: z
    .object({
      state: z.enum(ResourceState),
    })
    .optional(),
});
