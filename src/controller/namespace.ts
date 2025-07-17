import type { InternalController } from "../model/controller.js";
import type { Logger } from "pino";
import { ResourceState, type ResourceStatus } from "../model/resource.js";
import type { ResourceDefinition } from "../model/resource-definition.js";
import z from "zod/v4";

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

export const NamespaceResourceDefinition: ResourceDefinition = {
  namespaced: false,
  type: {
    component: "core",
    version: "v1",
    kind: "namespace",
  },
  specSchema: z.strictObject({}),
};
