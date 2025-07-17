import type { ResourceRepository } from "../repository/resource-repository.js";
import type { Logger } from "pino";
import {
  type Resource,
  ResourceState,
  type ResourceTypeIdentifier,
  stringifyResource,
  stringifyResourceType,
} from "../model/resource.js";
import type { InternalController } from "../model/controller.js";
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
    const definition = this.internalResourceDefinitions.get(type);
    if (definition) {
      return Promise.resolve(definition);
    }
    throw new Error(`unknown resource type ${stringifyResourceType(type)}`);
  }

  private isInternalResourceType(type: ResourceTypeIdentifier): boolean {
    return this.internalResourceTypes.has(type);
  }

  public async createOrUpdateResource(
    opts: CreateOrUpdateResourceOptions
  ): Promise<Resource> {
    const r: Resource = {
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

    await this.resourceRepository.store(r);
    this.logger.info(`created resource ${stringifyResource(r)}`);

    // trigger internal controller if it's an internal resource
    if (this.isInternalResourceType(opts.type)) {
      const controller = this.internalResourceTypes.get(opts.type);
      if (controller) {
        this.logger.debug(
          `calling controller for resource ${stringifyResource(r)}: ${controller.name}`
        );

        r.status = await controller.handlePut(r);

        this.logger.debug(
          `controller for resource ${stringifyResource(r)} finished: new state is ${r.status.state}`
        );
      } else {
        this.logger.warn(
          `no controller found for internal resource type ${stringifyResourceType(opts.type)}`
        );
      }
    }

    return Promise.resolve(r);
  }

  public async listResources(
    type: ResourceTypeIdentifier,
    namespace: string
  ): Promise<Resource[]> {
    try {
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
