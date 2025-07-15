import type { InternalController } from "../model/controller.js";
import type { Logger } from "pino";
import { ResourceState, type ResourceStatus } from "../model/resource.js";

export class NamespaceController implements InternalController {
  logger: Logger;
  name: string;

  constructor(logger: Logger) {
    this.name = "namespace";
    this.logger = logger;
  }

  handleDelete(): Promise<void> {
    // TODO: trigger delete of resources inside namespace
    return Promise.resolve();
  }

  handlePut(): Promise<ResourceStatus> {
    return Promise.resolve({
      state: ResourceState.READY,
    });
  }
}
