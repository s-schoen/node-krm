import type { Strategy } from "./authentication-strategy.js";
import type { FastifyRequest } from "fastify";
import { z } from "zod/v4";
import { APIKeySchema, type User } from "../types.js";
import type { APIKeyService } from "../service/api-key-service.js";
import type { RequestContext } from "../../core/plugins/generic-crud/types.js";
import type { IAMService } from "../service/iam-service.js";

interface ApiKeyStrategyOptions {
  iamService: IAMService;
  apiKeyService: APIKeyService;
  apiKeyHeader?: string;
}

export default class APIKeyStrategy implements Strategy {
  private readonly apiKeyHeader: string;
  private apiKeyService: APIKeyService;
  private iamService: IAMService;

  constructor(options: ApiKeyStrategyOptions) {
    this.apiKeyHeader = options.apiKeyHeader || "x-api-key";
    this.apiKeyService = options.apiKeyService;
    this.iamService = options.iamService;
  }

  async checkAuth(
    ctx: RequestContext,
    req: FastifyRequest
  ): Promise<User | null> {
    const headerSchema = z.object({
      [this.apiKeyHeader]: APIKeySchema,
    });

    try {
      headerSchema.parse(req.headers);
      const apiKeyHeaderValue = req.headers[this.apiKeyHeader] as string;

      const serviceCtx = {
        correlationId: ctx.requestId,
        logger: ctx.logger,
      };
      const apiKeyData = await this.apiKeyService.validateAPIKey(
        serviceCtx,
        apiKeyHeaderValue
      );

      // get user
      const user = await this.iamService.getUserById(
        serviceCtx,
        apiKeyData.userID
      );

      ctx.logger.info(
        `authentication successful for user ${user.username} (${user.id}) using api key ${apiKeyData.id}`
      );

      return user;
    } catch (error) {
      ctx.logger.debug(error, `api key authentication failed`);
      if (error instanceof z.ZodError) {
        ctx.logger.debug("request header validation result: ", error.message);
      }
      return null;
    }
  }
}
