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
  secretRepositories: Map<SecretStorage, SecretRepository>;
  defaultStorage: SecretStorage;

  constructor(
    logger: Logger,
    defaultStorage: SecretStorage = SecretStorage.LOCAL
  ) {
    super("secret", logger);
    this.secretRepositories = new Map();
    this.defaultStorage = defaultStorage;
  }

  protected async checkResourceState(r: Resource): Promise<ResourceState> {
    // check if resource identifier does exist in an external repository
    const exists = await this.secretExists(r);
    if (!exists) {
      this.logger.info(`no secret exists for resource ${stringifyResource(r)}`);
      return ResourceState.ERROR;
    }

    // check for secret revision and compare to the existing revision if set
    const repo = this.getSecretRepository(r);
    const identifier = parseResourceSpec<Secret>(r).identifier;
    const currentRev = await repo.getSecretRevision(identifier);

    if (!r.status || !r.status.revision) {
      // should not happen, as a ready resource requires a revision
      this.logger.error(
        `inconsistent resource state for secret ${stringifyResource(r)}: missing revision in status`
      );
      return ResourceState.ERROR;
    }

    const statusRev = r.status.revision;
    if (currentRev !== statusRev) {
      this.logger.info(
        `secret ${stringifyResource(r)} has changed: ${statusRev} -> ${currentRev}`
      );
      return ResourceState.PENDING;
    }

    return Promise.resolve(ResourceState.READY);
  }

  protected deleteResource(): Promise<void> {
    // nothing to do as secrets are just a ref to an external system
    return Promise.resolve();
  }

  protected async ensureResource(r: Resource): Promise<ResourceStatus> {
    // check if resource identifier does exist in an external repository
    const exists = await this.secretExists(r);
    if (!exists) {
      this.logger.info(`no secret exists for resource ${stringifyResource(r)}`);
      return {
        state: ResourceState.ERROR,
        updatedAt: new Date(),
      };
    }

    // calculate revision
    const repo = this.getSecretRepository(r);
    const identifier = parseResourceSpec<Secret>(r).identifier;
    const currentRev = await repo.getSecretRevision(identifier);

    return Promise.resolve({
      state: ResourceState.READY,
      updatedAt: new Date(),
      revision: currentRev,
    });
  }

  private secretExists(r: Resource): Promise<boolean> {
    const repo = this.getSecretRepository(r);
    const identifier = parseResourceSpec<Secret>(r).identifier;
    return repo.hasIdentifier(identifier);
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
  identifier: z.string(),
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
