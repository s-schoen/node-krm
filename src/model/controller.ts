import {
  type Resource,
  ResourceState,
  type ResourceStatus,
  stringifyResource,
} from "./resource.js";
import type { Logger } from "pino";

export abstract class InternalController {
  public name: string;
  logger: Logger;

  protected constructor(name: string, logger: Logger) {
    this.name = name;
    this.logger = logger;
  }

  public async tick(r: Resource): Promise<ResourceStatus> {
    if (!r.status) {
      throw new Error(`resource ${stringifyResource(r)} has no status`);
    }

    switch (r.status.state) {
      case ResourceState.PENDING:
      case ResourceState.ERROR:
        // we need to create the resource
        this.logger.debug(
          `resource ${stringifyResource(r)} is in state ${r.status.state}, applying changes`
        );
        return this.ensureResource(r);
      case ResourceState.READY: {
        // check for changes
        return {
          ...r.status,
          state: await this.checkResourceState(r),
        };
      }
      case ResourceState.DELETING:
        this.logger.debug(`resource ${stringifyResource(r)} is being deleted`);
        await this.deleteResource(r);
        return {
          ...r.status,
          state: ResourceState.DELETED,
          deletedAt: new Date(),
        };
      default:
        return Promise.resolve(r.status);
    }
  }

  protected abstract ensureResource(r: Resource): Promise<ResourceStatus>;
  protected abstract checkResourceState(r: Resource): Promise<ResourceState>;
  protected abstract deleteResource(r: Resource): Promise<void>;
}

export function parseResourceSpec<T>(r: Resource): T {
  // TODO: maybe validate schema
  return r.spec as T;
}
