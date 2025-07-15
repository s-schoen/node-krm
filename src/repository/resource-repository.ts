import type { Resource, ResourceTypeIdentifier } from "../model/resource.js";

export interface ResourceRepository {
  store(resource: Resource): Promise<void>;
  get(
    type: ResourceTypeIdentifier,
    namespace: string,
    name: string
  ): Promise<Resource>;
  list(type: ResourceTypeIdentifier, namespace: string): Promise<Resource[]>;
  delete(
    type: ResourceTypeIdentifier,
    namespace: string,
    name: string
  ): Promise<void>;
}
