import { InternalController } from "../model/controller.js";
import type { Logger } from "pino";
import type { ResourceDefinition } from "../model/resource-definition.js";
import z from "zod/v4";
import { ResourceState, type ResourceStatus } from "../model/resource.js";
import { nameSchema } from "../model/schema.js";

export class AccountController extends InternalController {
  constructor(logger: Logger) {
    super("account", logger);
  }

  protected checkResourceState(): Promise<ResourceState> {
    return Promise.resolve(ResourceState.READY);
  }

  protected deleteResource(): Promise<void> {
    return Promise.resolve();
  }

  protected ensureResource(): Promise<ResourceStatus> {
    return Promise.resolve({
      state: ResourceState.READY,
      updatedAt: new Date(),
    });
  }
}

export enum AccountType {
  USER = "user",
  SERVICE_ACCOUNT = "service-account",
}

const accountSpecSchema = z.strictObject({
  type: z.enum(AccountType),
  loginName: nameSchema,
  enabled: z.boolean().optional().default(true),
});

export type Account = z.infer<typeof accountSpecSchema>;

export const AccountResourceDefinition: ResourceDefinition = {
  namespaced: false,
  type: {
    component: "core",
    version: "v1",
    kind: "account",
  },
  specSchema: accountSpecSchema,
};
