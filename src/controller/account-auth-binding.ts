import { InternalController } from "../model/controller.js";
import type { Logger } from "pino";
import type { ResourceDefinition } from "../model/resource-definition.js";
import z, { type ZodDiscriminatedUnion, type ZodObject } from "zod/v4";
import { ResourceState, type ResourceStatus } from "../model/resource.js";
import { nameSchema, refSchema } from "../model/schema.js";

export class AccountAuthnBindingController extends InternalController {
  logger: Logger;

  constructor(logger: Logger) {
    super("account-authentication-binding");
    this.logger = logger;
  }

  handleDelete(): Promise<void> {
    return Promise.resolve();
  }

  handlePut(): Promise<ResourceStatus> {
    // TODO: validate if secret ref actually exits
    return Promise.resolve({
      state: ResourceState.READY,
    });
  }
}

export enum AccountAuthnBindingType {
  API_KEY = "api-key",
}

const accountAuthnBindingSpecSchema: ZodDiscriminatedUnion<[ZodObject]> =
  z.discriminatedUnion("type", [
    z.strictObject({
      accountName: nameSchema,
      type: z.literal(AccountAuthnBindingType.API_KEY),
      apiKeySecretRef: refSchema,
    }),
  ]);

export type AccountAuthnBinding = z.infer<typeof accountAuthnBindingSpecSchema>;

export const AccountAuthnBindingResourceDefinition: ResourceDefinition = {
  namespaced: false,
  type: {
    component: "core",
    version: "v1",
    kind: "account-authentication-binding",
  },
  specSchema: accountAuthnBindingSpecSchema as unknown as ZodObject,
};
