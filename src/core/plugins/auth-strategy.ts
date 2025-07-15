import type { FastifyRequest, FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { createError } from "@fastify/error";
import { StatusCodes } from "../http-status-codes.js";
import { type Strategy } from "../../auth/strategy/authentication-strategy.js";
import { createLogger } from "../../observability/logging.js";
import type { RequestContext } from "./generic-crud/types.js";
import type { User } from "../../auth/types.js";

declare module "fastify" {
  interface FastifyInstance {
    checkAuth: (
      strategies: string[]
    ) => (
      request: FastifyRequest,
      reply: FastifyReply,
      done: (error?: Error) => void
    ) => void;

    authenticationStrategies: Record<string, Strategy>;
  }
  interface FastifyRequest {
    user: User;
  }
}

interface AuthStrategyOptions {
  strategies: Record<string, Strategy>;
}

const ApiUnauthorizedError = createError<[string]>(
  "UnauthorizedError",
  "%s",
  StatusCodes.UNAUTHORIZED
);

const callback: FastifyPluginAsync<AuthStrategyOptions> = async (
  fastify,
  options
) => {
  const logger = createLogger("plugin/auth");

  for (const strategyName of Object.keys(options.strategies)) {
    logger.debug(`registered auth strategy ${strategyName}`);
  }

  fastify.decorate("authenticationStrategies", options.strategies);
  fastify.decorate("checkAuth", function (strategies: string[]) {
    return async function (request: FastifyRequest) {
      for (const strategyName of strategies) {
        if (
          !Object.prototype.hasOwnProperty.call(
            options.strategies,
            strategyName
          )
        ) {
          // strategy with that name does not exist
          throw new Error(`unknown authentication strategy ${strategyName}`);
        }

        const strategy = options.strategies[strategyName]!;
        const ctx: RequestContext = {
          requestId: request.id,
          logger: logger,
          fastifyInstance: fastify,
        };

        let authResult = null;
        try {
          authResult = await strategy.checkAuth(ctx, request);
        } catch (error) {
          logger.warn(error, `error while evaluating strategy ${strategyName}`);
        }

        if (!authResult) {
          logger.debug(
            `authentication strategy ${strategyName} evaluated false`
          );
        } else {
          logger.info(
            `user ${authResult.username} (${authResult.id}) authenticated using strategy ${strategyName}`
          );

          // annotate request
          request.user = authResult;

          return;
        }
      }

      // no strategy matched
      throw new ApiUnauthorizedError("no authentication strategy matched");
    };
  });
};

export default fp(callback);
