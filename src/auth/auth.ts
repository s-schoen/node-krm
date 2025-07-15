import type { FastifyInstance } from "fastify";
import fastifyStrategyAuth from "../core/plugins/auth-strategy.js";
import fastifyRbac from "../core/plugins/rbac.js";
import APIKeyStrategy from "./strategy/api-key-strategy.js";
import type { Strategy } from "./strategy/authentication-strategy.js";
import type { IAMService } from "./service/iam-service.js";
import { SessionAuthStrategy } from "./strategy/session-auth-strategy.js";
import type { APIKeyService } from "./service/api-key-service.js";

export enum AuthStrategy {
  API_KEY = "api-key",
  SESSION = "session",
}

// allow api key and jwt authentication by default
export const DEFAULT_AUTH_STRATEGIES = [
  AuthStrategy.API_KEY,
  AuthStrategy.SESSION,
];

export function setupAuthentication(
  fastify: FastifyInstance,
  iamService: IAMService,
  apiKeyService: APIKeyService
) {
  const authenticationStrategies: Record<string, Strategy> = {};

  // authentication using API key
  authenticationStrategies[AuthStrategy.API_KEY] = new APIKeyStrategy({
    apiKeyService: apiKeyService,
    iamService: iamService,
  });

  // authentication using session
  authenticationStrategies[AuthStrategy.SESSION] = new SessionAuthStrategy(
    iamService
  );

  // RBAC
  fastify.register(fastifyRbac);

  // auth strategies
  fastify.register(fastifyStrategyAuth, {
    strategies: authenticationStrategies,
  });
}
