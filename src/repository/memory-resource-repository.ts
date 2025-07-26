import type { ResourceRepository } from "./resource-repository.js";
import type { Resource, ResourceTypeIdentifier } from "../model/resource.js";
import { NotFoundError } from "./errors.js";

export class InMemoryResourceRepository implements ResourceRepository {
  private resources: Resource[] = [];

  async store(resource: Resource): Promise<void> {
    const index = this.resources.findIndex(
      (r) =>
        r.type === resource.type &&
        r.metadata.namespace === resource.metadata.namespace &&
        r.metadata.name === resource.metadata.name
    );

    if (index !== -1) {
      this.resources[index] = resource;
    } else {
      this.resources.push(resource);
    }
  }

  async get(
    type: ResourceTypeIdentifier,
    namespace: string,
    name: string
  ): Promise<Resource> {
    const resource = this.resources.find(
      (r) =>
        r.type.component === type.component &&
        r.type.version === type.version &&
        r.type.kind === type.kind &&
        r.metadata.namespace === namespace &&
        r.metadata.name === name
    );

    if (!resource) {
      throw new NotFoundError({
        type: type,
        namespace: namespace,
        name: name,
      });
    }

    return resource;
  }

  async list(
    type: ResourceTypeIdentifier,
    namespace: string
  ): Promise<Resource[]> {
    console.log(this.resources);
    return this.resources.filter(
      (r) =>
        r.type.component === type.component &&
        r.type.version === type.version &&
        r.type.kind === type.kind &&
        r.metadata.namespace === namespace
    );
  }

  async delete(
    type: ResourceTypeIdentifier,
    namespace: string,
    name: string
  ): Promise<void> {
    const index = this.resources.findIndex(
      (r) =>
        r.type.component === type.component &&
        r.type.version === type.version &&
        r.type.kind === type.kind &&
        r.metadata.namespace === namespace &&
        r.metadata.name === name
    );

    if (index !== -1) {
      this.resources.splice(index, 1);
    }
  }
}
