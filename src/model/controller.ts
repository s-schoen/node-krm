import type { Resource, ResourceStatus } from "./resource.js";

export abstract class InternalController {
  public name: string;

  protected constructor(name: string) {
    this.name = name;
  }

  public beforeStore(r: Resource): Promise<Resource> {
    // do nothing by default
    return Promise.resolve(r);
  }

  public beforeReturn(r: Resource): Promise<Resource> {
    // do nothing by default
    return Promise.resolve(r);
  }

  public beforeDelete(r: Resource): Promise<Resource> {
    // do nothing by default
    return Promise.resolve(r);
  }

  abstract handlePut(r: Resource): Promise<ResourceStatus>;
  abstract handleDelete(r: Resource): Promise<void>;
}

export function parseResourceSpec<T>(r: Resource): T {
  // TODO: maybe validate schema
  return r.spec as T;
}
