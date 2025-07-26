import type { ResourceRepository } from "../repository/resource-repository.js";
import type { Logger } from "pino";
import {
  type Resource,
  ResourceState,
  type ResourceTypeIdentifier,
  stringifyResource,
  stringifyResourceType,
} from "../model/resource.js";
import { InternalController } from "../model/controller.js";
import { NotFoundError } from "../repository/errors.js";
import type { ResourceDefinition } from "../model/resource-definition.js";

export interface CreateOrUpdateResourceOptions {
  type: ResourceTypeIdentifier;
  namespace: string;
  name: string;
  spec: object;
}

export interface ResourceServiceOptions {
  logger: Logger;
  resourceRepository: ResourceRepository;
}
// TODO: use timeouts when calling repository
export class ResourceService {
  logger: Logger;
  resourceRepository: ResourceRepository;

  internalResourceDefinitions: Map<ResourceTypeIdentifier, ResourceDefinition>;
  internalResourceTypes: Map<ResourceTypeIdentifier, InternalController>;

  constructor(opts: ResourceServiceOptions) {
    this.logger = opts.logger;
    this.resourceRepository = opts.resourceRepository;

    this.internalResourceDefinitions = new Map();
    this.internalResourceTypes = new Map();
  }

  public registerInternalResourceType(
    definition: ResourceDefinition,
    controller: InternalController
  ) {
    this.internalResourceTypes.set(definition.type, controller);
    this.internalResourceDefinitions.set(definition.type, definition);
    this.logger.info(
      `registered internal resource type ${stringifyResourceType(definition.type)} with controller ${controller.name}`
    );
  }

  public getResourceTypes(): Promise<ResourceTypeIdentifier[]> {
    return Promise.resolve(Array.from(this.internalResourceTypes.keys()));
  }

  public resourceTypeExists(type: ResourceTypeIdentifier): Promise<boolean> {
    for (const tr of this.internalResourceTypes.keys()) {
      if (
        tr.component === type.component &&
        tr.version === type.version &&
        tr.kind === type.kind
      ) {
        return Promise.resolve(true);
      }
    }

    return Promise.resolve(false);
  }

  public async namespaceExists(namespace: string): Promise<boolean> {
    if (namespace === "global") {
      return true;
    }

    try {
      await this.resourceRepository.get(
        {
          component: "core",
          version: "v1",
          kind: "namespace",
        },
        "global",
        namespace
      );

      return true;
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        this.logger.error(
          `failed to check if namespace ${namespace} exists`,
          error
        );
      }
      return false;
    }
  }

  public async getResourceDefinition(
    type: ResourceTypeIdentifier
  ): Promise<ResourceDefinition> {
    // TODO: better use of map
    for (const tr of this.internalResourceTypes.keys()) {
      if (
        tr.component === type.component &&
        tr.version === type.version &&
        tr.kind === type.kind
      ) {
        return Promise.resolve(this.internalResourceDefinitions.get(tr)!);
      }
    }
    throw new Error(`unknown resource type ${stringifyResourceType(type)}`);
  }

  private isInternalResourceType(type: ResourceTypeIdentifier): boolean {
    // TODO: better use of map
    for (const tr of this.internalResourceTypes.keys()) {
      if (
        tr.component === type.component &&
        tr.version === type.version &&
        tr.kind === type.kind
      ) {
        return true;
      }
    }
    return false;
  }

  private getInternalController(
    type: ResourceTypeIdentifier
  ): InternalController | undefined {
    for (const tr of this.internalResourceTypes.keys()) {
      if (
        tr.component === type.component &&
        tr.version === type.version &&
        tr.kind === type.kind
      ) {
        return this.internalResourceTypes.get(tr)!;
      }
    }
    return undefined;
  }

  public async createOrUpdateResource(
    opts: CreateOrUpdateResourceOptions
  ): Promise<Resource> {
    let r: Resource = {
      type: opts.type,
      metadata: {
        name: opts.name,
        namespace: opts.namespace,
      },
      spec: opts.spec,
      status: {
        state: ResourceState.PENDING,
      },
    };

    // trigger internal controller if it's an internal resource
    if (this.isInternalResourceType(opts.type)) {
      const controller = this.getInternalController(opts.type);
      if (controller) {
        this.logger.debug(
          `calling controller for resource ${stringifyResource(r)}: ${controller.name}`
        );

        r.status = await controller.handlePut(r);

        this.logger.debug(
          `controller for resource ${stringifyResource(r)} finished: new state is ${r.status.state}`
        );

        r = await controller.beforeStore(r);
      } else {
        this.logger.warn(
          `no controller found for internal resource type ${stringifyResourceType(opts.type)}`
        );
      }
    }

    await this.resourceRepository.store(r);
    this.logger.info(`created resource ${stringifyResource(r)}`);

    return Promise.resolve(r);
  }

  public async listResources(
    type: ResourceTypeIdentifier,
    namespace: string
  ): Promise<Resource[]> {
    try {
      // check for internal resources and handle lifecycle hook
      const controller = this.getInternalController(type);
      if (controller) {
        const rawResources = await this.resourceRepository.list(
          type,
          namespace
        );

        const processed: Resource[] = [];
        for (const r of rawResources) {
          processed.push(await controller.beforeReturn(r));
        }
        return processed;
      }

      return await this.resourceRepository.list(type, namespace);
    } catch (error) {
      this.logger.error(
        `failed to list resources of type ${stringifyResourceType(type)} in namespace ${namespace}`,
        error
      );

      throw error;
    }
  }

  public async getResource(
    type: ResourceTypeIdentifier,
    namespace: string,
    name: string
  ): Promise<Resource> {
    try {
      // check for internal resources and handle lifecycle hook
      const controller = this.getInternalController(type);
      if (controller) {
        const rawResource = await this.resourceRepository.get(
          type,
          namespace,
          name
        );
        return await controller.beforeReturn(rawResource);
      }

      return await this.resourceRepository.get(type, namespace, name);
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        this.logger.error(
          `failed to get resource ${stringifyResourceType(type)}/${namespace}/${name}`,
          error
        );
      }

      throw error;
    }
  }

  public async deleteResource(
    type: ResourceTypeIdentifier,
    namespace: string,
    name: string
  ): Promise<void> {
    try {
      // check for internal resources and handle lifecycle hook
      const controller = this.getInternalController(type);
      if (controller) {
        const rawResource = await this.resourceRepository.get(
          type,
          namespace,
          name
        );
        await controller.beforeDelete(rawResource);
      }

      await this.resourceRepository.delete(type, namespace, name);
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        this.logger.error(
          `failed to delete resource ${stringifyResourceType(type)}/${namespace}/${name}`,
          error
        );
      }

      throw error;
    }
  }
}
