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
import { SimpleIntervalJob, Task, ToadScheduler } from "toad-scheduler";
import { NamespaceResourceDefinition } from "../controller/namespace.js";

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
  controllerScheduler: ToadScheduler;

  internalResourceDefinitions: Map<ResourceTypeIdentifier, ResourceDefinition>;
  internalResourceTypes: Map<ResourceTypeIdentifier, InternalController>;

  constructor(opts: ResourceServiceOptions) {
    this.logger = opts.logger;
    this.resourceRepository = opts.resourceRepository;

    this.internalResourceDefinitions = new Map();
    this.internalResourceTypes = new Map();
    this.controllerScheduler = new ToadScheduler();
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

    // start a new controller tick task
    const task = new Task(controller.name, async () => {
      this.logger.debug(`running controller tick for ${controller.name}`);

      let resources: Resource[] = [];
      // loop over all resources of the registered type and call the controller tick for it
      if (!definition.namespaced) {
        // easy case: namespace will always be "global", no need to iterate namespaces
        resources = await this.resourceRepository.list(
          definition.type,
          "global"
        );
      } else {
        // iterate over all namespaces to get resources
        const namespaces = await this.resourceRepository.list(
          NamespaceResourceDefinition.type,
          "global"
        );
        for (const ns of namespaces) {
          resources = resources.concat(
            await this.resourceRepository.list(
              definition.type,
              ns.metadata.name
            )
          );
        }

        // remember to add resources in global namespace
        resources = resources.concat(
          await this.resourceRepository.list(definition.type, "global")
        );
      }

      this.logger.debug(
        `${resources.length} resources to handle for controller ${controller.name}`
      );

      for (const r of resources) {
        const newStatus = await controller.tick(r);
        const updatedResource = r;
        updatedResource.status = newStatus;
        await this.resourceRepository.store(updatedResource);
      }
    });

    const intervalSec = 10;
    this.controllerScheduler.addSimpleIntervalJob(
      new SimpleIntervalJob(
        {
          seconds: intervalSec,
        },
        task,
        {
          id: controller.name,
          preventOverrun: true,
        }
      )
    );
    this.logger.debug(
      `scheduled controller tick for ${controller.name} every ${intervalSec} seconds`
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
        updatedAt: new Date(),
      },
    };

    await this.resourceRepository.store(r);
    this.logger.info(`created resource ${stringifyResource(r)}`);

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
