import { InternalController, parseResourceSpec } from "../model/controller.js";
import type { Logger } from "pino";
import type { ResourceDefinition } from "../model/resource-definition.js";
import z from "zod/v4";
import {
  type Resource,
  ResourceState,
  type ResourceStatus,
  stringifyResource,
} from "../model/resource.js";
import type { SecretRepository } from "../repository/secret-repository.js";

export class SecretController extends InternalController {
  logger: Logger;
  secretRepositories: Map<SecretStorage, SecretRepository>;
  defaultStorage: SecretStorage;

  constructor(
    logger: Logger,
    defaultStorage: SecretStorage = SecretStorage.LOCAL
  ) {
    super("secret");
    this.logger = logger;
    this.secretRepositories = new Map();
    this.defaultStorage = defaultStorage;
  }

  handleDelete(): Promise<void> {
    return Promise.resolve();
  }

  handlePut(): Promise<ResourceStatus> {
    return Promise.resolve({
      state: ResourceState.READY,
    });
  }

  async beforeStore(r: Resource): Promise<Resource> {
    this.logger.debug(`beforeStore called for secret ${stringifyResource(r)}`);

    // store secret data and delete from the resource object
    const secretData = parseResourceSpec<Secret>(r).data;
    const repo = this.getSecretRepository(r);

    await repo.storeSecretData(
      r.metadata.namespace,
      r.metadata.name,
      secretData
    );

    return Promise.resolve({
      ...r,
      spec: {
        ...r.spec,
        data: "",
      },
    });
  }

  async beforeReturn(r: Resource): Promise<Resource> {
    this.logger.debug(`beforeReturn called for secret ${stringifyResource(r)}`);
    // repopulate the secret data into the resource
    const repo = this.getSecretRepository(r);
    const data = await repo.getSecretData(
      r.metadata.namespace,
      r.metadata.name
    );

    return Promise.resolve({
      ...r,
      spec: {
        ...r.spec,
        data,
      },
    });
  }

  async beforeDelete(r: Resource): Promise<Resource> {
    this.logger.debug(`beforeDelete called for secret ${stringifyResource(r)}`);
    const repo = this.getSecretRepository(r);
    await repo.deleteSecretData(r.metadata.namespace, r.metadata.name);
    return r;
  }

  private getSecretRepository(r: Resource): SecretRepository {
    const storageType =
      parseResourceSpec<Secret>(r).storage || this.defaultStorage;
    const repo = this.secretRepositories.get(storageType);
    if (repo) {
      return repo;
    }
    throw new Error(`unknown secret storage type ${storageType}`);
  }

  public registerSecretRepository(type: SecretStorage, repo: SecretRepository) {
    this.secretRepositories.set(type, repo);
    this.logger.info(
      `registered secret repository for type ${type} (${repo.constructor.name})`
    );
  }
}

export enum SecretStorage {
  LOCAL = "local",
}

const secretSpecSchema = z.strictObject({
  storage: z.enum(SecretStorage).optional(),
  data: z.string(),
});

export type Secret = z.infer<typeof secretSpecSchema>;

export const SecretDefinition: ResourceDefinition = {
  namespaced: true,
  type: {
    component: "core",
    version: "v1",
    kind: "secret",
  },
  specSchema: secretSpecSchema,
};
