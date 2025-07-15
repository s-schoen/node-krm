import type {
  FastifyPluginAsync,
  FastifyRequest,
  preHandlerHookHandler,
} from "fastify";
import fp from "fastify-plugin";
import { createError } from "@fastify/error";
import { StatusCodes } from "../http-status-codes.js";
import { createLogger } from "../../observability/logging.js";
import type { PermissionAction, Role } from "../../auth/types.js";
import { canAccessResource } from "../../auth/rbac.js";
import type { ServiceContext } from "../types.js";

const ApiUnauthorizedError = createError<[string]>(
  "UnauthorizedError",
  "%s",
  StatusCodes.UNAUTHORIZED
);

const ApiPermissionError = createError<[string]>(
  "ForbiddenError",
  "%s",
  StatusCodes.FORBIDDEN
);

declare module "fastify" {
  interface FastifyInstance {
    rbac: (options: {
      verb: PermissionAction;
      object: string;
      fields?: string[];
    }) => preHandlerHookHandler;
    checkAccess: (
      request: FastifyRequest,
      options: {
        verb: PermissionAction;
        object: string;
        fields?: string[];
      }
    ) => Promise<void>;
  }
}

const callback: FastifyPluginAsync<Record<never, never>> = async (fastify) => {
  const logger = createLogger("rbac");

  const rbacHandler = async function (
    request: FastifyRequest,
    options: {
      verb: PermissionAction;
      object: string;
      fields?: string[];
    }
  ): Promise<void> {
    // annotate logger with reqId
    logger.setBindings({
      reqId: request.id,
    });

    // check if user is set
    if (!request.user) {
      throw new ApiUnauthorizedError("user not set");
    }

    logger.debug(
      `checking if user ${request.user.username} can ${options.verb} ${options.object}`
    );

    // check permissions
    // get user groups, so that permissions can be evaluated
    const userRoles: Role[] = [];

    try {
      for (const groupId of request.user.groups) {
        const ctx: ServiceContext = {
          correlationId: request.id,
          logger: logger,
        };

        const roles = await request.server.services.iam.getGroupRoles(
          ctx,
          groupId
        );

        userRoles.push(...roles);
      }
    } catch (error) {
      logger.warn(error, `failed to retrieve roles of user ${request.user.id}`);
    }

    console.log(userRoles);

    if (
      !canAccessResource(
        userRoles,
        options.verb,
        options.object,
        options.fields
      )
    ) {
      // no permission to perform action

      logger.debug(
        `user ${request.user.username} is not allowed to perform action ${options.verb} on ${options.object}`
      );

      throw new ApiPermissionError(
        `user ${request.user.username} is not allowed to perform action ${options.verb} on ${options.object}`
      );
    }

    logger.debug(
      `access granted for ${request.user.username} to ${options.verb} ${options.object}`
    );
  };

  fastify.decorate(
    "rbac",
    function (options: {
      verb: PermissionAction;
      object: string;
      fields?: string[];
    }) {
      return async function (request: FastifyRequest) {
        await rbacHandler(request, options);
      };
    }
  );

  fastify.decorate(
    "checkAccess",
    async function (
      request: FastifyRequest,
      options: {
        verb: PermissionAction;
        object: string;
        fields?: string[];
      }
    ) {
      await rbacHandler(request, options);
    }
  );
};
export default fp(callback);
